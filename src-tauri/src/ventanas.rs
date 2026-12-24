//! Varias ventanas: registro, tope por memoria y comandos de Tauri.
//!
//! El registro vive en Rust (no en el frontend) porque es el único lugar que
//! ve todas las ventanas a la vez: así dos aperturas simultáneas no se saltan
//! el tope. La lógica pura (clave, tope, decidir, label libre) no toca Tauri
//! para poder probarla con `cargo test` sin ventanas.

use serde::Serialize;
use std::collections::HashMap;
use std::sync::Mutex;
use tauri::{Emitter, Manager, Url, WebviewUrl, WebviewWindowBuilder};

const GIB: u64 = 1_073_741_824;
const PRINCIPAL: &str = "main";
const PREFIJO: &str = "ventana-";
const TITULO_POR_DEFECTO: &str = "Sistema Muebles San Pablo";

// ---------------------------------------------------------------------------
// Lógica pura
// ---------------------------------------------------------------------------

/// Topes configurables (el frontend los puede reemplazar desde Firestore).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Topes {
    pub memoria_baja: u32,
    pub normal: u32,
    pub umbral_gib: u32,
}

impl Default for Topes {
    fn default() -> Self {
        Topes { memoria_baja: 3, normal: 8, umbral_gib: 8 }
    }
}

impl Topes {
    /// Devuelve `None` si algún valor sale de rango (el llamador lo ignora).
    pub fn validar(memoria_baja: u32, normal: u32, umbral_gib: u32) -> Option<Topes> {
        let tope_ok = |t: u32| (1..=20).contains(&t);
        if tope_ok(memoria_baja) && tope_ok(normal) && (1..=256).contains(&umbral_gib) {
            Some(Topes { memoria_baja, normal, umbral_gib })
        } else {
            None
        }
    }
}

/// Memoria total < umbral → tope bajo; >= umbral o desconocida → tope normal
/// (si no se sabe, no se castiga al usuario).
pub fn tope_para_memoria(bytes: Option<u64>, topes: &Topes) -> u32 {
    match bytes {
        Some(b) if b < u64::from(topes.umbral_gib) * GIB => topes.memoria_baja,
        _ => topes.normal,
    }
}

/// Clave de deduplicación: pathname (sin `/` final salvo "/") más los
/// parámetros NO vacíos, ordenados, sin `sort`/`order` y sin fragmento.
pub fn clave_de_ruta(ruta: &str) -> String {
    let base = Url::parse("http://localhost").expect("base fija válida");
    let Ok(mut url) = base.join(ruta) else {
        // Ruta imposible de interpretar: se usa tal cual, sólo no deduplica con otras.
        return ruta.to_string();
    };
    let mut pares: Vec<(String, String)> = url
        .query_pairs()
        .filter(|(k, v)| !v.is_empty() && k != "sort" && k != "order")
        .map(|(k, v)| (k.into_owned(), v.into_owned()))
        .collect();
    pares.sort();

    let mut path = url.path().to_string();
    if path.len() > 1 {
        path = path.trim_end_matches('/').to_string();
        if path.is_empty() {
            path = "/".to_string();
        }
    }

    url.set_query(None);
    if !pares.is_empty() {
        url.query_pairs_mut().extend_pairs(pares.iter().map(|(k, v)| (k.as_str(), v.as_str())));
    }
    match url.query() {
        Some(q) => format!("{path}?{q}"),
        None => path,
    }
}

/// label -> clave de la ruta actual. `main` siempre está (cuenta para el
/// tope aunque esté escondida en la bandeja); su clave es "" hasta que avise.
#[derive(Debug)]
pub struct Registro {
    ventanas: HashMap<String, String>,
}

impl Registro {
    pub fn nuevo() -> Self {
        let mut ventanas = HashMap::new();
        ventanas.insert(PRINCIPAL.to_string(), String::new());
        Registro { ventanas }
    }

    pub fn total(&self) -> u32 {
        self.ventanas.len() as u32
    }

    pub fn secundarias(&self) -> u32 {
        self.ventanas.keys().filter(|l| l.starts_with(PREFIJO)).count() as u32
    }

    pub fn fijar_clave(&mut self, label: &str, clave: String) {
        // Sólo ventanas conocidas: un evento tardío de una ventana ya cerrada
        // no debe resucitarla en el registro.
        if let Some(c) = self.ventanas.get_mut(label) {
            *c = clave;
        }
    }

    pub fn insertar(&mut self, label: String, clave: String) {
        self.ventanas.insert(label, clave);
    }

    pub fn quitar(&mut self, label: &str) -> bool {
        label != PRINCIPAL && self.ventanas.remove(label).is_some()
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Decision {
    Enfocar(String),
    Tope,
    Abrir(String),
}

/// Menor `ventana-<n>` (n >= 1) que no esté en uso: así `window-state` reabre
/// la ventana 2 donde estuvo la última ventana 2.
pub fn siguiente_label_libre(registro: &Registro) -> String {
    (1u32..)
        .map(|n| format!("{PREFIJO}{n}"))
        .find(|l| !registro.ventanas.contains_key(l))
        .expect("siempre hay un número libre")
}

/// Otra ventana (no la que llama) con la misma clave se enfoca; si no, se
/// abre salvo que ya se esté en el tope. La propia ventana que llama no
/// cuenta: pedir su misma pantalla abre una nueva (es "duplicar").
pub fn decidir(registro: &Registro, clave: &str, label_llamante: &str, tope: u32) -> Decision {
    let mut coincidentes: Vec<&String> = registro
        .ventanas
        .iter()
        .filter(|(l, c)| l.as_str() != label_llamante && c.as_str() == clave)
        .map(|(l, _)| l)
        .collect();
    coincidentes.sort();
    if let Some(l) = coincidentes.first() {
        return Decision::Enfocar((*l).clone());
    }
    if registro.total() >= tope {
        return Decision::Tope;
    }
    Decision::Abrir(siguiente_label_libre(registro))
}

// ---------------------------------------------------------------------------
// Estado y comandos
// ---------------------------------------------------------------------------

pub struct Estado {
    registro: Registro,
    topes: Topes,
    /// Se lee una vez, en un hilo aparte al arrancar (wmic tarda y no debe
    /// frenar el arranque). Mientras no llega vale None → tope normal.
    memoria_bytes: Option<u64>,
}

impl Estado {
    pub fn nuevo(memoria_bytes: Option<u64>) -> Self {
        Estado { registro: Registro::nuevo(), topes: Topes::default(), memoria_bytes }
    }

    pub fn fijar_memoria(&mut self, memoria_bytes: Option<u64>) {
        self.memoria_bytes = memoria_bytes;
    }

    fn tope(&self) -> u32 {
        tope_para_memoria(self.memoria_bytes, &self.topes)
    }
}

pub type EstadoVentanas = Mutex<Estado>;

#[derive(Serialize, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Resultado {
    Abierta,
    Enfocada,
    Tope,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AbrirResultado {
    pub resultado: Resultado,
    pub label: Option<String>,
    /// Ventanas vivas en total, contando la principal (comparable con `tope`).
    pub abiertas: u32,
    pub tope: u32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VentanaInfo {
    pub label: String,
    pub ruta: String,
    pub titulo: String,
}

fn emitir_cambio(app: &tauri::AppHandle, secundarias: u32) {
    let _ = app.emit("ventanas-cambiaron", serde_json::json!({ "abiertas": secundarias }));
}

/// Llamado desde `on_window_event` al destruirse una `ventana-*`.
pub fn al_destruirse(app: &tauri::AppHandle, label: &str) {
    let estado = app.state::<EstadoVentanas>();
    let secundarias = {
        let mut e = estado.lock().unwrap();
        e.registro.quitar(label);
        e.registro.secundarias()
    };
    emitir_cambio(app, secundarias);
}

// `async` a propósito: en Windows, crear ventanas desde un comando síncrono
// bloquea el hilo principal y la app se cuelga.
#[tauri::command]
pub async fn abrir_ventana(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    estado: tauri::State<'_, EstadoVentanas>,
    ruta: String,
    titulo: Option<String>,
) -> Result<AbrirResultado, String> {
    let clave = clave_de_ruta(&ruta);

    // Decidir y reservar el label en el mismo bloqueo: dos aperturas a la vez
    // no pueden pasarse del tope ni elegir el mismo número.
    let (decision, tope, total) = {
        let mut e = estado.lock().unwrap();
        let tope = e.tope();
        let d = decidir(&e.registro, &clave, window.label(), tope);
        if let Decision::Abrir(label) = &d {
            e.registro.insertar(label.clone(), clave.clone());
        }
        (d, tope, e.registro.total())
    };

    match decision {
        Decision::Enfocar(label) => {
            if let Some(w) = app.get_webview_window(&label) {
                let _ = w.show();
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
            Ok(AbrirResultado { resultado: Resultado::Enfocada, label: Some(label), abiertas: total, tope })
        }
        Decision::Tope => {
            Ok(AbrirResultado { resultado: Resultado::Tope, label: None, abiertas: total, tope })
        }
        Decision::Abrir(label) => {
            let titulo = titulo.unwrap_or_else(|| TITULO_POR_DEFECTO.to_string());
            // `window-state` restaura posición/tamaño de este label en
            // `on_window_ready`, pisando el 1200x800 inicial si ya hubo uno.
            let creada = WebviewWindowBuilder::new(&app, &label, WebviewUrl::App(ruta.into()))
                .title(titulo)
                .inner_size(1200.0, 800.0)
                .min_inner_size(800.0, 600.0)
                .resizable(true)
                .visible(true)
                .build();
            let secundarias = {
                let mut e = estado.lock().unwrap();
                if creada.is_err() {
                    e.registro.quitar(&label);
                }
                e.registro.secundarias()
            };
            match creada {
                Ok(_) => {
                    emitir_cambio(&app, secundarias);
                    Ok(AbrirResultado {
                        resultado: Resultado::Abierta,
                        label: Some(label),
                        abiertas: total,
                        tope,
                    })
                }
                Err(err) => {
                    log::error!("no se pudo abrir la ventana {label}: {err}");
                    Err(format!("no se pudo abrir la ventana: {err}"))
                }
            }
        }
    }
}

#[tauri::command]
pub fn ventana_cambio_ruta(
    window: tauri::WebviewWindow,
    estado: tauri::State<'_, EstadoVentanas>,
    ruta: String,
) {
    let clave = clave_de_ruta(&ruta);
    estado.lock().unwrap().registro.fijar_clave(window.label(), clave);
}

#[tauri::command]
pub fn listar_ventanas(
    app: tauri::AppHandle,
    estado: tauri::State<'_, EstadoVentanas>,
) -> Vec<VentanaInfo> {
    let mut v: Vec<VentanaInfo> = {
        let e = estado.lock().unwrap();
        e.registro
            .ventanas
            .iter()
            .map(|(label, ruta)| VentanaInfo {
                label: label.clone(),
                ruta: ruta.clone(),
                titulo: String::new(),
            })
            .collect()
    };
    for i in v.iter_mut() {
        if let Some(w) = app.get_webview_window(&i.label) {
            i.titulo = w.title().unwrap_or_default();
        }
    }
    // main primero, luego por label, para que el aviso sea estable.
    v.sort_by(|a, b| (a.label != PRINCIPAL, &a.label).cmp(&(b.label != PRINCIPAL, &b.label)));
    v
}

#[tauri::command]
pub fn enfocar_ventana(app: tauri::AppHandle, label: String) {
    if let Some(w) = app.get_webview_window(&label) {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

#[tauri::command]
pub fn cerrar_ventanas_secundarias(app: tauri::AppHandle) {
    for (label, w) in app.webview_windows() {
        if label.starts_with(PREFIJO) {
            let _ = w.close();
        }
    }
}

#[tauri::command]
pub fn fijar_topes(
    estado: tauri::State<'_, EstadoVentanas>,
    tope_memoria_baja: u32,
    tope_normal: u32,
    umbral_gib: u32,
) {
    match Topes::validar(tope_memoria_baja, tope_normal, umbral_gib) {
        Some(t) => {
            estado.lock().unwrap().topes = t;
            log::info!("topes de ventanas: {t:?}");
        }
        None => log::warn!(
            "topes de ventanas fuera de rango, se ignoran: {tope_memoria_baja}/{tope_normal}/{umbral_gib}"
        ),
    }
}

#[tauri::command]
pub fn contar_ventanas_secundarias(estado: tauri::State<'_, EstadoVentanas>) -> u32 {
    estado.lock().unwrap().registro.secundarias()
}

// ---------------------------------------------------------------------------
// Pruebas
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;

    const TOPE: u32 = 3;

    /// Simula abrir desde `desde` sin Tauri: decide y, si abre, registra.
    fn abrir(r: &mut Registro, ruta: &str, desde: &str, tope: u32) -> Decision {
        let clave = clave_de_ruta(ruta);
        let d = decidir(r, &clave, desde, tope);
        if let Decision::Abrir(l) = &d {
            r.insertar(l.clone(), clave);
        }
        d
    }

    #[test]
    fn abre_hasta_el_tope_y_la_siguiente_da_tope() {
        let mut r = Registro::nuevo();
        assert_eq!(abrir(&mut r, "/a", "main", TOPE), Decision::Abrir("ventana-1".into()));
        assert_eq!(abrir(&mut r, "/b", "main", TOPE), Decision::Abrir("ventana-2".into()));
        // main + 2 = 3 = tope
        assert_eq!(abrir(&mut r, "/c", "main", TOPE), Decision::Tope);
        assert_eq!(r.total(), 3);
    }

    #[test]
    fn misma_clave_desde_otra_ventana_enfoca() {
        let mut r = Registro::nuevo();
        abrir(&mut r, "/clientes/5?tab=pagos", "main", 8);
        assert_eq!(
            abrir(&mut r, "/clientes/5?tab=pagos&sort=x", "main", 8),
            Decision::Enfocar("ventana-1".into())
        );
    }

    #[test]
    fn misma_clave_desde_la_misma_ventana_no_enfoca() {
        let mut r = Registro::nuevo();
        abrir(&mut r, "/a", "main", 8);
        // ventana-1 pide su propia pantalla: abre una nueva, no se enfoca a sí misma.
        assert_eq!(abrir(&mut r, "/a", "ventana-1", 8), Decision::Abrir("ventana-2".into()));
    }

    #[test]
    fn el_tope_no_impide_enfocar() {
        let mut r = Registro::nuevo();
        abrir(&mut r, "/a", "main", 2);
        assert_eq!(abrir(&mut r, "/a", "main", 2), Decision::Enfocar("ventana-1".into()));
    }

    #[test]
    fn cerrar_libera_el_numero_mas_bajo() {
        let mut r = Registro::nuevo();
        abrir(&mut r, "/a", "main", 8);
        abrir(&mut r, "/b", "main", 8);
        abrir(&mut r, "/c", "main", 8);
        assert!(r.quitar("ventana-2"));
        assert_eq!(abrir(&mut r, "/d", "main", 8), Decision::Abrir("ventana-2".into()));
        assert!(!r.quitar("main"), "main nunca sale del registro");
    }

    #[test]
    fn cambio_de_ruta_actualiza_la_deduplicacion() {
        let mut r = Registro::nuevo();
        abrir(&mut r, "/a", "main", 8);
        r.fijar_clave("ventana-1", clave_de_ruta("/b"));
        assert_eq!(abrir(&mut r, "/b", "main", 8), Decision::Enfocar("ventana-1".into()));
        assert_eq!(abrir(&mut r, "/a", "main", 8), Decision::Abrir("ventana-2".into()));
    }

    #[test]
    fn tope_por_memoria() {
        let t = Topes::default();
        assert_eq!(tope_para_memoria(Some(5 * GIB), &t), 3);
        assert_eq!(tope_para_memoria(Some(8 * GIB), &t), 8);
        assert_eq!(tope_para_memoria(Some(16 * GIB), &t), 8);
        assert_eq!(tope_para_memoria(None, &t), 8);
    }

    #[test]
    fn fijar_topes_con_umbral_cambia_el_corte() {
        let t = Topes::validar(2, 6, 16).unwrap();
        assert_eq!(tope_para_memoria(Some(12 * GIB), &t), 2);
        assert_eq!(tope_para_memoria(Some(16 * GIB), &t), 6);
        assert_eq!(tope_para_memoria(None, &t), 6);
    }

    #[test]
    fn topes_fuera_de_rango_se_rechazan() {
        assert!(Topes::validar(0, 8, 8).is_none());
        assert!(Topes::validar(3, 21, 8).is_none());
        assert!(Topes::validar(3, 8, 0).is_none());
        assert!(Topes::validar(3, 8, 257).is_none());
        assert!(Topes::validar(1, 20, 256).is_some());
    }

    #[test]
    fn clave_ignora_orden_vacios_sort_order_y_slash_final() {
        assert_eq!(clave_de_ruta("/clientes?b=2&a=1&sort=x&c="), "/clientes?a=1&b=2");
        assert_eq!(clave_de_ruta("/clientes/?a=1&b=2&order=desc"), "/clientes?a=1&b=2");
        assert_eq!(clave_de_ruta("/clientes?a=1&b=2#seccion"), "/clientes?a=1&b=2");
        assert_eq!(clave_de_ruta("/"), "/");
        assert_eq!(clave_de_ruta("/?x="), "/");
        assert_eq!(clave_de_ruta("/ventas-locales?ventaId=9"), "/ventas-locales?ventaId=9");
        assert_ne!(clave_de_ruta("/clientes?a=1"), clave_de_ruta("/clientes?a=2"));
    }
}

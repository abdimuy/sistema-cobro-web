# Varias ventanas en el escritorio — diseño

Fecha: 2026-12-24 · Base: `origin/main` 6cc7a69 (escritorio 1.28.0)

## Problema

En la oficina quieren tener abiertas varias cosas a la vez (p. ej. un cliente
y Ventas Locales, o dos clientes para comparar), incluso en otro monitor. Hoy
la app tiene una sola ventana (`main`).

## Decisión

**Ventanas nativas de Tauri**, no pestañas dentro de la app.

- Cada pantalla ya tiene su dirección (`/clientes/:id?tab=`,
  `/ventas-locales?ventaId=`, `/garantias/:id`, `/almacenes/:id/inventario`,
  filtros de Clientes en la URL). Abrir una ventana es abrir esa dirección.
- Una ventana se puede llevar a otro monitor; una pestaña no.
- Pestañas obligarían a mantener montadas pantallas que hoy se desmontan.

## Cómo se usa

| Acción | Qué abre |
|---|---|
| Botón ⧉ en el encabezado de cada pantalla (`AppLayout`) | La pantalla actual, con su URL completa (filtros, pestaña, venta) |
| Ctrl+clic, clic con la rueda, o clic derecho → "Abrir en ventana nueva" en una fila | El detalle de esa fila |
| Ctrl+N (Cmd+N en Mac) | Inicio |

Filas que lo reciben en la v1 (donde hoy se navega al detalle):
- Clientes → ficha (`ClientesScreen.tsx:223`)
- Rutas → ficha del cliente (`RutasScreen.tsx:425`)
- Ventas Locales → detalle (`?ventaId=`)
- Garantías → detalle (`/garantias/:id`)
- Inventario de camionetas → almacén (`Traspasos.tsx:79`)

## Reglas

1. **No se abre lo mismo dos veces.** Si ya hay una ventana en esa dirección,
   se trae al frente. La clave es la ruta normalizada: `pathname` más los
   parámetros que eligen *qué* se ve (`ventaId`, `tab`, `usuario`); se ignoran
   orden, ordenamiento y parámetros vacíos.
2. **Tope por memoria de la computadora** (cuenta la ventana principal):
   - memoria total < 8 GiB → **3 ventanas**
   - memoria total ≥ 8 GiB o desconocida → **8 ventanas**
   - Se puede cambiar sin sacar versión: Firestore `config/escritorio_ventanas`
     `{ topeMemoriaBaja, topeNormal, umbralGiB }`. Se lee al arrancar; si no
     existe o falla, se usan los valores de arriba.
3. **Al llegar al tope** sale un aviso: "Tienes N ventanas abiertas. Cierra una
   para abrir otra", con la lista de ventanas y un botón "Ir" a cada una.
   **Nunca se cierra una ventana sola**: puede tener una captura a medias.

### Por qué esos números (datos de producción, Firestore, 2026-12-24)

8 computadoras de oficina con datos (`users.*.AUTHORIZED_DEVICES[].systemInfo`):
una con **5 GB** (AMD A9-9425, 2 núcleos), una con 15 GB y seis con 16–19 GB.
`get_ram_info` redondea hacia abajo y Windows descuenta la memoria de video, así
que son 6, 16 y 20 GB físicos. Es memoria **total**, no libre, y sólo existe
para usuarios con protección de dispositivo (puede haber más computadoras).

**No medido:** cuánto gasta cada ventana extra en WebView2. El tope de 3 para
la de 5 GB es conservador por eso; se ajusta con Firestore tras medir (ver
Pruebas).

## Arquitectura

### Rust (`src-tauri/src/ventanas.rs`, nuevo)

El registro de ventanas vive **en Rust**, no en el frontend: es el único lugar
que ve todas las ventanas a la vez, y así dos ventanas que abren al mismo
tiempo no se saltan el tope.

- `struct Registro { ventanas: HashMap<String /*label*/, String /*clave*/> }`
  dentro de `Mutex` en el estado de la app. Lógica pura (decidir *abrir /
  enfocar / tope*, elegir label libre, normalizar clave) separada de Tauri para
  probarla con `cargo test`.
- `#[tauri::command] abrir_ventana(ruta) -> { resultado: "abierta" | "enfocada" | "tope", ventanas }`
  - crea `WebviewWindowBuilder` con `WebviewUrl::App(ruta)`, label
    `ventana-<n>` usando **el número libre más bajo** (así `window-state`
    reabre la ventana 2 en el monitor donde estuvo la ventana 2).
- `#[tauri::command] ventana_cambio_ruta(ruta)` — cada ventana avisa al
  navegar, para que la regla "no duplicar" use la ruta actual y no la inicial.
- `#[tauri::command] listar_ventanas()` y `enfocar_ventana(label)` para el aviso
  del tope.
- `#[tauri::command] cerrar_ventanas_secundarias()` para el cierre de sesión.
- Tope: `get_ram_info` se parte en una función que devuelve bytes (`u64`) y la
  de texto que ya existe la usa. El tope remoto llega del frontend con
  `fijar_topes(...)` al arrancar.

### Cambios en `lib.rs`

- `on_window_event` **CloseRequested**: sólo `main` se esconde (sigue
  viviendo en la bandeja); `ventana-*` se cierra de verdad y sale del registro.
  Hoy esconde *cualquier* ventana, y las secundarias se irían acumulando ocultas.
- `single_instance` y la bandeja siguen enfocando `main`. Sin cambio.

### Permisos (`capabilities/default.json`)

Agregar `"ventana-*"` a `windows`. Sin eso las ventanas nuevas no pueden
guardar archivos, usar diálogos ni el log.

### Frontend

- `src/lib/ventanas.ts`: `esVentanaPrincipal()` (label `main`),
  `abrirEnVentanaNueva(ruta)` (invoca Rust y muestra el aviso del tope),
  `claveDeRuta()` en espejo de la de Rust sólo para pruebas de contrato.
- Componente `<EnlaceVentana to=...>` / hook `useAbrirFila(ruta)`: clic normal
  navega como hoy; Ctrl/Cmd+clic, rueda o menú contextual abren ventana.
- Reporte de ruta: `NavigationSetter` ya ve cada navegación; ahí se llama
  `ventana_cambio_ruta`.

**Trabajo de fondo sólo en la ventana principal.** Si no, se repite en cada
ventana:

| Qué | Archivo | En secundarias |
|---|---|---|
| Buscar e instalar actualización (cada 30 min, instala solo) | `UpdaterContext.tsx` | No corre |
| SSE de notificaciones, notificación nativa, toast, globo de la bandeja, autoarranque | `NotificationContext.tsx` | No corre |
| Sondeo de Bandeja | `useCola.ts` | **Sí** corre: es la pantalla abierta, no trabajo global |

**Actualización con ventanas abiertas.** Instalar reinicia la app y cerraría
las secundarias. Si hay ventanas secundarias abiertas, la instalación espera
hasta que se cierren o hasta la siguiente revisión; la principal muestra
"Hay una actualización; se instala al cerrar las demás ventanas".

### Sincronización entre ventanas

Con eventos de Tauri (`emit` / `listen`), que llegan a todas las ventanas sin
depender de que WebView2 comparta `BroadcastChannel`.

- `datos-cambiaron`: lo emite la ventana que hizo una escritura con éxito
  (interceptor de axios y envoltura de `fetch` para métodos ≠ GET). Las otras
  ventanas muestran una barra chica: "Hubo cambios en otra ventana ·
  Actualizar", que vuelve a montar la pantalla actual. No se recarga sola
  (podría borrar lo que el usuario está capturando) y no requiere tocar cada
  pantalla.
- `sesion-cerrada`: al cerrar sesión en cualquier ventana, Rust cierra todas
  las `ventana-*` y la principal vuelve al login.

### Sesión

Firebase guarda la sesión en IndexedDB del origen de la app; todas las
ventanas comparten carpeta de datos de WebView2, así que la ventana nueva
**debería** entrar ya autenticada. **No medido**: es la primera prueba.
La protección de dispositivo se revisa igual en cada ventana (mismo equipo,
misma huella).

### Lo que se acepta tal cual

- Preferencias en `localStorage` (columnas, vista, tema) se comparten; si dos
  ventanas las cambian, gana la última. Igual que hoy entre reinicios.
- Cerrar una ventana secundaria con una captura a medias no pregunta. Es lo
  mismo que hoy al navegar a otra pantalla.

## Pruebas

**Automáticas**
- `cargo test` de `Registro`: abre hasta el tope; la siguiente da `tope`;
  misma clave da `enfocada`; cerrar libera el número; tope 3 con 5 GiB y 8
  con 16 GiB y con memoria desconocida; normalizar clave ignora orden y
  parámetros de vista. Control positivo: cada prueba se pone roja al quitar la
  regla que guarda.
- vitest: `UpdaterContext` y `NotificationContext` no arrancan con label
  ≠ `main`; el interceptor emite `datos-cambiaron` sólo en escrituras exitosas;
  `useAbrirFila` navega con clic normal y abre ventana con Ctrl+clic.
- Contrato: la misma tabla de rutas → clave produce lo mismo en Rust y en TS.

**En Windows (a mano, antes de publicar)**
1. Ventana nueva entra sin pedir sesión.
2. Llevarla al segundo monitor, cerrarla, reabrir: vuelve a ese monitor.
3. Exportar/guardar archivo desde una ventana secundaria.
4. Cerrar sesión en una secundaria: se cierran todas.
5. Llegar al tope; el aviso lista y enfoca ventanas.
6. Actualización con secundarias abiertas: no reinicia.
7. **Medición en la computadora de 5 GB** (Administrador de tareas, memoria de
   "Sistema Muebles San Pablo" + WebView2 con Microsip abierto): con 1, 2 y 3
   ventanas. Con eso se confirma o se mueve el tope en Firestore.

## Fuera de alcance (v1)

Pestañas, arrastrar contenido entre ventanas, reabrir las ventanas al reiniciar
la app, botón ⧉ en diálogos y paneles laterales.

## Riesgos y sin verificar

- Costo de memoria por ventana (no medido).
- Sesión compartida entre ventanas (no medido).
- Puede haber computadoras de oficina sin `systemInfo` registrado; para ellas
  aplica el tope normal (8).
- No toca dinero: no aplica CLAUDE.md §8 del API. Las escrituras siguen
  pasando por el API igual que hoy.

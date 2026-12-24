import { invoke } from "@tauri-apps/api/core"
import { getCurrentWindow } from "@tauri-apps/api/window"
import { toast } from "sonner"

export type ResultadoAbrir = "abierta" | "enfocada" | "tope"

export interface AbrirResultado {
  resultado: ResultadoAbrir
  label: string | null
  abiertas: number
  tope: number
}

export interface VentanaInfo {
  label: string
  ruta: string
  titulo: string
}

const ETIQUETA_PRINCIPAL = "main"
const TITULO_APP = "Sistema Muebles San Pablo"

/** Label de la ventana actual. Fuera de Tauri (navegador, pruebas) es la principal. */
export function etiquetaVentana(): string {
  try {
    return getCurrentWindow().label || ETIQUETA_PRINCIPAL
  } catch {
    return ETIQUETA_PRINCIPAL
  }
}

export function esVentanaPrincipal(): boolean {
  return etiquetaVentana() === ETIQUETA_PRINCIPAL
}

// Más específica primero: "/clientes/12" debe ganar a "/clientes".
const TITULOS: ReadonlyArray<[RegExp, string]> = [
  [/^\/clientes\/[^/]+/, "Cliente"],
  [/^\/clientes/, "Clientes"],
  [/^\/garantias\/[^/]+/, "Garantía"],
  [/^\/garantias/, "Garantías"],
  [/^\/almacenes\/[^/]+\/inventario/, "Inventario"],
  [/^\/inventario-camionetas/, "Inventario de camionetas"],
  [/^\/asignacion-almacenes/, "Asignar vendedores"],
  [/^\/ventas-locales/, "Ventas locales"],
  [/^\/sales/, "Ventas"],
  [/^\/failed-intents/, "Ventas fallidas"],
  [/^\/winback/, "Winback"],
  [/^\/rutas/, "Rutas"],
  [/^\/cartera/, "Cartera"],
  [/^\/settings/, "Usuarios"],
  [/^\/create-user/, "Nuevo usuario"],
  [/^\/configuracion/, "Configuración"],
  [/^\/bandeja/, "Bandeja"],
]

export function tituloDeRuta(ruta: string): string {
  const pathname = ruta.split(/[?#]/)[0] || "/"
  const hallado = TITULOS.find(([re]) => re.test(pathname))
  return hallado ? `${TITULO_APP} — ${hallado[1]}` : `${TITULO_APP} — Inicio`
}

/** Aviso de tope: lista las ventanas con un botón "Ir". Nunca cierra ninguna. */
export const AVISO_TOPE_EVENTO = "msp:aviso-tope"
export interface AvisoTope {
  abiertas: number
}

function mostrarAvisoTope(abiertas: number) {
  window.dispatchEvent(new CustomEvent<AvisoTope>(AVISO_TOPE_EVENTO, { detail: { abiertas } }))
}

export async function abrirEnVentanaNueva(ruta: string, titulo?: string): Promise<void> {
  try {
    const r = await invoke<AbrirResultado>("abrir_ventana", {
      ruta,
      titulo: titulo ?? tituloDeRuta(ruta),
    })
    if (r.resultado === "tope") mostrarAvisoTope(r.abiertas)
  } catch {
    toast.error("No se pudo abrir la ventana")
  }
}

export async function listarVentanas(): Promise<VentanaInfo[]> {
  return invoke<VentanaInfo[]>("listar_ventanas")
}

export async function enfocarVentana(label: string): Promise<void> {
  await invoke("enfocar_ventana", { label })
}

export async function contarVentanasSecundarias(): Promise<number> {
  try {
    return await invoke<number>("contar_ventanas_secundarias")
  } catch {
    return 0
  }
}

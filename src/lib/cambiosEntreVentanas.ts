import type { AxiosInstance } from "axios"
import axios from "axios"
import { emit } from "@tauri-apps/api/event"
import { URL_API, URL_API_V2 } from "@/constants/api"
import { etiquetaVentana } from "./ventanas"

export const EVENTO_DATOS = "datos-cambiaron"
const ESPERA_MS = 300

let temporizador: ReturnType<typeof setTimeout> | null = null

/** Avisa a las demás ventanas (con debounce) que hubo una escritura exitosa. */
export function avisarCambio(): void {
  if (temporizador) clearTimeout(temporizador)
  temporizador = setTimeout(() => {
    temporizador = null
    emit(EVENTO_DATOS, { origen: etiquetaVentana() }).catch(() => {})
  }, ESPERA_MS)
}

const esEscritura = (metodo?: string) => !!metodo && metodo.toUpperCase() !== "GET" && metodo.toUpperCase() !== "HEAD" && metodo.toUpperCase() !== "OPTIONS"

/** Interceptor de respuesta: sólo las escrituras que salieron 2xx. */
export function cubrirInstancia(instancia: Pick<AxiosInstance, "interceptors">): void {
  instancia.interceptors.response.use((resp) => {
    if (esEscritura(resp.config?.method) && resp.status >= 200 && resp.status < 300) avisarCambio()
    return resp
  })
}

const BASES = [URL_API, URL_API_V2].filter(Boolean)

function urlDe(entrada: RequestInfo | URL): string {
  if (typeof entrada === "string") return entrada
  if (entrada instanceof URL) return entrada.href
  return entrada.url
}

let fetchEnvuelto = false

/** Instala una vez: axios global y `window.fetch` filtrado por base del API. */
export function instalarEmisorDeCambios(): void {
  if (fetchEnvuelto) return
  fetchEnvuelto = true
  cubrirInstancia(axios)
  const original = window.fetch.bind(window)
  window.fetch = async (entrada, init) => {
    const resp = await original(entrada, init)
    const metodo = init?.method ?? (typeof entrada === "object" && "method" in entrada ? entrada.method : "GET")
    if (resp.ok && esEscritura(metodo) && BASES.some((b) => urlDe(entrada).startsWith(b))) avisarCambio()
    return resp
  }
}

import { useEffect, useRef, useState } from "react"
import { useLocation } from "react-router-dom"
import { invoke } from "@tauri-apps/api/core"
import { emit, listen } from "@tauri-apps/api/event"
import { doc, getDoc } from "firebase/firestore"
import { db } from "../../../firebase"
import { useAuth } from "@/hooks/useAuth"
import { Button } from "@/components/ui/button"
import { abrirEnVentanaNueva, esVentanaPrincipal, etiquetaVentana } from "@/lib/ventanas"
import { EVENTO_DATOS, instalarEmisorDeCambios } from "@/lib/cambiosEntreVentanas"
import { refrescarPantalla } from "@/lib/refrescoPantalla"
import { AvisoTope } from "./AvisoTope"
import { MenuVentanaNueva } from "./MenuVentanaNueva"

export const EVENTO_SESION = "sesion-cerrada"

interface TopesConfig {
  topeMemoriaBaja: number
  topeNormal: number
  umbralGiB: number
}

const entero = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v > 0

async function fijarTopesRemotos() {
  try {
    const snap = await getDoc(doc(db, "config", "escritorio_ventanas"))
    if (!snap.exists()) return
    const c = snap.data() as Partial<TopesConfig>
    if (!entero(c.topeMemoriaBaja) || !entero(c.topeNormal) || !entero(c.umbralGiB)) return
    await invoke("fijar_topes", {
      topeMemoriaBaja: c.topeMemoriaBaja,
      topeNormal: c.topeNormal,
      umbralGib: c.umbralGiB,
    })
  } catch {
    // Sin config remota Rust usa 3/8/8.
  }
}

export function CoordinadorVentanas() {
  const { isAuthenticated, logout } = useAuth()
  const location = useLocation()
  const [hayCambios, setHayCambios] = useState(false)
  const estabaAutenticada = useRef(isAuthenticated)
  const autenticadaRef = useRef(isAuthenticated)
  const logoutRef = useRef(logout)
  autenticadaRef.current = isAuthenticated
  logoutRef.current = logout

  useEffect(() => {
    instalarEmisorDeCambios()
    if (esVentanaPrincipal()) void fijarTopesRemotos()
  }, [])

  // Cada ventana reporta su ruta para que Rust no abra la misma dos veces.
  useEffect(() => {
    invoke("ventana_cambio_ruta", { ruta: location.pathname + location.search }).catch(() => {})
  }, [location.pathname, location.search])

  // Cerrar sesión en cualquier ventana cierra las demás.
  useEffect(() => {
    if (estabaAutenticada.current && !isAuthenticated) {
      emit(EVENTO_SESION, { origen: etiquetaVentana() }).catch(() => {})
      invoke("cerrar_ventanas_secundarias").catch(() => {})
    }
    estabaAutenticada.current = isAuthenticated
  }, [isAuthenticated])

  useEffect(() => {
    let activo = true
    const bajas: Array<() => void> = []
    const registrar = (p: Promise<() => void>) =>
      p.then((u) => (activo ? bajas.push(u) : u())).catch(() => {})

    registrar(
      listen(EVENTO_DATOS, (e) => {
        const origen = (e.payload as { origen?: string } | undefined)?.origen
        if (origen !== etiquetaVentana()) setHayCambios(true)
      }),
    )
    registrar(
      listen(EVENTO_SESION, () => {
        if (esVentanaPrincipal() && autenticadaRef.current) void logoutRef.current()
      }),
    )
    return () => {
      activo = false
      bajas.forEach((u) => u())
    }
  }, [])

  // Ctrl+N / Cmd+N: ventana nueva en Inicio.
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault()
        void abrirEnVentanaNueva("/")
      }
    }
    window.addEventListener("keydown", alTeclear)
    return () => window.removeEventListener("keydown", alTeclear)
  }, [])

  return (
    <>
      {hayCambios && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 text-sm shadow-lg"
        >
          <span>Hubo cambios en otra ventana</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              refrescarPantalla()
              setHayCambios(false)
            }}
          >
            Actualizar
          </Button>
        </div>
      )}
      <AvisoTope />
      <MenuVentanaNueva />
    </>
  )
}

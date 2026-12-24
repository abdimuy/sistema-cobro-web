import { useMemo } from "react"
import type { MouseEvent } from "react"
import { abrirEnVentanaNueva } from "./ventanas"

export const MENU_VENTANA_EVENTO = "msp:menu-ventana"
export interface MenuVentanaDetalle {
  x: number
  y: number
  ruta: string
}

export interface PropsAbrirFila {
  onClick: (e: MouseEvent<HTMLElement>) => void
  onMouseDown: (e: MouseEvent<HTMLElement>) => void
  onAuxClick: (e: MouseEvent<HTMLElement>) => void
  onContextMenu: (e: MouseEvent<HTMLElement>) => void
}

/**
 * Clic normal: `alNavegar` (como hoy). Ctrl/Cmd+clic y rueda: ventana nueva.
 * Clic derecho: menú "Abrir en ventana nueva" (lo pinta `MenuVentanaNueva`).
 */
export function propsAbrirFila(ruta: string | undefined, alNavegar: () => void): PropsAbrirFila {
  return {
    onClick: (e) => {
      if (ruta && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        e.stopPropagation()
        void abrirEnVentanaNueva(ruta)
        return
      }
      alNavegar()
    },
    // La rueda dispara el autoscroll del navegador en mousedown.
    onMouseDown: (e) => {
      if (ruta && e.button === 1) e.preventDefault()
    },
    onAuxClick: (e) => {
      if (ruta && e.button === 1) {
        e.preventDefault()
        e.stopPropagation()
        void abrirEnVentanaNueva(ruta)
      }
    },
    onContextMenu: (e) => {
      if (!ruta) return
      e.preventDefault()
      window.dispatchEvent(
        new CustomEvent<MenuVentanaDetalle>(MENU_VENTANA_EVENTO, {
          detail: { x: e.clientX, y: e.clientY, ruta },
        }),
      )
    },
  }
}

export function useAbrirFila(ruta: string | undefined, alNavegar: () => void): PropsAbrirFila {
  // alNavegar cambia en cada render; la identidad de los manejadores no importa.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => propsAbrirFila(ruta, alNavegar), [ruta, alNavegar])
}

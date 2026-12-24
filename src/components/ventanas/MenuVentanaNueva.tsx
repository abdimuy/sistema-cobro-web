import { useEffect, useState } from "react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MENU_VENTANA_EVENTO, type MenuVentanaDetalle } from "@/lib/abrirFila"
import { abrirEnVentanaNueva } from "@/lib/ventanas"

// Menú de clic derecho: un dropdown de Radix anclado a un disparador invisible
// puesto en la posición del cursor.
export function MenuVentanaNueva() {
  const [menu, setMenu] = useState<MenuVentanaDetalle | null>(null)

  useEffect(() => {
    const alAbrir = (e: Event) => setMenu((e as CustomEvent<MenuVentanaDetalle>).detail)
    window.addEventListener(MENU_VENTANA_EVENTO, alAbrir)
    return () => window.removeEventListener(MENU_VENTANA_EVENTO, alAbrir)
  }, [])

  if (!menu) return null
  return (
    <DropdownMenu open onOpenChange={(o) => !o && setMenu(null)} modal={false}>
      <DropdownMenuTrigger asChild>
        <span
          aria-hidden
          style={{ position: "fixed", left: menu.x, top: menu.y, width: 1, height: 1 }}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={0}>
        <DropdownMenuItem
          onSelect={() => {
            void abrirEnVentanaNueva(menu.ruta)
          }}
        >
          Abrir en ventana nueva
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

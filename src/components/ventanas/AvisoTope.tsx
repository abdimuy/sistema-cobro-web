import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import {
  AVISO_TOPE_EVENTO,
  enfocarVentana,
  listarVentanas,
  type AvisoTope as AvisoTopeDetalle,
  type VentanaInfo,
} from "@/lib/ventanas"

export function AvisoTope() {
  const [abiertas, setAbiertas] = useState<number | null>(null)
  const [ventanas, setVentanas] = useState<VentanaInfo[]>([])

  useEffect(() => {
    const alTope = (e: Event) => {
      setAbiertas((e as CustomEvent<AvisoTopeDetalle>).detail.abiertas)
      listarVentanas().then(setVentanas).catch(() => setVentanas([]))
    }
    window.addEventListener(AVISO_TOPE_EVENTO, alTope)
    return () => window.removeEventListener(AVISO_TOPE_EVENTO, alTope)
  }, [])

  return (
    <Dialog open={abiertas !== null} onOpenChange={(o) => !o && setAbiertas(null)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Tienes {abiertas} ventanas abiertas</DialogTitle>
          <DialogDescription>Cierra una para abrir otra</DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-1">
          {ventanas.map((v) => (
            <li key={v.label} className="flex items-center justify-between gap-3 text-sm">
              <span className="truncate">{v.titulo.replace(/^.*— /, "")}</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  enfocarVentana(v.label).catch(() => {})
                  setAbiertas(null)
                }}
              >
                Ir
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

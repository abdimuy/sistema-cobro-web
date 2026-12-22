import { Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ejecutarComandoFolioGarantia } from "../application/usecases/comandos";
import {
  nuevaIdentidadComando,
  type IdentidadComando,
} from "../domain/comandos";
import { mensajeErrorGarantias } from "../infrastructure/mappers/errorMapper";
import { useGarantiasPort } from "../presentation/context/useGarantiasPort";

interface Props {
  garantiaId: string | null;
  folio?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function CancelarGarantiaDialog({
  garantiaId,
  folio,
  open,
  onOpenChange,
  onSuccess,
}: Props) {
  const port = useGarantiasPort();
  const [motivo, setMotivo] = useState("");
  const [motivoEnviado, setMotivoEnviado] = useState<string | null>(null);
  const [identidad, setIdentidad] = useState<IdentidadComando | null>(null);
  const [enviando, setEnviando] = useState(false);
  const enviandoRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  function reiniciar() {
    setMotivo("");
    setMotivoEnviado(null);
    setIdentidad(null);
    setError(null);
  }

  function manejarCambioAbierto(nuevoEstado: boolean) {
    if (enviandoRef.current || enviando) return;
    if (!nuevoEstado) {
      reiniciar();
    }
    onOpenChange(nuevoEstado);
  }

  async function confirmarCancelacion() {
    if (!garantiaId || enviandoRef.current || enviando) return;
    const motivoLimpio = motivo.trim();
    if (!motivoLimpio) {
      setError("La cancelación requiere un motivo.");
      return;
    }

    const identidadActual =
      identidad && motivoEnviado === motivoLimpio
        ? identidad
        : nuevaIdentidadComando();

    enviandoRef.current = true;
    setMotivoEnviado(motivoLimpio);
    setIdentidad(identidadActual);
    setEnviando(true);
    setError(null);

    try {
      await ejecutarComandoFolioGarantia(
        port,
        garantiaId,
        { tipo: "cancelar", motivo: motivoLimpio },
        identidadActual,
      );
      reiniciar();
      toast.success("Garantía cancelada correctamente.");
      onOpenChange(false);
      onSuccess();
    } catch (e) {
      const mensaje = mensajeErrorGarantias(e);
      setError(mensaje);
      toast.error(mensaje);
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  const motivoId = `cancelar-garantia-motivo-${garantiaId ?? "none"}`;

  return (
    <Dialog open={open} onOpenChange={manejarCambioAbierto}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            Cancelar garantía{folio ? ` · ${folio}` : ""}
          </DialogTitle>
          <DialogDescription>
            Las garantías canceladas dejan de aceptar movimientos. Indica el
            motivo para que quede registrado en el historial.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor={motivoId} className="text-xs">
            Motivo de cancelación
          </Label>
          <Textarea
            id={motivoId}
            aria-label="Motivo de cancelación"
            placeholder="Describe el motivo de la cancelación..."
            value={motivo}
            maxLength={500}
            rows={4}
            disabled={enviando}
            onChange={(e) => {
              setMotivo(e.target.value);
              if (identidad) {
                setIdentidad(null);
                setMotivoEnviado(null);
                setError(null);
              }
            }}
          />
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={enviando}
            onClick={() => manejarCambioAbierto(false)}
          >
            Volver
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={enviando}
            onClick={() => void confirmarCancelacion()}
          >
            {enviando && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {enviando
              ? "Cancelando..."
              : error && identidad
                ? "Reintentar cancelación"
                : "Cancelar garantía"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

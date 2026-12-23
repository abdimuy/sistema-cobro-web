import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { vincularVentaGarantia } from "../application/usecases/comandos";
import { listarVentasClienteGarantia } from "../application/usecases/consultas";
import {
  nuevaIdentidadComando,
  type IdentidadComando,
} from "../domain/comandos";
import {
  formatearFechaDiaGarantia,
} from "../domain/fechas";
import type { VentasDeClienteGarantia } from "../domain/garantia";
import { apperrorToDomainError } from "../infrastructure/mappers/errorMapper";
import { useGarantiasPort } from "../presentation/context/useGarantiasPort";

interface Props {
  garantiaId: string;
  folio: string;
  clienteId: number | undefined;
  folioCapturado?: string;
  open: boolean;
  onOpenChange: (abierto: boolean) => void;
  onSuccess: () => void;
}

export function VincularVentaDialog(props: Props) {
  // El contenido se monta sólo abierto: el estado (búsqueda, selección)
  // nace limpio en cada apertura.
  if (!props.open) return null;
  return <VincularVentaContenido {...props} />;
}

function VincularVentaContenido({
  garantiaId,
  folio,
  clienteId,
  folioCapturado,
  open,
  onOpenChange,
  onSuccess,
}: Props) {
  const port = useGarantiasPort();
  const [datos, setDatos] = useState<VentasDeClienteGarantia | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [seleccion, setSeleccion] = useState<number | null>(null);
  const [enviando, setEnviando] = useState(false);
  const enviandoRef = useRef(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const capturado = folioCapturado?.trim() ?? "";
  const [busqueda, setBusqueda] = useState(capturado);
  const [folioActivo, setFolioActivo] = useState(capturado);
  const [pendiente, setPendiente] = useState<{
    ventaId: number;
    identidad: IdentidadComando;
  } | null>(null);

  useEffect(() => {
    setDatos(null);
    setErrorCarga(null);
    if (clienteId === undefined) {
      setErrorCarga("El folio no tiene cliente.");
      return;
    }
    const controlador = new AbortController();
    setCargando(true);
    listarVentasClienteGarantia(
      port,
      clienteId,
      folioActivo ? { folio: folioActivo } : {},
      controlador.signal,
    )
      .then((r) => setDatos(r))
      .catch((e: unknown) => {
        if (controlador.signal.aborted) return;
        setErrorCarga(apperrorToDomainError(e).message);
      })
      .finally(() => {
        if (!controlador.signal.aborted) setCargando(false);
      });
    return () => controlador.abort();
  }, [clienteId, port, recarga, folioActivo]);

  function buscar() {
    setSeleccion(null);
    setErrorEnvio(null);
    setFolioActivo(busqueda.trim());
    setRecarga((n) => n + 1);
  }

  async function confirmar() {
    if (seleccion === null || enviandoRef.current) return;
    const identidad =
      pendiente?.ventaId === seleccion
        ? pendiente.identidad
        : nuevaIdentidadComando();
    enviandoRef.current = true;
    setPendiente({ ventaId: seleccion, identidad });
    setEnviando(true);
    setErrorEnvio(null);
    try {
      await vincularVentaGarantia(port, garantiaId, seleccion, identidad);
      toast.success("Venta vinculada.");
      onOpenChange(false);
      onSuccess();
    } catch (e) {
      const { code, message: mensaje } = apperrorToDomainError(e);
      toast.error(mensaje);
      if (code === "warranty_sale_already_linked") {
        // El folio ya quedó vinculado (p. ej. un intento previo con timeout):
        // se cierra y se recarga detalle y bandeja.
        onOpenChange(false);
        onSuccess();
      } else {
        setErrorEnvio(mensaje);
        if (code === "warranty_sale_has_open_folio") {
          // Otra oficina abrió garantía sobre esa venta: se recarga el listado.
          setSeleccion(null);
          setRecarga((n) => n + 1);
        }
      }
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(a) => !enviando && onOpenChange(a)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Vincular venta</DialogTitle>
          <DialogDescription>Folio {folio}</DialogDescription>
        </DialogHeader>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            buscar();
          }}
        >
          <Input
            aria-label="Buscar por folio"
            placeholder="Buscar por folio"
            value={busqueda}
            disabled={enviando}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          <Button type="submit" variant="outline" size="sm" disabled={enviando}>
            Buscar
          </Button>
        </form>

        <div className="max-h-[50vh] space-y-2 overflow-y-auto">
          {cargando && (
            <p role="status" className="text-sm text-muted-foreground">
              Cargando ventas...
            </p>
          )}
          {errorCarga && (
            <p role="alert" className="text-sm text-destructive">
              {errorCarga}
            </p>
          )}
          {datos && datos.ventas.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {folioActivo
                ? "No se encontró esa venta del cliente"
                : "El cliente no tiene ventas."}
            </p>
          )}
          {datos?.ventas.map((v) => {
            const ocupada = v.garantia_abierta !== undefined;
            const elegida = seleccion === v.venta_id;
            return (
              <button
                key={v.venta_id}
                type="button"
                role="radio"
                aria-checked={elegida}
                aria-label={`Venta ${v.folio}`}
                disabled={ocupada || enviando}
                onClick={() => setSeleccion(v.venta_id)}
                className={cn(
                  "w-full rounded-md border p-3 text-left text-sm transition-colors",
                  elegida
                    ? "border-primary bg-primary/5"
                    : "border-border/60 hover:bg-muted/40",
                  ocupada && "cursor-not-allowed opacity-50",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-medium">{v.folio}</span>
                  <span className="text-xs text-muted-foreground">
                    {formatearFechaDiaGarantia(v.fecha)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {v.estado_cuenta.etiqueta} · Vigencia{" "}
                  {formatearFechaDiaGarantia(v.vigencia_hasta)}
                  {v.garantia_vigente ? "" : " (vencida)"}
                </p>
                {v.articulos.length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {v.articulos.map((a) => a.nombre).join(", ")}
                  </p>
                )}
                {ocupada && (
                  <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                    Ya tiene garantía abierta: {v.garantia_abierta?.folio}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {errorEnvio && (
          <p role="alert" className="text-xs text-destructive">
            {errorEnvio}
          </p>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={enviando}
            onClick={() => onOpenChange(false)}
          >
            Volver
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={seleccion === null || enviando}
            onClick={() => void confirmar()}
          >
            {enviando && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {enviando ? "Vinculando..." : "Vincular"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

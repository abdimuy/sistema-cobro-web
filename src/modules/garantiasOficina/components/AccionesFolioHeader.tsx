import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { toast } from "sonner";
import {
  agregarArticuloGarantia,
  ejecutarComandoFolioGarantia,
} from "../application/usecases/comandos";
import {
  nuevaIdentidadComando,
  type IdentidadComando,
  type SolicitudComandoFolio,
} from "../domain/comandos";
import {
  puedeCerrarGarantia,
  puedeListoEntrega,
} from "../domain/permisos";
import { mensajeErrorGarantias } from "../infrastructure/mappers/errorMapper";
import { useGarantiasPort } from "../presentation/context/useGarantiasPort";
import { esErrorJustificacionDesvio } from "./erroresGarantiaUi";

const TEXTOS_COMANDO_FOLIO = {
  "iniciar-proceso": {
    etiqueta: "Iniciar proceso",
    enviando: "Iniciando...",
    reintentar: "Reintentar iniciar proceso",
  },
  "listo-entrega": {
    etiqueta: "Listo para entrega",
    enviando: "Actualizando...",
    reintentar: "Reintentar listo para entrega",
  },
} as const;

interface Props {
  garantiaId: string;
  permisos: readonly string[];
  onSuccess: () => void;
}

type PanelFolio = "agregar" | "cerrar" | "cancelar" | null;

type OperacionFolioPendiente =
  | {
      tipo: "comando";
      comando: SolicitudComandoFolio;
      identidad: IdentidadComando;
    }
  | {
      tipo: "agregar-articulo";
      datos: { clave: string; description: string };
      identidad: IdentidadComando;
    };

export function AccionesFolioHeader({
  garantiaId,
  permisos,
  onSuccess,
}: Props) {
  const port = useGarantiasPort();

  const puedeCrear = permisos.includes("garantias:crear");
  const puedeActualizar = puedeListoEntrega(permisos);
  const puedeCerrar = puedeCerrarGarantia(permisos);

  const [panel, setPanel] = useState<PanelFolio>(null);
  const [clave, setClave] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [motivo, setMotivo] = useState("");
  const [justificacion, setJustificacion] = useState("");
  const [requiereJustificacion, setRequiereJustificacion] = useState(false);
  const [pendiente, setPendiente] = useState<OperacionFolioPendiente | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!puedeCrear && !puedeActualizar && !puedeCerrar) {
    return null;
  }

  function limpiarFormulario() {
    setPanel(null);
    setClave("");
    setDescripcion("");
    setMotivo("");
    setJustificacion("");
    setRequiereJustificacion(false);
    setPendiente(null);
    setError(null);
  }

  function abrirPanel(destino: PanelFolio) {
    if (enviando) return;
    setPanel((actual) => (actual === destino ? null : destino));
    setPendiente(null);
    setRequiereJustificacion(false);
    setError(null);
  }

  async function ejecutar(operacion: OperacionFolioPendiente) {
    if (enviando) return;
    setPendiente(operacion);
    setEnviando(true);
    setError(null);

    try {
      if (operacion.tipo === "agregar-articulo") {
        await agregarArticuloGarantia(
          port,
          garantiaId,
          operacion.datos,
          operacion.identidad,
        );
        limpiarFormulario();
        toast.success("Artículo agregado correctamente.");
      } else {
        await ejecutarComandoFolioGarantia(
          port,
          garantiaId,
          operacion.comando,
          operacion.identidad,
        );
        limpiarFormulario();
        toast.success("Operación de folio registrada correctamente.");
      }
      onSuccess();
    } catch (e) {
      const mensaje = mensajeErrorGarantias(e);
      setError(mensaje);
      toast.error(mensaje);
      if (
        operacion.tipo === "comando" &&
        operacion.comando.tipo === "cerrar" &&
        esErrorJustificacionDesvio(e)
      ) {
        setRequiereJustificacion(true);
        setPanel("cerrar");
      }
    } finally {
      setEnviando(false);
    }
  }

  function lanzarComandoDirecto(tipo: "iniciar-proceso" | "listo-entrega") {
    if (!puedeActualizar || enviando) return;
    setPanel(null);
    setRequiereJustificacion(false);

    const identidad =
      pendiente?.tipo === "comando" && pendiente.comando.tipo === tipo
        ? pendiente.identidad
        : nuevaIdentidadComando();

    void ejecutar({
      tipo: "comando",
      comando: { tipo },
      identidad,
    });
  }

  function enviarAgregarArticulo() {
    if (!puedeCrear || enviando) return;
    const claveLimpia = clave.trim();
    const descripcionLimpia = descripcion.trim();
    if (!claveLimpia || claveLimpia.length > 50 || descripcion.length > 500) {
      setError("Revisa la clave y la descripción del artículo.");
      return;
    }

    const identidad =
      pendiente?.tipo === "agregar-articulo" &&
      pendiente.datos.clave === claveLimpia &&
      pendiente.datos.description === descripcionLimpia
        ? pendiente.identidad
        : nuevaIdentidadComando();

    void ejecutar({
      tipo: "agregar-articulo",
      datos: {
        clave: claveLimpia,
        description: descripcionLimpia,
      },
      identidad,
    });
  }

  function enviarCancelar() {
    if (!puedeCerrar || enviando) return;
    const motivoLimpio = motivo.trim();
    if (!motivoLimpio) {
      setError("La cancelación requiere un motivo.");
      return;
    }

    const identidad =
      pendiente?.tipo === "comando" &&
      pendiente.comando.tipo === "cancelar" &&
      pendiente.comando.motivo === motivoLimpio
        ? pendiente.identidad
        : nuevaIdentidadComando();

    void ejecutar({
      tipo: "comando",
      comando: { tipo: "cancelar", motivo: motivoLimpio },
      identidad,
    });
  }

  function enviarCerrar() {
    if (!puedeCerrar || enviando) return;
    const texto = justificacion.trim();
    if (requiereJustificacion && !texto) {
      setError("La justificación de desvío es obligatoria para cerrar la garantía.");
      return;
    }

    const mismoCerrar =
      pendiente?.tipo === "comando" &&
      pendiente.comando.tipo === "cerrar" &&
      (requiereJustificacion ||
        (pendiente.comando.justificacion_desvio ?? "") === texto);

    const identidad = mismoCerrar
      ? pendiente.identidad
      : nuevaIdentidadComando();

    void ejecutar({
      tipo: "comando",
      comando: {
        tipo: "cerrar",
        ...(texto ? { justificacion_desvio: texto } : {}),
      },
      identidad,
    });
  }

  const claveId = `folio-agregar-clave-${garantiaId}`;
  const descripcionId = `folio-agregar-descripcion-${garantiaId}`;
  const justificacionId = `folio-cerrar-justificacion-${garantiaId}`;
  const motivoId = `folio-cancelar-motivo-${garantiaId}`;

  return (
    <div className="space-y-3" aria-label="Acciones de folio">
      <div className="flex flex-wrap items-center gap-2">
        {puedeCrear && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={enviando}
            onClick={() => abrirPanel("agregar")}
          >
            Agregar artículo
          </Button>
        )}
        {puedeActualizar && (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={enviando}
              onClick={() => lanzarComandoDirecto("iniciar-proceso")}
            >
              {enviando &&
              pendiente?.tipo === "comando" &&
              pendiente.comando.tipo === "iniciar-proceso"
                ? TEXTOS_COMANDO_FOLIO["iniciar-proceso"].enviando
                : TEXTOS_COMANDO_FOLIO["iniciar-proceso"].etiqueta}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={enviando}
              onClick={() => lanzarComandoDirecto("listo-entrega")}
            >
              {enviando &&
              pendiente?.tipo === "comando" &&
              pendiente.comando.tipo === "listo-entrega"
                ? TEXTOS_COMANDO_FOLIO["listo-entrega"].enviando
                : TEXTOS_COMANDO_FOLIO["listo-entrega"].etiqueta}
            </Button>
          </>
        )}
        {puedeCerrar && (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={enviando}
              onClick={() => abrirPanel("cerrar")}
            >
              Cerrar garantía
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={enviando}
              onClick={() => abrirPanel("cancelar")}
            >
              Cancelar garantía
            </Button>
          </>
        )}
      </div>

      {panel === "agregar" && puedeCrear && (
        <div className="space-y-2 rounded border bg-muted/30 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={claveId} className="text-xs">
                Clave del artículo
              </Label>
              <Input
                id={claveId}
                aria-label="Clave del artículo"
                value={clave}
                maxLength={50}
                disabled={enviando}
                onChange={(e) => {
                  setClave(e.target.value);
                  if (pendiente?.tipo === "agregar-articulo") {
                    setPendiente(null);
                    setError(null);
                  }
                }}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={descripcionId} className="text-xs">
                Descripción
              </Label>
              <Input
                id={descripcionId}
                aria-label="Descripción del artículo"
                value={descripcion}
                maxLength={500}
                disabled={enviando}
                onChange={(e) => {
                  setDescripcion(e.target.value);
                  if (pendiente?.tipo === "agregar-articulo") {
                    setPendiente(null);
                    setError(null);
                  }
                }}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={enviando}
              onClick={enviarAgregarArticulo}
            >
              {enviando
                ? "Guardando..."
                : pendiente?.tipo === "agregar-articulo" && error
                  ? "Reintentar agregar artículo"
                  : "Guardar artículo"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={enviando}
              onClick={limpiarFormulario}
            >
              Descartar
            </Button>
          </div>
        </div>
      )}

      {panel === "cerrar" && puedeCerrar && (
        <div className="space-y-2 rounded border bg-muted/30 p-3">
          <div className="space-y-1">
            <Label htmlFor={justificacionId} className="text-xs">
              {requiereJustificacion
                ? "Justificación de desvío (requerida)"
                : "Justificación de desvío (opcional)"}
            </Label>
            <Textarea
              id={justificacionId}
              aria-label="Justificación de desvío"
              maxLength={500}
              value={justificacion}
              disabled={enviando}
              onChange={(e) => {
                setJustificacion(e.target.value);
                if (
                  !requiereJustificacion &&
                  pendiente?.tipo === "comando" &&
                  pendiente.comando.tipo === "cerrar"
                ) {
                  setPendiente(null);
                  setError(null);
                }
              }}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={enviando}
              onClick={enviarCerrar}
            >
              {enviando
                ? "Cerrando..."
                : pendiente?.tipo === "comando" &&
                    pendiente.comando.tipo === "cerrar" &&
                    error
                  ? "Reintentar cierre"
                  : "Confirmar cierre"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={enviando}
              onClick={limpiarFormulario}
            >
              Descartar
            </Button>
          </div>
        </div>
      )}

      {panel === "cancelar" && puedeCerrar && (
        <div className="space-y-2 rounded border bg-muted/30 p-3">
          <div className="space-y-1">
            <Label htmlFor={motivoId} className="text-xs">
              Motivo de cancelación
            </Label>
            <Textarea
              id={motivoId}
              aria-label="Motivo de cancelación"
              maxLength={500}
              value={motivo}
              disabled={enviando}
              onChange={(e) => {
                setMotivo(e.target.value);
                if (
                  pendiente?.tipo === "comando" &&
                  pendiente.comando.tipo === "cancelar"
                ) {
                  setPendiente(null);
                  setError(null);
                }
              }}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={enviando}
              onClick={enviarCancelar}
            >
              {enviando
                ? "Cancelando..."
                : pendiente?.tipo === "comando" &&
                    pendiente.comando.tipo === "cancelar" &&
                    error
                  ? "Reintentar cancelación"
                  : "Confirmar cancelación"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={enviando}
              onClick={limpiarFormulario}
            >
              Descartar
            </Button>
          </div>
        </div>
      )}

      {pendiente?.tipo === "comando" &&
        (pendiente.comando.tipo === "iniciar-proceso" ||
          pendiente.comando.tipo === "listo-entrega") &&
        error && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={enviando}
              onClick={() => void ejecutar(pendiente)}
            >
              {TEXTOS_COMANDO_FOLIO[pendiente.comando.tipo].reintentar}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={enviando}
              onClick={limpiarFormulario}
            >
              Descartar
            </Button>
          </div>
        )}

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

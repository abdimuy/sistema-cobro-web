import { useMemo, useState } from "react";
import {
  nuevaIdentidadComando,
  type IdentidadComando,
  type SolicitudComandoFolio,
} from "../domain/comandos";
import {
  puedeCerrarGarantia,
  puedeListoEntrega,
} from "../domain/permisos";
import { crearGarantiasPort } from "../presentation/composition/crearGarantiasPort";
import { mensajeErrorGarantias } from "../infrastructure/mappers/errorMapper";
import { esErrorJustificacionDesvio } from "./erroresGarantiaUi";
import { etiquetaComandoFolio } from "./etiquetasGarantias";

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
  const port = useMemo(() => crearGarantiasPort(), []);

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
  const [mensaje, setMensaje] = useState<string | null>(null);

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
    setMensaje(null);
  }

  async function ejecutar(operacion: OperacionFolioPendiente) {
    if (enviando) return;
    setPendiente(operacion);
    setEnviando(true);
    setError(null);
    setMensaje(null);

    try {
      if (operacion.tipo === "agregar-articulo") {
        await port.agregarArticulo(
          garantiaId,
          operacion.datos,
          operacion.identidad,
        );
        limpiarFormulario();
        setMensaje("Artículo agregado correctamente.");
      } else {
        await port.ejecutarComandoFolio(
          garantiaId,
          operacion.comando,
          operacion.identidad,
        );
        limpiarFormulario();
        setMensaje("Operación de folio registrada correctamente.");
      }
      onSuccess();
    } catch (e) {
      setError(mensajeErrorGarantias(e));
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

  const botonBase =
    "rounded border px-2.5 py-1 text-xs font-medium hover:bg-accent disabled:opacity-50";
  const inputClass =
    "mt-1 w-full rounded border border-input bg-background px-2.5 py-1.5 text-sm text-foreground";

  return (
    <div className="space-y-3" aria-label="Acciones de folio">
      <div className="flex flex-wrap items-center gap-2">
        {puedeCrear && (
          <button
            type="button"
            disabled={enviando}
            className={botonBase}
            onClick={() => abrirPanel("agregar")}
          >
            Agregar artículo
          </button>
        )}
        {puedeActualizar && (
          <>
            <button
              type="button"
              disabled={enviando}
              className={botonBase}
              onClick={() => lanzarComandoDirecto("iniciar-proceso")}
            >
              {enviando &&
              pendiente?.tipo === "comando" &&
              pendiente.comando.tipo === "iniciar-proceso"
                ? "Iniciando..."
                : etiquetaComandoFolio("iniciar-proceso")}
            </button>
            <button
              type="button"
              disabled={enviando}
              className={botonBase}
              onClick={() => lanzarComandoDirecto("listo-entrega")}
            >
              {enviando &&
              pendiente?.tipo === "comando" &&
              pendiente.comando.tipo === "listo-entrega"
                ? "Actualizando..."
                : etiquetaComandoFolio("listo-entrega")}
            </button>
          </>
        )}
        {puedeCerrar && (
          <>
            <button
              type="button"
              disabled={enviando}
              className={botonBase}
              onClick={() => abrirPanel("cerrar")}
            >
              {etiquetaComandoFolio("cerrar")}
            </button>
            <button
              type="button"
              disabled={enviando}
              className={botonBase}
              onClick={() => abrirPanel("cancelar")}
            >
              {etiquetaComandoFolio("cancelar")}
            </button>
          </>
        )}
      </div>

      {panel === "agregar" && puedeCrear && (
        <div className="space-y-2 rounded border bg-muted/30 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block text-xs font-medium">
              Clave del artículo
              <input
                aria-label="Clave del artículo"
                className={inputClass}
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
            </label>
            <label className="block text-xs font-medium">
              Descripción
              <input
                aria-label="Descripción del artículo"
                className={inputClass}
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
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={enviando}
              className="rounded bg-primary px-3 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
              onClick={enviarAgregarArticulo}
            >
              {enviando
                ? "Guardando..."
                : pendiente?.tipo === "agregar-articulo" && error
                  ? "Reintentar"
                  : "Guardar artículo"}
            </button>
            <button
              type="button"
              disabled={enviando}
              className="rounded border px-3 py-1 text-xs"
              onClick={limpiarFormulario}
            >
              Descartar
            </button>
          </div>
        </div>
      )}

      {panel === "cerrar" && puedeCerrar && (
        <div className="space-y-2 rounded border bg-muted/30 p-3">
          <label className="block text-xs font-medium">
            {requiereJustificacion
              ? "Justificación de desvío (requerida)"
              : "Justificación de desvío (opcional)"}
            <textarea
              aria-label="Justificación de desvío"
              className={inputClass}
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
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={enviando}
              className="rounded bg-primary px-3 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
              onClick={enviarCerrar}
            >
              {enviando
                ? "Cerrando..."
                : pendiente?.tipo === "comando" &&
                    pendiente.comando.tipo === "cerrar" &&
                    error
                  ? "Reintentar cierre"
                  : "Confirmar cierre"}
            </button>
            <button
              type="button"
              disabled={enviando}
              className="rounded border px-3 py-1 text-xs"
              onClick={limpiarFormulario}
            >
              Descartar
            </button>
          </div>
        </div>
      )}

      {panel === "cancelar" && puedeCerrar && (
        <div className="space-y-2 rounded border bg-muted/30 p-3">
          <label className="block text-xs font-medium">
            Motivo de cancelación
            <textarea
              aria-label="Motivo de cancelación"
              className={inputClass}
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
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={enviando}
              className="rounded bg-primary px-3 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
              onClick={enviarCancelar}
            >
              {enviando
                ? "Cancelando..."
                : pendiente?.tipo === "comando" &&
                    pendiente.comando.tipo === "cancelar" &&
                    error
                  ? "Reintentar cancelación"
                  : "Confirmar cancelación"}
            </button>
            <button
              type="button"
              disabled={enviando}
              className="rounded border px-3 py-1 text-xs"
              onClick={limpiarFormulario}
            >
              Descartar
            </button>
          </div>
        </div>
      )}

      {pendiente?.tipo === "comando" &&
        (pendiente.comando.tipo === "iniciar-proceso" ||
          pendiente.comando.tipo === "listo-entrega") &&
        error && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={enviando}
              className="rounded bg-primary px-2.5 py-1 text-xs text-primary-foreground disabled:opacity-50"
              onClick={() => void ejecutar(pendiente)}
            >
              Reintentar {etiquetaComandoFolio(pendiente.comando.tipo)}
            </button>
            <button
              type="button"
              disabled={enviando}
              className="rounded border px-2.5 py-1 text-xs"
              onClick={limpiarFormulario}
            >
              Descartar
            </button>
          </div>
        )}

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      {mensaje && (
        <p role="status" className="text-xs text-foreground">
          {mensaje}
        </p>
      )}
    </div>
  );
}

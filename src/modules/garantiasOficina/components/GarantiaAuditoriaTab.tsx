import { Loader2, MapPin } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ejecutarComandoFolioGarantia } from "../application/usecases/comandos";
import type { ClaveCatalogoEtiquetas } from "../domain/catalogos";
import {
  nuevaIdentidadComando,
  type IdentidadComando,
} from "../domain/comandos";
import { formatearDistanciaGarantia } from "../domain/distancia";
import { formatearFechaHoraGarantia } from "../domain/fechas";
import type {
  AuditoriaEntregaGarantia,
  EventoGarantia,
  Garantia,
} from "../domain/garantia";
import { puedeCerrarGarantia } from "../domain/permisos";
import { mensajeErrorGarantias } from "../infrastructure/mappers/errorMapper";
import { useGarantiasPort } from "../presentation/context/useGarantiasPort";
import { esErrorJustificacionDesvio } from "./erroresGarantiaUi";

interface Props {
  garantia: Garantia;
  eventos: readonly EventoGarantia[];
  auditoriaEntrega?: AuditoriaEntregaGarantia;
  permisos: readonly string[];
  etiqueta: (categoria: ClaveCatalogoEtiquetas, codigo: string) => string;
  domicilio: string | null;
  onSuccess: () => void;
}

function minusculaInicial(texto: string): string {
  const limpio = texto.trim();
  if (!limpio) return "";
  return `${limpio[0].toLocaleLowerCase("es-MX")}${limpio.slice(1)}`;
}

export function GarantiaAuditoriaTab({
  garantia,
  eventos,
  auditoriaEntrega,
  permisos,
  etiqueta,
  domicilio,
  onSuccess,
}: Props) {
  const port = useGarantiasPort();
  const puedeCerrar = puedeCerrarGarantia(permisos);
  const puedeCerrarFolio =
    puedeCerrar &&
    garantia.acciones_disponibles.some((a) => a.accion === "cerrar");

  const eventoCierre = eventos.find(
    (e) => e.tipo === "folio_cerrado" || e.tipo === "folio_cancelado",
  );
  const articulosCerrados = garantia.articulos.filter((a) =>
    Boolean(a.cerrado_en),
  );

  const [panelCerrarAbierto, setPanelCerrarAbierto] =
    useState(puedeCerrarFolio);
  const [justificacion, setJustificacion] = useState("");
  const [forzarJustificacion422, setForzarJustificacion422] = useState(false);
  const [identidadCierre, setIdentidadCierre] =
    useState<IdentidadComando | null>(null);
  const [justificacionEnviada, setJustificacionEnviada] = useState<
    string | null
  >(null);
  const [enviando, setEnviando] = useState(false);
  const enviandoRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const requiereJustificacion =
    Boolean(auditoriaEntrega?.requiere_justificacion) || forzarJustificacion422;

  function cancelarCierre() {
    if (enviando) return;
    setPanelCerrarAbierto(false);
    setJustificacion("");
    setForzarJustificacion422(false);
    setIdentidadCierre(null);
    setJustificacionEnviada(null);
    setError(null);
  }

  async function confirmarCierre() {
    if (!puedeCerrarFolio || enviandoRef.current || enviando) return;
    const texto = justificacion.trim();
    if (requiereJustificacion && !texto) {
      setError(
        "La justificación de desvío es obligatoria para cerrar la garantía.",
      );
      return;
    }

    const reutilizarClave =
      identidadCierre !== null && justificacionEnviada === texto;
    const identidadActual = reutilizarClave
      ? identidadCierre
      : nuevaIdentidadComando();

    enviandoRef.current = true;
    setIdentidadCierre(identidadActual);
    setJustificacionEnviada(texto);
    setEnviando(true);
    setError(null);

    try {
      await ejecutarComandoFolioGarantia(
        port,
        garantia.id,
        {
          tipo: "cerrar",
          ...(texto ? { justificacion_desvio: texto } : {}),
        },
        identidadActual,
      );
      setPanelCerrarAbierto(false);
      setJustificacion("");
      setForzarJustificacion422(false);
      setIdentidadCierre(null);
      setJustificacionEnviada(null);
      toast.success("Garantía cerrada correctamente.");
      onSuccess();
    } catch (e) {
      const mensaje = mensajeErrorGarantias(e);
      setError(mensaje);
      toast.error(mensaje);
      if (esErrorJustificacionDesvio(e)) {
        setForzarJustificacion422(true);
        setPanelCerrarAbierto(true);
      }
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  const justificacionId = `auditoria-cerrar-justificacion-${garantia.id}`;
  const resultadoEtiqueta = auditoriaEntrega
    ? auditoriaEntrega.resultado_etiqueta.trim() ||
      etiqueta("auditoria_gps", auditoriaEntrega.resultado)
    : null;
  const sinUbicacion = auditoriaEntrega?.resultado === "sin_ubicacion";
  const conDesvio = auditoriaEntrega?.resultado === "con_desvio";

  return (
    <div className="space-y-6">
      {/* Auditoría de entrega (sin firma) */}
      <Card className="space-y-3 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 font-semibold">
            <MapPin className="h-4 w-4 text-muted-foreground" />
            Auditoría GPS de entregas
          </h3>
          <span className="text-xs text-muted-foreground">
            Auditoría por hora y ubicación (sin firma)
          </span>
        </div>

        {(domicilio ||
          (garantia.gps_lat !== undefined &&
            garantia.gps_lon !== undefined)) && (
          <dl className="grid gap-2 border-t pt-3 text-xs sm:grid-cols-2">
            {domicilio && (
              <div>
                <dt className="text-muted-foreground">Domicilio de referencia</dt>
                <dd>{domicilio}</dd>
              </div>
            )}
            {garantia.gps_lat !== undefined &&
              garantia.gps_lon !== undefined && (
                <div>
                  <dt className="text-muted-foreground">
                    GPS de referencia (ubicación aproximada)
                  </dt>
                  <dd className="font-mono">
                    {garantia.gps_lat}, {garantia.gps_lon}
                  </dd>
                </div>
              )}
          </dl>
        )}

        {!auditoriaEntrega ? (
          <p className="border-t pt-3 text-xs text-muted-foreground">
            Aún no hay auditoría de entrega disponible.
          </p>
        ) : (
          <div className="space-y-1.5 border-t pt-3 text-xs">
            <div className="space-y-1 rounded border border-border/60 bg-muted/20 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">Entrega registrada</span>
                {auditoriaEntrega.entregado_en && (
                  <span className="font-mono text-muted-foreground">
                    Hora: {formatearFechaHoraGarantia(auditoriaEntrega.entregado_en)}
                  </span>
                )}
              </div>

              {sinUbicacion ? (
                <p className="font-medium text-amber-700 dark:text-amber-300">
                  {resultadoEtiqueta}
                </p>
              ) : (
                <p>
                  Auditoría GPS:{" "}
                  <span
                    className={
                      conDesvio
                        ? "font-semibold text-destructive"
                        : "font-medium"
                    }
                  >
                    {resultadoEtiqueta}
                  </span>{" "}
                  (ubicación aproximada)
                </p>
              )}

              {auditoriaEntrega.distancia_m !== undefined && (
                <p>
                  Distancia de entrega:{" "}
                  {formatearDistanciaGarantia(auditoriaEntrega.distancia_m)}{" "}
                  (ubicación aproximada)
                </p>
              )}

              {auditoriaEntrega.requiere_justificacion && (
                <p className="text-amber-700 dark:text-amber-300">
                  Requiere justificación de desvío para cerrar la garantía.
                </p>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Cierre del folio */}
      <Card className="space-y-3 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Cierre y auditoría</h3>
          {puedeCerrarFolio && !panelCerrarAbierto && (
            <Button
              type="button"
              size="sm"
              onClick={() => setPanelCerrarAbierto(true)}
            >
              Cerrar garantía
            </Button>
          )}
        </div>

        <dl className="grid gap-2 border-t pt-3 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Estado de la garantía</dt>
            <dd>{etiqueta("estado", garantia.estado)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Abierto por</dt>
            <dd>{garantia.abierto_por}</dd>
          </div>
          {garantia.cerrado_en && (
            <div>
              <dt className="text-muted-foreground">Cerrado en</dt>
              <dd>{formatearFechaHoraGarantia(garantia.cerrado_en)}</dd>
            </div>
          )}
        </dl>

        {articulosCerrados.length > 0 && (
          <div className="space-y-0.5 border-t pt-2 text-xs">
            <p className="font-medium">Artículos cerrados</p>
            {articulosCerrados.map((art) => (
              <p
                key={`cierre-art-${art.id}`}
                className="text-muted-foreground"
              >
                {art.clave}: {formatearFechaHoraGarantia(art.cerrado_en ?? "")}
              </p>
            ))}
          </div>
        )}

        {eventoCierre && (
          <div className="space-y-0.5 border-t pt-2 text-xs">
            <p className="font-medium">
              Registro de{" "}
              {minusculaInicial(etiqueta("tipo_evento", eventoCierre.tipo))}
            </p>
            <p>{eventoCierre.description}</p>
            <p className="text-muted-foreground">
              Usuario: {eventoCierre.usuario} ·{" "}
              {formatearFechaHoraGarantia(eventoCierre.created_at)}
            </p>
            {eventoCierre.rol_decisor && (
              <p className="text-muted-foreground">
                Rol decisor:{" "}
                {etiqueta("rol_decisor", eventoCierre.rol_decisor)}
              </p>
            )}
          </div>
        )}

        {panelCerrarAbierto && puedeCerrarFolio && (
          <div className="space-y-2.5 rounded border bg-muted/30 p-3">
            <div className="space-y-1">
              <Label htmlFor={justificacionId} className="text-xs">
                {requiereJustificacion
                  ? "Justificación de desvío (requerida)"
                  : "Justificación de desvío (opcional)"}
              </Label>
              <Textarea
                id={justificacionId}
                aria-label="Justificación de desvío"
                placeholder={
                  requiereJustificacion
                    ? "Explica por qué la entrega tuvo desvío GPS..."
                    : "Opcional si no hubo desvío..."
                }
                maxLength={500}
                rows={3}
                value={justificacion}
                disabled={enviando}
                onChange={(e) => {
                  setJustificacion(e.target.value);
                  if (identidadCierre) {
                    setIdentidadCierre(null);
                    setJustificacionEnviada(null);
                    setError(null);
                  }
                }}
              />
            </div>

            {error && (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={enviando}
                onClick={() => void confirmarCierre()}
              >
                {enviando && (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                )}
                {enviando
                  ? "Cerrando..."
                  : error && identidadCierre
                    ? "Reintentar cierre"
                    : "Confirmar cierre"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={enviando}
                onClick={cancelarCierre}
              >
                Cancelar
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

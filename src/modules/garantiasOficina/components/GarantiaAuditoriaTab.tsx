import { Loader2, MapPin } from "lucide-react";
import { useState } from "react";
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
import { formatearFechaHoraGarantia } from "../domain/fechas";
import type { EventoGarantia, Garantia } from "../domain/garantia";
import { puedeCerrarGarantia } from "../domain/permisos";
import { mensajeErrorGarantias } from "../infrastructure/mappers/errorMapper";
import { useGarantiasPort } from "../presentation/context/useGarantiasPort";
import { esErrorJustificacionDesvio } from "./erroresGarantiaUi";

interface Props {
  garantia: Garantia;
  eventos: readonly EventoGarantia[];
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
  permisos,
  etiqueta,
  domicilio,
  onSuccess,
}: Props) {
  const port = useGarantiasPort();
  const puedeCerrar = puedeCerrarGarantia(permisos);
  const esTerminal =
    garantia.estado === "cerrado" || garantia.estado === "cancelado";

  const eventoCierre = eventos.find(
    (e) => e.tipo === "folio_cerrado" || e.tipo === "folio_cancelado",
  );
  const eventosEntrega = eventos.filter(
    (e) =>
      e.tipo === "folio_entregado" ||
      e.distancia_entrega_m !== undefined ||
      Boolean(e.auditoria_gps) ||
      (e.gps_lat !== undefined && e.gps_lon !== undefined),
  );
  const articulosCerrados = garantia.articulos.filter((a) =>
    Boolean(a.cerrado_en),
  );

  const huboDesvio = eventosEntrega.some(
    (e) => e.auditoria_gps === "con_desvio",
  );

  const [panelCerrarAbierto, setPanelCerrarAbierto] = useState(
    garantia.estado === "entregado" && puedeCerrar,
  );
  const [justificacion, setJustificacion] = useState("");
  const [forzarJustificacion422, setForzarJustificacion422] = useState(false);
  const [identidadCierre, setIdentidadCierre] =
    useState<IdentidadComando | null>(null);
  const [justificacionEnviada, setJustificacionEnviada] = useState<
    string | null
  >(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requiereJustificacion = huboDesvio || forzarJustificacion422;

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
    if (!puedeCerrar || esTerminal || enviando) return;
    const texto = justificacion.trim();
    if (requiereJustificacion && !texto) {
      setError(
        "La justificación de desvío es obligatoria para cerrar la garantía.",
      );
      return;
    }

    const reutilizarClave =
      identidadCierre !== null &&
      (requiereJustificacion || justificacionEnviada === texto);
    const identidadActual = reutilizarClave
      ? identidadCierre
      : nuevaIdentidadComando();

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
      setEnviando(false);
    }
  }

  const justificacionId = `auditoria-cerrar-justificacion-${garantia.id}`;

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

        {eventosEntrega.length === 0 ? (
          <p className="border-t pt-3 text-xs text-muted-foreground">
            Aún no hay registros de entrega con auditoría GPS.
          </p>
        ) : (
          <div className="space-y-3 border-t pt-3 text-xs">
            {eventosEntrega.map((ev) => {
              const tieneCoordenadas =
                ev.gps_lat !== undefined && ev.gps_lon !== undefined;
              const sinUbicacion =
                ev.tipo === "folio_entregado" &&
                !ev.auditoria_gps &&
                !tieneCoordenadas;

              return (
                <div
                  key={`auditoria-entrega-${ev.id}`}
                  className="space-y-1 rounded border border-border/60 bg-muted/20 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">
                      {etiqueta("tipo_evento", ev.tipo)}
                    </span>
                    <span className="font-mono text-muted-foreground">
                      Hora: {formatearFechaHoraGarantia(ev.created_at)}
                    </span>
                  </div>
                  {ev.distancia_entrega_m !== undefined && (
                    <p>
                      Distancia de entrega: {ev.distancia_entrega_m} m
                      (ubicación aproximada)
                    </p>
                  )}
                  {ev.auditoria_gps ? (
                    <p>
                      Auditoría GPS:{" "}
                      <span className="font-medium">
                        {etiqueta("auditoria_gps", ev.auditoria_gps)}
                      </span>{" "}
                      (ubicación aproximada)
                    </p>
                  ) : sinUbicacion ? (
                    <p className="font-medium text-amber-700 dark:text-amber-300">
                      Sin ubicación
                    </p>
                  ) : null}
                  {tieneCoordenadas && (
                    <p className="font-mono text-muted-foreground">
                      Coordenadas GPS (ubicación aproximada): {ev.gps_lat},{" "}
                      {ev.gps_lon}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Cierre del folio */}
      <Card className="space-y-3 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Cierre y auditoría</h3>
          {puedeCerrar && !esTerminal && !panelCerrarAbierto && (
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
            <dt className="text-muted-foreground">Estado del folio</dt>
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

        {panelCerrarAbierto && puedeCerrar && !esTerminal && (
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
                  if (!requiereJustificacion && identidadCierre) {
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

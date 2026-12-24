import { Copy, Loader2, Plus, RefreshCw, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { UnderlineTab } from "@/modules/ventasLocales";
import {
  agregarArticuloGarantia,
  ejecutarComandoFolioGarantia,
} from "../application/usecases/comandos";
import {
  nuevaIdentidadComando,
  type IdentidadComando,
} from "../domain/comandos";
import { formatearDistanciaGarantia } from "../domain/distancia";
import { diasAbiertoGarantia } from "../domain/fase";
import {
  formatearFechaDiaGarantia,
  formatearFechaHoraGarantia,
} from "../domain/fechas";
import type {
  ArticuloGarantia,
  EventoGarantia,
  Garantia,
  ImagenGarantia,
} from "../domain/garantia";
import {
  puedeCerrarGarantia,
  puedeListoEntrega,
  puedeVincularVenta,
} from "../domain/permisos";
import { mensajeErrorGarantias } from "../infrastructure/mappers/errorMapper";
import { useCatalogosGarantiasContext } from "../presentation/context/useCatalogosGarantiasContext";
import { useGarantiasPort } from "../presentation/context/useGarantiasPort";
import { useDetalleGarantia } from "../presentation/hooks/useGarantias";
import { AccionesArticuloRow } from "./AccionesArticuloRow";
import { CancelarGarantiaDialog } from "./CancelarGarantiaDialog";
import { GarantiaAuditoriaTab } from "./GarantiaAuditoriaTab";
import { GarantiaWorkflowTimeline } from "./GarantiaWorkflowTimeline";
import { RutaArticuloTimeline } from "./RutaArticuloTimeline";
import { VentaPorVincularBadge } from "./VentaPorVincularBadge";
import { VincularVentaDialog } from "./VincularVentaDialog";
import { VisorImagenGarantia } from "./VisorImagenGarantia";
import { etiquetaOrigenGarantia } from "../domain/etiquetaOrigen";

interface Props {
  garantiaId: string | null;
  revision: number;
  permisos: readonly string[];
  onClose: () => void;
  onSuccess: () => void;
}

function tieneAccionFolio(
  garantia: Garantia | null,
  accion: string,
): boolean {
  return (
    garantia?.acciones_disponibles.some((a) => a.accion === accion) ?? false
  );
}

function esImagenFirma(imagen: ImagenGarantia): boolean {
  const tipo =
    typeof imagen.tipo === "string" ? imagen.tipo.trim().toLowerCase() : "";
  return tipo === "firma" || tipo === "firma_conformidad";
}

function formatearDomicilio(garantia: Garantia): string | null {
  const calleNumero = [garantia.calle, garantia.numero_exterior]
    .filter(Boolean)
    .join(" ");
  const partes = [
    calleNumero,
    garantia.colonia,
    garantia.localidad,
    garantia.ciudad,
    garantia.codigo_postal ? `CP ${garantia.codigo_postal}` : undefined,
  ].filter(Boolean);
  return partes.length > 0 ? partes.join(", ") : null;
}

function referenciaArticulo(
  articuloRef: string | undefined,
  articulos: readonly ArticuloGarantia[],
): string | null {
  if (!articuloRef) return null;
  const encontrado = articulos.find(
    (a) => a.id === articuloRef || a.clave === articuloRef,
  );
  return encontrado
    ? `${encontrado.clave} (${encontrado.description})`
    : articuloRef;
}

function infoSustitucionArticulo(
  articulo: ArticuloGarantia,
  articulos: readonly ArticuloGarantia[],
  eventos: readonly EventoGarantia[],
) {
  const reemplazaARef = referenciaArticulo(articulo.reemplaza_a, articulos);
  const reemplazadoPorRefs = articulos
    .filter(
      (otro) =>
        otro.id !== articulo.id &&
        (otro.reemplaza_a === articulo.id ||
          otro.reemplaza_a === articulo.clave),
    )
    .map((otro) => `${otro.clave} (${otro.description})`);
  const eventosCambio = eventos.filter(
    (evento) =>
      evento.tipo === "cambio_autorizado" &&
      (evento.articulo_ref === articulo.id ||
        evento.articulo_ref === articulo.clave),
  );

  const tieneSustitucion =
    articulo.rol !== "original" ||
    articulo.desenlace === "reemplazado" ||
    Boolean(reemplazaARef) ||
    reemplazadoPorRefs.length > 0 ||
    eventosCambio.length > 0;

  return {
    tieneSustitucion,
    reemplazaARef,
    reemplazadoPorRefs,
    eventosCambio,
  };
}

function colorPuntoEstado(estado: string): string {
  switch (estado) {
    case "cancelado":
      return "bg-destructive";
    case "entregado":
    case "cerrado":
      return "bg-emerald-500";
    case "listo_entrega":
      return "bg-sky-500";
    case "en_proceso":
      return "bg-amber-500";
    default:
      return "bg-muted-foreground/60";
  }
}

export function GarantiaDetalleModal({
  garantiaId,
  revision,
  permisos,
  onClose,
  onSuccess,
}: Props) {
  const port = useGarantiasPort();
  const { catalogos, etiqueta } = useCatalogosGarantiasContext();
  const [reintentoDetalle, setReintentoDetalle] = useState(0);
  const { detalle, error } = useDetalleGarantia(
    garantiaId,
    revision + reintentoDetalle,
  );

  const [pestanaActiva, setPestanaActiva] = useState("articulos");
  const [cancelarAbierto, setCancelarAbierto] = useState(false);
  const [vincularAbierto, setVincularAbierto] = useState(false);

  // Estado del formulario inline "Agregar artículo"
  const [mostrarAgregar, setMostrarAgregar] = useState(false);
  const [claveArticulo, setClaveArticulo] = useState("");
  const [descripcionArticulo, setDescripcionArticulo] = useState("");
  const [datosEnviadosAgregar, setDatosEnviadosAgregar] = useState<{
    clave: string;
    description: string;
  } | null>(null);
  const [identidadAgregar, setIdentidadAgregar] =
    useState<IdentidadComando | null>(null);
  const [enviandoAgregar, setEnviandoAgregar] = useState(false);
  const enviandoAgregarRef = useRef(false);
  const [errorAgregar, setErrorAgregar] = useState<string | null>(null);

  // Estado para botones directos del footer (iniciar-proceso / listo-entrega)
  const [comandoFooterPendiente, setComandoFooterPendiente] = useState<{
    tipo: "iniciar-proceso" | "listo-entrega";
    identidad: IdentidadComando;
  } | null>(null);
  const [enviandoFooter, setEnviandoFooter] = useState(false);
  const enviandoFooterRef = useRef(false);
  const [errorFooter, setErrorFooter] = useState<string | null>(null);
  const [confirmandoListoEntrega, setConfirmandoListoEntrega] = useState(false);

  useEffect(() => {
    setComandoFooterPendiente(null);
    setErrorFooter(null);
    setConfirmandoListoEntrega(false);
    setVincularAbierto(false);
  }, [garantiaId]);

  const puedeCrear = permisos.includes("garantias:crear");
  const puedeActualizar = puedeListoEntrega(permisos);
  const puedeCerrar = puedeCerrarGarantia(permisos);

  const imagenesPlanas = useMemo(() => {
    if (!detalle) return [];
    return detalle.eventos.flatMap((ev) =>
      ev.imagenes.map((imagen) => ({ evento: ev, imagen })),
    );
  }, [detalle]);

  if (!garantiaId) return null;

  function limpiarAgregar() {
    if (enviandoAgregar) return;
    setMostrarAgregar(false);
    setClaveArticulo("");
    setDescripcionArticulo("");
    setDatosEnviadosAgregar(null);
    setIdentidadAgregar(null);
    setErrorAgregar(null);
  }

  async function enviarAgregarArticulo() {
    if (!detalle || !puedeCrear || enviandoAgregarRef.current || enviandoAgregar)
      return;
    const claveLimpia = claveArticulo.trim();
    const descripcionLimpia = descripcionArticulo.trim();
    if (
      !claveLimpia ||
      claveLimpia.length > 50 ||
      !descripcionLimpia ||
      descripcionLimpia.length > 500
    ) {
      setErrorAgregar("Revisa la clave y la descripción del artículo.");
      return;
    }

    const identidad =
      identidadAgregar &&
      datosEnviadosAgregar?.clave === claveLimpia &&
      datosEnviadosAgregar?.description === descripcionLimpia
        ? identidadAgregar
        : nuevaIdentidadComando();

    enviandoAgregarRef.current = true;
    setDatosEnviadosAgregar({
      clave: claveLimpia,
      description: descripcionLimpia,
    });
    setIdentidadAgregar(identidad);
    setEnviandoAgregar(true);
    setErrorAgregar(null);

    try {
      await agregarArticuloGarantia(
        port,
        detalle.garantia.id,
        { clave: claveLimpia, description: descripcionLimpia },
        identidad,
      );
      limpiarAgregar();
      toast.success("Artículo agregado correctamente.");
      onSuccess();
    } catch (e) {
      const mensaje = mensajeErrorGarantias(e);
      setErrorAgregar(mensaje);
      toast.error(mensaje);
    } finally {
      enviandoAgregarRef.current = false;
      setEnviandoAgregar(false);
    }
  }

  async function ejecutarComandoFooter(
    tipo: "iniciar-proceso" | "listo-entrega",
  ) {
    if (
      !detalle ||
      !puedeActualizar ||
      enviandoFooterRef.current ||
      enviandoFooter
    )
      return;
    const identidad =
      comandoFooterPendiente?.tipo === tipo
        ? comandoFooterPendiente.identidad
        : nuevaIdentidadComando();

    enviandoFooterRef.current = true;
    setComandoFooterPendiente({ tipo, identidad });
    setEnviandoFooter(true);
    setErrorFooter(null);

    try {
      await ejecutarComandoFolioGarantia(
        port,
        detalle.garantia.id,
        { tipo },
        identidad,
      );
      setComandoFooterPendiente(null);
      setErrorFooter(null);
      toast.success("Operación de la garantía registrada correctamente.");
      onSuccess();
    } catch (e) {
      const mensaje = mensajeErrorGarantias(e);
      setErrorFooter(mensaje);
      toast.error(mensaje);
    } finally {
      enviandoFooterRef.current = false;
      setEnviandoFooter(false);
    }
  }

  function copiarFolio(folio: string) {
    void navigator.clipboard?.writeText(folio);
    toast.success("Número de garantía copiado");
  }

  const garantia = detalle?.garantia ?? null;
  const domicilio = garantia ? formatearDomicilio(garantia) : null;
  const diasAbierto = garantia ? diasAbiertoGarantia(garantia) : 0;

  const puedeAgregarArticulo =
    puedeCrear && tieneAccionFolio(garantia, "agregar_articulo");
  const puedeIniciarProceso =
    puedeActualizar && tieneAccionFolio(garantia, "iniciar_proceso");
  const puedeMarcarListoEntrega =
    puedeActualizar && tieneAccionFolio(garantia, "marcar_listo_entrega");
  const puedeCerrarFolio =
    puedeCerrar && tieneAccionFolio(garantia, "cerrar");
  const puedeVincular =
    puedeVincularVenta(permisos) && tieneAccionFolio(garantia, "vincular_venta");
  const esCancelable = puedeCerrar && tieneAccionFolio(garantia, "cancelar");

  const esTerminal =
    garantia?.estado === "cerrado" || garantia?.estado === "cancelado";

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onClose()}>
      <DialogContent
        className={cn(
          "[&_button.absolute.right-4.top-4]:hidden",
          "block h-[92vh] w-[96vw] max-w-[1180px] gap-0 overflow-hidden p-0",
          "border-border/80 bg-background shadow-2xl",
          "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-2 data-[state=open]:duration-300",
        )}
        onInteractOutside={(event) => {
          const target = event.detail.originalEvent.target as Element | null;
          if (target?.closest?.("[data-lightbox]")) {
            event.preventDefault();
          }
        }}
      >
        <DialogTitle className="sr-only">
          Detalle de garantía {garantia?.folio ?? ""}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Detalle, ruta de artículos, historial, imágenes y auditoría de la
          garantía.
        </DialogDescription>

        {!detalle || !garantia || detalle.garantia.id !== garantiaId ? (
          error ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
              <p className="text-lg font-medium">
                No se pudo cargar el detalle de la garantía
              </p>
              <p className="max-w-sm text-sm text-muted-foreground">{error}</p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setReintentoDetalle((n) => n + 1)}
                  className="gap-1.5"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Reintentar
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                >
                  Cerrar
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-6 p-8" role="status" aria-label="Cargando detalle">
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-12 w-80" />
              <Skeleton className="h-28 w-full rounded-lg" />
              <Skeleton className="h-64 w-full rounded-lg" />
            </div>
          )
        ) : (
          <div className="flex h-full flex-col">
            {/* Encabezado fijo */}
            <header className="sticky top-0 z-10 flex h-[60px] shrink-0 items-center justify-between border-b border-border/60 bg-background px-6">
              <div className="flex items-center gap-3 text-xs">
                <span className="text-muted-foreground">Garantías</span>
                <span className="text-muted-foreground/40">/</span>
                <button
                  type="button"
                  onClick={() => copiarFolio(garantia.folio)}
                  className="group inline-flex items-center gap-1.5 font-mono tracking-wider text-foreground"
                  title="Copiar número de garantía"
                >
                  {garantia.folio}
                  <Copy className="h-3 w-3 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                </button>
                <span className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/40 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-foreground">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      colorPuntoEstado(garantia.estado),
                    )}
                  />
                  {etiqueta("estado", garantia.estado)}
                </span>
                {garantia.venta_por_vincular && <VentaPorVincularBadge />}
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Cerrar detalle"
                onClick={onClose}
                className="h-7 w-7 text-muted-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </header>

            {/* Cuerpo con scroll */}
            <div className="flex-1 overflow-y-auto">
              {/* Hero */}
              <section className="px-8 pb-6 pt-7">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Badge
                        variant="outline"
                        className="text-[10px] font-medium uppercase tracking-wider"
                      >
                        {etiquetaOrigenGarantia(
                          garantia.origen,
                          etiqueta("origen", garantia.origen),
                        )}
                      </Badge>
                      <span>·</span>
                      <span>
                        {diasAbierto} {diasAbierto === 1 ? "día" : "días"}{" "}
                        abierto
                      </span>
                    </div>
                    {garantia.venta_folio_capturado && (
                      <p className="text-xs text-muted-foreground">
                        Venta capturada: {garantia.venta_folio_capturado}
                      </p>
                    )}
                    <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                      {garantia.cliente_nombre?.trim() ||
                        (garantia.cliente_id !== undefined
                          ? `Cliente #${garantia.cliente_id}`
                          : etiquetaOrigenGarantia(
                              garantia.origen,
                              etiqueta("origen", garantia.origen),
                            ))}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {garantia.description}
                    </p>
                  </div>

                  <div className="text-left text-xs sm:text-right">
                    <p className="uppercase tracking-wider text-muted-foreground">
                      Artículo principal
                    </p>
                    <p className="mt-0.5 font-medium text-foreground">
                      {garantia.articulos[0]?.description ??
                        "Sin artículos registrados"}
                    </p>
                  </div>
                </div>

                <dl className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/60 pt-4 text-xs text-muted-foreground">
                  <div className="flex items-baseline gap-1.5">
                    <dt className="text-[10px] uppercase tracking-wider">
                      Abierto
                    </dt>
                    <dd className="text-foreground">
                      {formatearFechaHoraGarantia(garantia.created_at)}
                    </dd>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <dt className="text-[10px] uppercase tracking-wider">
                      Quién
                    </dt>
                    <dd className="text-foreground">{garantia.abierto_por}</dd>
                  </div>
                  {garantia.vigencia_hasta && (
                    <div className="flex items-baseline gap-1.5">
                      <dt className="text-[10px] uppercase tracking-wider">
                        Vigencia
                      </dt>
                      <dd className="text-foreground">
                        {formatearFechaDiaGarantia(garantia.vigencia_hasta)}
                      </dd>
                    </div>
                  )}
                  {garantia.estado_cuenta && (
                    <div className="flex items-baseline gap-1.5">
                      <dt className="text-[10px] uppercase tracking-wider">
                        Cuenta
                      </dt>
                      <dd className="text-foreground">
                        {etiqueta("estado_cuenta", garantia.estado_cuenta)}
                      </dd>
                    </div>
                  )}
                  {domicilio && (
                    <div className="flex items-baseline gap-1.5">
                      <dt className="text-[10px] uppercase tracking-wider">
                        Domicilio
                      </dt>
                      <dd className="text-foreground">{domicilio}</dd>
                    </div>
                  )}
                </dl>
              </section>

              {/* Línea de 5 pasos del folio */}
              <GarantiaWorkflowTimeline
                garantia={garantia}
                catalogos={catalogos}
              />

              {/* Pestañas */}
              <Tabs
                value={pestanaActiva}
                onValueChange={setPestanaActiva}
                className="px-8 pb-24 pt-5"
              >
                <TabsList className="h-9 w-full justify-start gap-1 rounded-none border-b border-border/60 bg-transparent p-0">
                  <UnderlineTab
                    value="articulos"
                    label="Artículos"
                    count={garantia.articulos.length}
                  />
                  <UnderlineTab
                    value="historial"
                    label="Historial"
                    count={detalle.eventos.length}
                  />
                  <UnderlineTab
                    value="imagenes"
                    label="Imágenes"
                    count={imagenesPlanas.length}
                  />
                  <UnderlineTab value="auditoria" label="Auditoría" />
                </TabsList>

                <TabsContent value="articulos" className="mt-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">
                      Artículos de la garantía
                    </h3>
                    {puedeAgregarArticulo && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={enviandoAgregar}
                        onClick={() => setMostrarAgregar((v) => !v)}
                        className="gap-1.5 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Agregar artículo
                      </Button>
                    )}
                  </div>

                  {mostrarAgregar && puedeAgregarArticulo && (
                    <Card className="space-y-3 bg-muted/20 p-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label
                            htmlFor={`modal-agregar-clave-${garantia.id}`}
                            className="text-xs"
                          >
                            Clave del artículo
                          </Label>
                          <Input
                            id={`modal-agregar-clave-${garantia.id}`}
                            aria-label="Clave del artículo"
                            value={claveArticulo}
                            maxLength={50}
                            disabled={enviandoAgregar}
                            onChange={(e) => {
                              setClaveArticulo(e.target.value);
                              if (identidadAgregar) {
                                setIdentidadAgregar(null);
                                setDatosEnviadosAgregar(null);
                                setErrorAgregar(null);
                              }
                            }}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label
                            htmlFor={`modal-agregar-desc-${garantia.id}`}
                            className="text-xs"
                          >
                            Descripción
                          </Label>
                          <Input
                            id={`modal-agregar-desc-${garantia.id}`}
                            aria-label="Descripción del artículo"
                            value={descripcionArticulo}
                            maxLength={500}
                            disabled={enviandoAgregar}
                            onChange={(e) => {
                              setDescripcionArticulo(e.target.value);
                              if (identidadAgregar) {
                                setIdentidadAgregar(null);
                                setDatosEnviadosAgregar(null);
                                setErrorAgregar(null);
                              }
                            }}
                          />
                        </div>
                      </div>
                      {errorAgregar && (
                        <p role="alert" className="text-xs text-destructive">
                          {errorAgregar}
                        </p>
                      )}
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={enviandoAgregar}
                          onClick={() => void enviarAgregarArticulo()}
                        >
                          {enviandoAgregar
                            ? "Guardando..."
                            : errorAgregar && identidadAgregar
                              ? "Reintentar agregar artículo"
                              : "Guardar artículo"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={enviandoAgregar}
                          onClick={limpiarAgregar}
                        >
                          Descartar
                        </Button>
                      </div>
                    </Card>
                  )}

                  {garantia.articulos.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Esta garantía no tiene artículos registrados.
                    </p>
                  ) : (
                    garantia.articulos.map((art) => {
                      const sustitucion = infoSustitucionArticulo(
                        art,
                        garantia.articulos,
                        detalle.eventos,
                      );

                      return (
                        <Card key={art.id} className="p-4 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <strong className="font-mono text-xs">
                                {art.clave}
                              </strong>
                              <p className="mt-0.5 font-medium">
                                {art.description}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-1.5 text-xs">
                              <Badge variant="secondary">
                                {etiqueta("rol_articulo", art.rol)}
                              </Badge>
                              <Badge variant="secondary">
                                {etiqueta("etapa", art.etapa)}
                              </Badge>
                            </div>
                          </div>

                          <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
                            <div>
                              <dt className="text-muted-foreground">
                                Ubicación
                              </dt>
                              <dd>{etiqueta("ubicacion", art.ubicacion)}</dd>
                            </div>
                            {art.ruta && (
                              <div>
                                <dt className="text-muted-foreground">Ruta</dt>
                                <dd>{etiqueta("ruta", art.ruta)}</dd>
                              </div>
                            )}
                            {art.dictamen && (
                              <div>
                                <dt className="text-muted-foreground">
                                  Dictamen
                                </dt>
                                <dd>{etiqueta("dictamen", art.dictamen)}</dd>
                              </div>
                            )}
                            {art.desenlace && (
                              <div>
                                <dt className="text-muted-foreground">
                                  Desenlace
                                </dt>
                                <dd>{etiqueta("desenlace", art.desenlace)}</dd>
                              </div>
                            )}
                            {art.cerrado_en && (
                              <div>
                                <dt className="text-muted-foreground">
                                  Cerrado en
                                </dt>
                                <dd>
                                  {formatearFechaHoraGarantia(art.cerrado_en)}
                                </dd>
                              </div>
                            )}
                          </dl>

                          <RutaArticuloTimeline articulo={art} />

                          {sustitucion.tieneSustitucion && (
                            <div className="mt-2.5 rounded border bg-muted/30 p-2.5 text-xs">
                              <p className="font-medium">
                                Sustitución de artículo
                              </p>
                              <p>Rol: {etiqueta("rol_articulo", art.rol)}</p>
                              {sustitucion.reemplazaARef && (
                                <p>Reemplaza a: {sustitucion.reemplazaARef}</p>
                              )}
                              {sustitucion.reemplazadoPorRefs.map((ref) => (
                                <p key={`reemplazado-por-${ref}`}>
                                  Sustituido por: {ref}
                                </p>
                              ))}
                              {sustitucion.eventosCambio.map((ev) => (
                                <p key={ev.id}>
                                  Cambio físico (
                                  {formatearFechaHoraGarantia(ev.created_at)}):{" "}
                                  {ev.description}
                                  {ev.rol_decisor
                                    ? ` · ${etiqueta("rol_decisor", ev.rol_decisor)}`
                                    : ""}
                                </p>
                              ))}
                            </div>
                          )}

                          <AccionesArticuloRow
                            key={`articulo-${art.id}`}
                            garantiaId={garantia.id}
                            articulo={art}
                            permisos={permisos}
                            onSuccess={onSuccess}
                            onAgregarArticulo={
                              puedeAgregarArticulo
                                ? () => setMostrarAgregar(true)
                                : undefined
                            }
                          />
                        </Card>
                      );
                    })
                  )}
                </TabsContent>

                <TabsContent value="historial" className="mt-5 space-y-3">
                  {detalle.eventos.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Esta garantía aún no tiene eventos registrados.
                    </p>
                  ) : (
                    detalle.eventos.map((evento) => {
                      const artRef = referenciaArticulo(
                        evento.articulo_ref,
                        garantia.articulos,
                      );
                      const tieneGps =
                        evento.gps_lat !== undefined &&
                        evento.gps_lon !== undefined;

                      return (
                        <Card key={evento.id} className="space-y-2 p-3 text-sm">
                          <div className="flex flex-wrap justify-between gap-3">
                            <strong>
                              {etiqueta("tipo_evento", evento.tipo)}
                            </strong>
                            <time className="text-xs text-muted-foreground">
                              {formatearFechaHoraGarantia(evento.created_at)}
                            </time>
                          </div>

                          <p>{evento.description}</p>

                          <div className="space-y-0.5 text-xs text-muted-foreground">
                            {evento.motivo && (
                              <p className="text-foreground">
                                Motivo:{" "}
                                {etiqueta("motivo_no_entrega", evento.motivo)}
                              </p>
                            )}
                            <p>Usuario: {evento.usuario}</p>
                            {evento.rol_decisor && (
                              <p>
                                Rol decisor:{" "}
                                {etiqueta("rol_decisor", evento.rol_decisor)}
                              </p>
                            )}
                            {(evento.etapa_desde || evento.etapa_hasta) && (
                              <p>
                                Etapa:{" "}
                                {evento.etapa_desde
                                  ? etiqueta("etapa", evento.etapa_desde)
                                  : "—"}{" "}
                                →{" "}
                                {evento.etapa_hasta
                                  ? etiqueta("etapa", evento.etapa_hasta)
                                  : "—"}
                              </p>
                            )}
                            {artRef && <p>Artículo: {artRef}</p>}
                            <p>
                              Registrado en dispositivo:{" "}
                              {formatearFechaHoraGarantia(
                                evento.device_created_at,
                              )}
                            </p>
                            {evento.distancia_entrega_m !== undefined && (
                              <p className="text-foreground">
                                Distancia de entrega:{" "}
                                {formatearDistanciaGarantia(
                                  evento.distancia_entrega_m,
                                )}
                              </p>
                            )}
                            {evento.auditoria_gps && (
                              <p className="text-foreground">
                                Auditoría GPS:{" "}
                                {etiqueta(
                                  "auditoria_gps",
                                  evento.auditoria_gps,
                                )}{" "}
                                (ubicación aproximada)
                              </p>
                            )}
                            {tieneGps && (
                              <p>
                                GPS (ubicación aproximada): {evento.gps_lat},{" "}
                                {evento.gps_lon}
                              </p>
                            )}
                          </div>

                          {evento.imagenes.length > 0 && (
                            <div className="space-y-2 border-t pt-2">
                              <p className="text-xs font-medium">
                                Imágenes del evento ({evento.imagenes.length})
                              </p>
                              {evento.imagenes.map((imagen) => (
                                <div
                                  key={`${evento.id}-${imagen.id}`}
                                  className="space-y-1"
                                >
                                  {(imagen.descripcion ||
                                    imagen.subida_por) && (
                                    <p className="text-xs text-muted-foreground">
                                      {imagen.descripcion}
                                      {imagen.descripcion && imagen.subida_por
                                        ? " · "
                                        : ""}
                                      {imagen.subida_por
                                        ? `Subida por: ${imagen.subida_por}`
                                        : ""}
                                    </p>
                                  )}
                                  <VisorImagenGarantia
                                    garantiaId={garantia.id}
                                    eventoId={evento.id}
                                    imagenId={imagen.id}
                                    esFirma={esImagenFirma(imagen)}
                                  />
                                </div>
                              ))}
                            </div>
                          )}
                        </Card>
                      );
                    })
                  )}
                </TabsContent>

                <TabsContent value="imagenes" className="mt-5 space-y-3">
                  {imagenesPlanas.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Esta garantía no tiene imágenes adjuntas.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {imagenesPlanas.map(({ evento, imagen }) => (
                        <Card
                          key={`tab-img-${evento.id}-${imagen.id}`}
                          className="space-y-2 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium">
                              {etiqueta("tipo_evento", evento.tipo)}
                            </span>
                            <span className="text-muted-foreground">
                              {formatearFechaHoraGarantia(imagen.created_at)}
                            </span>
                          </div>
                          {(imagen.descripcion || imagen.subida_por) && (
                            <p className="text-muted-foreground">
                              {imagen.descripcion}
                              {imagen.descripcion && imagen.subida_por
                                ? " · "
                                : ""}
                              {imagen.subida_por
                                ? `Subida por: ${imagen.subida_por}`
                                : ""}
                            </p>
                          )}
                          <VisorImagenGarantia
                            garantiaId={garantia.id}
                            eventoId={evento.id}
                            imagenId={imagen.id}
                            esFirma={esImagenFirma(imagen)}
                          />
                        </Card>
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="auditoria" className="mt-5">
                  <GarantiaAuditoriaTab
                    garantia={garantia}
                    eventos={detalle.eventos}
                    auditoriaEntrega={detalle.auditoria_entrega}
                    permisos={permisos}
                    etiqueta={etiqueta}
                    domicilio={domicilio}
                    onSuccess={onSuccess}
                  />
                </TabsContent>
              </Tabs>
            </div>

            {/* Barra de acciones inferior */}
            <footer className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-background px-6 py-3">
              <div>
                {esCancelable && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={enviandoFooter}
                    onClick={() => setCancelarAbierto(true)}
                    className="border border-red-500/30 text-red-600 hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                  >
                    Cancelar garantía
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {errorFooter && (
                  <span role="alert" className="text-xs text-destructive">
                    {errorFooter}
                  </span>
                )}

                {puedeIniciarProceso && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={enviandoFooter}
                    onClick={() => void ejecutarComandoFooter("iniciar-proceso")}
                  >
                    {enviandoFooter &&
                    comandoFooterPendiente?.tipo === "iniciar-proceso" && (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    )}
                    {enviandoFooter &&
                    comandoFooterPendiente?.tipo === "iniciar-proceso"
                      ? "Iniciando..."
                      : errorFooter &&
                          comandoFooterPendiente?.tipo === "iniciar-proceso"
                        ? "Reintentar iniciar proceso"
                        : "Iniciar proceso"}
                  </Button>
                )}

                {garantia.estado === "en_proceso" && puedeActualizar && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={enviandoFooter || !puedeMarcarListoEntrega}
                    title={
                      puedeMarcarListoEntrega
                        ? undefined
                        : "Completa los pasos pendientes de los artículos antes de marcar listo para entrega"
                    }
                    onClick={() => {
                      if (
                        comandoFooterPendiente?.tipo === "listo-entrega" &&
                        Boolean(errorFooter)
                      ) {
                        void ejecutarComandoFooter("listo-entrega");
                      } else {
                        setConfirmandoListoEntrega(true);
                      }
                    }}
                  >
                    {enviandoFooter &&
                    comandoFooterPendiente?.tipo === "listo-entrega" && (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    )}
                    {enviandoFooter &&
                    comandoFooterPendiente?.tipo === "listo-entrega"
                      ? "Actualizando..."
                      : errorFooter &&
                          comandoFooterPendiente?.tipo === "listo-entrega"
                        ? "Reintentar listo para entrega"
                        : "Listo para entrega"}
                  </Button>
                )}

                {puedeVincular && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setVincularAbierto(true)}
                  >
                    Vincular venta
                  </Button>
                )}

                {puedeCerrarFolio && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setPestanaActiva("auditoria")}
                  >
                    Ir a cerrar garantía
                  </Button>
                )}

                {esTerminal && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onClose}
                  >
                    Cerrar
                  </Button>
                )}
              </div>
            </footer>

            <CancelarGarantiaDialog
              garantiaId={garantia.id}
              folio={garantia.folio}
              open={cancelarAbierto}
              onOpenChange={setCancelarAbierto}
              onSuccess={onSuccess}
            />

            <VincularVentaDialog
              garantiaId={garantia.id}
              folio={garantia.folio}
              clienteId={garantia.cliente_id}
              folioCapturado={garantia.venta_folio_capturado}
              open={vincularAbierto}
              onOpenChange={setVincularAbierto}
              onSuccess={onSuccess}
            />

            <Dialog
              open={confirmandoListoEntrega}
              onOpenChange={(abierto) => {
                if (!enviandoFooter) setConfirmandoListoEntrega(abierto);
              }}
            >
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Confirmar listo para entrega</DialogTitle>
                  <DialogDescription>
                    La garantía {garantia.folio} pasará a estado &ldquo;Listo para
                    entrega&rdquo;. Esta acción no se puede deshacer.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter className="gap-2 sm:gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={enviandoFooter}
                    onClick={() => setConfirmandoListoEntrega(false)}
                  >
                    Volver
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={enviandoFooter}
                    onClick={() => {
                      setConfirmandoListoEntrega(false);
                      void ejecutarComandoFooter("listo-entrega");
                    }}
                  >
                    Confirmar listo para entrega
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

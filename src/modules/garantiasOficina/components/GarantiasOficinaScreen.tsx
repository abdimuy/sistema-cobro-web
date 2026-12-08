import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
  ClaveCatalogoEtiquetas,
  OpcionCatalogo,
} from "../domain/catalogos";
import {
  esRangoFechasValido,
  formatearFechaDiaGarantia,
  formatearFechaHoraGarantia,
  rangoFiltroGarantias,
} from "../domain/fechas";
import type {
  ArticuloGarantia,
  EventoGarantia,
  FiltrosGarantias,
  Garantia,
  ImagenGarantia,
  PaginaGarantias,
} from "../domain/garantia";
import { puedeLeerGarantias } from "../domain/permisos";
import { useCatalogosGarantiasContext } from "../presentation/context/useCatalogosGarantiasContext";
import { useCatalogosGarantias } from "../presentation/hooks/useCatalogosGarantias";
import {
  useBandejaGarantias,
  useDetalleGarantia,
} from "../presentation/hooks/useGarantias";
import { usePermisosGarantias } from "../presentation/hooks/usePermisosGarantias";
import { AccionesArticuloRow } from "./AccionesArticuloRow";
import { AccionesFolioHeader } from "./AccionesFolioHeader";
import { VisorImagenGarantia } from "./VisorImagenGarantia";

const FILTRO_TODOS = "__todos__";

function minusculaInicial(texto: string): string {
  const limpio = texto.trim();
  if (!limpio) return "";
  return `${limpio[0].toLocaleLowerCase("es-MX")}${limpio.slice(1)}`;
}

function construirOpcionesFiltro(
  detalle: readonly OpcionCatalogo[] | undefined,
  codigosRespaldo: readonly string[] | undefined,
  categoria: ClaveCatalogoEtiquetas,
  etiqueta: (categoria: ClaveCatalogoEtiquetas, codigo: string) => string,
): readonly OpcionCatalogo[] {
  const vistos = new Set<string>();
  const resultado: OpcionCatalogo[] = [];

  for (const item of detalle ?? []) {
    const codigo = item.codigo.trim();
    if (!codigo || vistos.has(codigo)) continue;
    vistos.add(codigo);
    const etiquetaLimpia = item.etiqueta.trim();
    resultado.push({
      codigo,
      etiqueta: etiquetaLimpia || etiqueta(categoria, codigo),
    });
  }

  for (const raw of codigosRespaldo ?? []) {
    const codigo = raw.trim();
    if (!codigo || vistos.has(codigo)) continue;
    vistos.add(codigo);
    resultado.push({
      codigo,
      etiqueta: etiqueta(categoria, codigo),
    });
  }

  return resultado;
}

function esImagenFirma(imagen: ImagenGarantia): boolean {
  const tipo =
    typeof imagen.tipo === "string" ? imagen.tipo.trim().toLowerCase() : "";
  return tipo === "firma" || tipo === "firma_conformidad";
}

function parsearClienteId(valor: string): number | undefined {
  const limpio = valor.trim();
  if (!limpio) return undefined;
  const numero = Number(limpio);
  return Number.isInteger(numero) && numero > 0 ? numero : undefined;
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
  return encontrado ? `${encontrado.clave} (${encontrado.description})` : articuloRef;
}

function eventosSustitucionArticulo(
  articulo: ArticuloGarantia,
  eventos: readonly EventoGarantia[],
): readonly EventoGarantia[] {
  return eventos.filter(
    (evento) =>
      evento.tipo === "cambio_autorizado" &&
      (evento.articulo_ref === articulo.id ||
        evento.articulo_ref === articulo.clave),
  );
}

function infoSustitucionArticulo(
  articulo: ArticuloGarantia,
  articulos: readonly ArticuloGarantia[],
  eventos: readonly EventoGarantia[],
): {
  tieneSustitucion: boolean;
  reemplazaARef: string | null;
  reemplazadoPorRefs: readonly string[];
  eventosCambio: readonly EventoGarantia[];
} {
  const reemplazaARef = referenciaArticulo(articulo.reemplaza_a, articulos);
  const reemplazadoPorRefs = articulos
    .filter(
      (otro) =>
        otro.id !== articulo.id &&
        (otro.reemplaza_a === articulo.id ||
          otro.reemplaza_a === articulo.clave),
    )
    .map((otro) => `${otro.clave} (${otro.description})`);
  const eventosCambio = eventosSustitucionArticulo(articulo, eventos);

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

function deduplicarGarantias(
  existentes: readonly Garantia[],
  nuevas: readonly Garantia[],
): Garantia[] {
  const vistos = new Set(existentes.map((item) => item.id));
  const resultado = [...existentes];
  for (const item of nuevas) {
    if (!vistos.has(item.id)) {
      vistos.add(item.id);
      resultado.push(item);
    }
  }
  return resultado;
}

function BandejaGarantiasAutorizada({
  permisos,
}: {
  permisos: readonly string[];
}) {
  const {
    catalogos,
    cargando: cargandoCatalogos,
    error: errorCatalogos,
  } = useCatalogosGarantias();
  const { etiqueta } = useCatalogosGarantiasContext();
  const [estado, setEstado] = useState("");
  const [origen, setOrigen] = useState("");
  const [etapa, setEtapa] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [cliente, setCliente] = useState("");
  const [clienteIdAplicado, setClienteIdAplicado] = useState<
    number | undefined
  >(undefined);
  const [desdeDia, setDesdeDia] = useState("");
  const [hastaDia, setHastaDia] = useState("");
  const [rangoFechasAplicado, setRangoFechasAplicado] = useState<
    Pick<FiltrosGarantias, "desde" | "hasta">
  >({});
  const [cursorActual, setCursorActual] = useState<string | undefined>(
    undefined,
  );
  const [itemsAcumulados, setItemsAcumulados] = useState<Garantia[]>([]);
  const [ultimoHasMore, setUltimoHasMore] = useState(false);
  const [ultimoNextCursor, setUltimoNextCursor] = useState("");
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [reintentoBandeja, setReintentoBandeja] = useState(0);
  const ultimaPaginaRef = useRef<PaginaGarantias | null>(null);

  const clienteInvalido =
    cliente.trim() !== "" && parsearClienteId(cliente) === undefined;

  const rangoValido = esRangoFechasValido(desdeDia, hastaDia);

  const filtros: FiltrosGarantias = useMemo(
    () => ({
      ...(estado ? { estado } : {}),
      ...(origen ? { origen } : {}),
      ...(etapa ? { etapa } : {}),
      ...(ubicacion ? { ubicacion } : {}),
      ...(clienteIdAplicado !== undefined
        ? { cliente_id: clienteIdAplicado }
        : {}),
      ...rangoFechasAplicado,
    }),
    [estado, origen, etapa, ubicacion, clienteIdAplicado, rangoFechasAplicado],
  );

  const { pagina, cargando, error } = useBandejaGarantias(
    filtros,
    cursorActual,
    revision + reintentoBandeja,
  );

  const {
    detalle,
    cargando: cargandoDetalle,
    error: errorDetalle,
  } = useDetalleGarantia(seleccionado, revision);

  useEffect(() => {
    if (!pagina) {
      ultimaPaginaRef.current = null;
      return;
    }
    if (pagina === ultimaPaginaRef.current) return;
    ultimaPaginaRef.current = pagina;

    setItemsAcumulados((anteriores) =>
      cursorActual === undefined
        ? deduplicarGarantias([], pagina.items)
        : deduplicarGarantias(anteriores, pagina.items),
    );
    setUltimoHasMore(pagina.has_more);
    setUltimoNextCursor(pagina.next_cursor ?? "");
  }, [pagina, cursorActual]);

  const opcionesEstado = useMemo(
    () =>
      construirOpcionesFiltro(
        catalogos?.estados_detalle,
        catalogos?.estados,
        "estado",
        etiqueta,
      ),
    [catalogos, etiqueta],
  );

  const opcionesOrigen = useMemo(
    () =>
      construirOpcionesFiltro(
        catalogos?.origenes,
        catalogos?.transiciones.map((t) => t.origen),
        "origen",
        etiqueta,
      ),
    [catalogos, etiqueta],
  );

  const opcionesEtapa = useMemo(
    () =>
      construirOpcionesFiltro(
        catalogos?.etapas_detalle,
        catalogos?.etapas,
        "etapa",
        etiqueta,
      ),
    [catalogos, etiqueta],
  );

  const opcionesUbicacion = useMemo(
    () =>
      construirOpcionesFiltro(
        catalogos?.ubicaciones_detalle,
        catalogos?.ubicaciones,
        "ubicacion",
        etiqueta,
      ),
    [catalogos, etiqueta],
  );

  function reiniciarPagina() {
    setCursorActual(undefined);
    setItemsAcumulados([]);
    setUltimoHasMore(false);
    setUltimoNextCursor("");
    setSeleccionado(null);
  }

  function cargarMas() {
    if (cargando || !ultimoHasMore || !ultimoNextCursor) return;
    if (cursorActual === ultimoNextCursor) {
      setReintentoBandeja((n) => n + 1);
      return;
    }
    setCursorActual(ultimoNextCursor);
  }

  function actualizarRangoFechas(nuevoDesde: string, nuevoHasta: string) {
    setDesdeDia(nuevoDesde);
    setHastaDia(nuevoHasta);
    if (!esRangoFechasValido(nuevoDesde, nuevoHasta)) {
      return;
    }
    const nuevoRango = rangoFiltroGarantias(nuevoDesde, nuevoHasta);
    if (
      nuevoRango.desde !== rangoFechasAplicado.desde ||
      nuevoRango.hasta !== rangoFechasAplicado.hasta
    ) {
      setRangoFechasAplicado(nuevoRango);
      reiniciarPagina();
    }
  }

  function recargarTrasOperacion() {
    setCursorActual(undefined);
    setRevision((n) => n + 1);
  }

  const eventoCierre = detalle?.eventos.find(
    (e) => e.tipo === "folio_cerrado" || e.tipo === "folio_cancelado",
  );
  const eventosGps =
    detalle?.eventos.filter(
      (e) =>
        e.distancia_entrega_m !== undefined ||
        Boolean(e.auditoria_gps) ||
        (e.gps_lat !== undefined && e.gps_lon !== undefined),
    ) ?? [];
  const domicilio = detalle ? formatearDomicilio(detalle.garantia) : null;
  const articulosCerrados =
    detalle?.garantia.articulos.filter((a) => Boolean(a.cerrado_en)) ?? [];

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-6">
      <header>
        <h1 className="text-2xl font-semibold">Garantías de oficina</h1>
      </header>

      <section
        aria-label="Filtros de garantías"
        className="grid gap-3 md:grid-cols-4 lg:grid-cols-7"
      >
        <div className="space-y-1.5">
          <Label htmlFor="filtro-garantia-estado">Estado</Label>
          <Select
            value={estado || FILTRO_TODOS}
            disabled={cargandoCatalogos || !catalogos}
            onValueChange={(valor) => {
              setEstado(valor === FILTRO_TODOS ? "" : valor);
              reiniciarPagina();
            }}
          >
            <SelectTrigger
              id="filtro-garantia-estado"
              className="bg-background"
            >
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FILTRO_TODOS}>Todos</SelectItem>
              {opcionesEstado.map((opcion) => (
                <SelectItem key={opcion.codigo} value={opcion.codigo}>
                  {opcion.etiqueta}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filtro-garantia-origen">Origen</Label>
          <Select
            value={origen || FILTRO_TODOS}
            disabled={
              cargandoCatalogos || !catalogos || opcionesOrigen.length === 0
            }
            onValueChange={(valor) => {
              setOrigen(valor === FILTRO_TODOS ? "" : valor);
              reiniciarPagina();
            }}
          >
            <SelectTrigger
              id="filtro-garantia-origen"
              className="bg-background"
            >
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FILTRO_TODOS}>Todos</SelectItem>
              {opcionesOrigen.map((opcion) => (
                <SelectItem key={opcion.codigo} value={opcion.codigo}>
                  {opcion.etiqueta}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filtro-garantia-etapa">Etapa</Label>
          <Select
            value={etapa || FILTRO_TODOS}
            disabled={cargandoCatalogos || !catalogos}
            onValueChange={(valor) => {
              setEtapa(valor === FILTRO_TODOS ? "" : valor);
              reiniciarPagina();
            }}
          >
            <SelectTrigger
              id="filtro-garantia-etapa"
              className="bg-background"
            >
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FILTRO_TODOS}>Todos</SelectItem>
              {opcionesEtapa.map((opcion) => (
                <SelectItem key={opcion.codigo} value={opcion.codigo}>
                  {opcion.etiqueta}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filtro-garantia-ubicacion">Ubicación</Label>
          <Select
            value={ubicacion || FILTRO_TODOS}
            disabled={cargandoCatalogos || !catalogos}
            onValueChange={(valor) => {
              setUbicacion(valor === FILTRO_TODOS ? "" : valor);
              reiniciarPagina();
            }}
          >
            <SelectTrigger
              id="filtro-garantia-ubicacion"
              className="bg-background"
            >
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FILTRO_TODOS}>Todos</SelectItem>
              {opcionesUbicacion.map((opcion) => (
                <SelectItem key={opcion.codigo} value={opcion.codigo}>
                  {opcion.etiqueta}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filtro-garantia-cliente">ID cliente</Label>
          <Input
            id="filtro-garantia-cliente"
            type="number"
            min="1"
            value={cliente}
            placeholder="Número de cliente"
            onChange={(e) => {
              const nuevoValor = e.target.value;
              setCliente(nuevoValor);
              if (nuevoValor.trim() === "") {
                if (clienteIdAplicado !== undefined) {
                  setClienteIdAplicado(undefined);
                  reiniciarPagina();
                }
                return;
              }
              const nuevoId = parsearClienteId(nuevoValor);
              if (nuevoId !== undefined && nuevoId !== clienteIdAplicado) {
                setClienteIdAplicado(nuevoId);
                reiniciarPagina();
              }
            }}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filtro-garantia-desde">Desde</Label>
          <Input
            id="filtro-garantia-desde"
            type="date"
            value={desdeDia}
            onChange={(e) => actualizarRangoFechas(e.target.value, hastaDia)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filtro-garantia-hasta">Hasta</Label>
          <Input
            id="filtro-garantia-hasta"
            type="date"
            value={hastaDia}
            onChange={(e) => actualizarRangoFechas(desdeDia, e.target.value)}
          />
        </div>
      </section>

      {clienteInvalido && (
        <p role="alert" className="text-sm text-destructive">
          El ID de cliente debe ser un número entero positivo.
        </p>
      )}

      {!rangoValido && (
        <p role="alert" className="text-sm text-destructive">
          El rango de fechas no es válido (verifica que «Desde» no sea posterior a «Hasta»).
        </p>
      )}

      {errorCatalogos && (
        <p role="alert" className="text-destructive">
          No se pudieron cargar los filtros: {errorCatalogos}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-label="Bandeja de folios" className="space-y-3">
          <h2 className="text-lg font-semibold">Folios</h2>

          {cargando && itemsAcumulados.length === 0 && (
            <p role="status">Cargando garantías...</p>
          )}
          {error && (
            <div className="space-y-2">
              <p role="alert" className="text-destructive">
                {error}
              </p>
              {itemsAcumulados.length === 0 && !cargando && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setReintentoBandeja((n) => n + 1)}
                >
                  Reintentar
                </Button>
              )}
            </div>
          )}

          {!cargando && !error && itemsAcumulados.length === 0 && (
            <p>No se encontraron garantías con esos filtros.</p>
          )}

          <div className="space-y-2">
            {itemsAcumulados.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSeleccionado(g.id)}
                aria-pressed={seleccionado === g.id}
                className={`w-full rounded-md border p-4 text-left hover:bg-accent hover:text-accent-foreground ${
                  seleccionado === g.id ? "border-primary bg-accent/40" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <strong>{g.folio}</strong>
                  <Badge variant="secondary">{etiqueta("estado", g.estado)}</Badge>
                </div>
                <p className="mt-1 text-sm">{g.description}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Origen: {etiqueta("origen", g.origen)} · {formatearFechaHoraGarantia(g.created_at)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Artículos: {g.articulos.length}
                </p>
              </button>
            ))}
          </div>

          <nav
            aria-label="Paginación de garantías"
            className="flex items-center gap-3"
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={cargando || !ultimoHasMore || !ultimoNextCursor}
              onClick={cargarMas}
            >
              {cargando && cursorActual
                ? "Cargando más..."
                : error && cursorActual
                  ? "Reintentar cargar más"
                  : "Cargar más"}
            </Button>
            {itemsAcumulados.length > 0 && (
              <span className="text-xs text-muted-foreground">
                Mostrando {itemsAcumulados.length}{" "}
                {itemsAcumulados.length === 1 ? "folio" : "folios"}
              </span>
            )}
          </nav>
        </section>

        <section aria-label="Detalle de garantía" className="space-y-4">
          <h2 className="text-lg font-semibold">Detalle</h2>

          {!seleccionado && (
            <p>Selecciona un folio para consultar su detalle.</p>
          )}
          {cargandoDetalle && <p role="status">Cargando detalle...</p>}
          {errorDetalle && (
            <p role="alert" className="text-destructive">
              {errorDetalle}
            </p>
          )}

          {detalle && (
            <>
              <Card className="p-4">
                <section
                  aria-label="Información general"
                  className="space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold">
                        {detalle.garantia.folio}
                      </h3>
                      <p className="mt-1 text-sm">
                        {detalle.garantia.description}
                      </p>
                    </div>
                    <Badge variant="secondary">
                      {etiqueta("estado", detalle.garantia.estado)}
                    </Badge>
                  </div>

                <dl className="grid gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Origen</dt>
                    <dd>{etiqueta("origen", detalle.garantia.origen)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Abierto por</dt>
                    <dd>{detalle.garantia.abierto_por}</dd>
                  </div>
                  {detalle.garantia.cliente_id !== undefined && (
                    <div>
                      <dt className="text-muted-foreground">Cliente</dt>
                      <dd>{detalle.garantia.cliente_id}</dd>
                    </div>
                  )}
                  {detalle.garantia.venta_id !== undefined && (
                    <div>
                      <dt className="text-muted-foreground">Venta</dt>
                      <dd>{detalle.garantia.venta_id}</dd>
                    </div>
                  )}
                  {detalle.garantia.estado_cuenta && (
                    <div>
                      <dt className="text-muted-foreground">Estado de cuenta</dt>
                      <dd>{etiqueta("estado_cuenta", detalle.garantia.estado_cuenta)}</dd>
                    </div>
                  )}
                  {detalle.garantia.vigencia_hasta && (
                    <div>
                      <dt className="text-muted-foreground">Vigencia hasta</dt>
                      <dd>{formatearFechaDiaGarantia(detalle.garantia.vigencia_hasta)}</dd>
                    </div>
                  )}
                  {domicilio && (
                    <div className="sm:col-span-2">
                      <dt className="text-muted-foreground">Domicilio</dt>
                      <dd>{domicilio}</dd>
                    </div>
                  )}
                  {detalle.garantia.gps_lat !== undefined &&
                    detalle.garantia.gps_lon !== undefined && (
                      <div className="sm:col-span-2">
                        <dt className="text-muted-foreground">
                          GPS de referencia (ubicación aproximada)
                        </dt>
                        <dd>
                          {detalle.garantia.gps_lat}, {detalle.garantia.gps_lon}
                        </dd>
                      </div>
                    )}
                  <div>
                    <dt className="text-muted-foreground">Creado</dt>
                    <dd>{formatearFechaHoraGarantia(detalle.garantia.created_at)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Actualizado</dt>
                    <dd>{formatearFechaHoraGarantia(detalle.garantia.updated_at)}</dd>
                  </div>
                  {detalle.garantia.cerrado_en && (
                    <div>
                      <dt className="text-muted-foreground">Cerrado en</dt>
                      <dd>{formatearFechaHoraGarantia(detalle.garantia.cerrado_en)}</dd>
                    </div>
                  )}
                </dl>

                <div className="border-t pt-3">
                  <AccionesFolioHeader
                    key={`folio-${detalle.garantia.id}`}
                    garantiaId={detalle.garantia.id}
                    permisos={permisos}
                    onSuccess={recargarTrasOperacion}
                  />
                </div>
                </section>
              </Card>

              <section
                aria-label="Artículos relacionados"
                className="space-y-2"
              >
                <h3 className="font-semibold">Artículos</h3>
                {detalle.garantia.articulos.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Este folio no tiene artículos registrados.
                  </p>
                ) : (
                  detalle.garantia.articulos.map((a) => {
                    const sustitucion = infoSustitucionArticulo(
                      a,
                      detalle.garantia.articulos,
                      detalle.eventos,
                    );

                    return (
                      <Card key={a.id} className="p-3 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong>{a.clave}</strong>
                          <div className="flex flex-wrap gap-1.5 text-xs">
                            <Badge variant="secondary">
                              {etiqueta("rol_articulo", a.rol)}
                            </Badge>
                            <Badge variant="secondary">
                              {etiqueta("etapa", a.etapa)}
                            </Badge>
                          </div>
                        </div>

                        <p className="mt-1">{a.description}</p>

                        <dl className="mt-2 grid gap-1.5 text-xs sm:grid-cols-2">
                          <div>
                            <dt className="text-muted-foreground">Ubicación</dt>
                            <dd>{etiqueta("ubicacion", a.ubicacion)}</dd>
                          </div>
                          {a.ruta && (
                            <div>
                              <dt className="text-muted-foreground">Ruta</dt>
                              <dd>{etiqueta("ruta", a.ruta)}</dd>
                            </div>
                          )}
                          {a.articulo_id !== undefined && (
                            <div>
                              <dt className="text-muted-foreground">
                                ID artículo
                              </dt>
                              <dd>{a.articulo_id}</dd>
                            </div>
                          )}
                          {a.dictamen && (
                            <div>
                              <dt className="text-muted-foreground">Dictamen</dt>
                              <dd>{etiqueta("dictamen", a.dictamen)}</dd>
                            </div>
                          )}
                          {a.desenlace && (
                            <div>
                              <dt className="text-muted-foreground">Desenlace</dt>
                              <dd>{etiqueta("desenlace", a.desenlace)}</dd>
                            </div>
                          )}
                          {a.cerrado_en && (
                            <div>
                              <dt className="text-muted-foreground">
                                Cerrado en
                              </dt>
                              <dd>{formatearFechaHoraGarantia(a.cerrado_en)}</dd>
                            </div>
                          )}
                        </dl>

                        {sustitucion.tieneSustitucion && (
                          <div className="mt-2 rounded border bg-muted/30 p-2 text-xs">
                            <p className="font-medium">
                              Sustitución de artículo
                            </p>
                            <p>Rol: {etiqueta("rol_articulo", a.rol)}</p>
                            {a.desenlace === "reemplazado" && (
                              <p>
                                Desenlace: {etiqueta("desenlace", a.desenlace)}
                              </p>
                            )}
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
                                Cambio físico ({formatearFechaHoraGarantia(ev.created_at)}):{" "}
                                {ev.description}
                                {ev.rol_decisor
                                  ? ` · ${etiqueta("rol_decisor", ev.rol_decisor)}`
                                  : ""}
                              </p>
                            ))}
                          </div>
                        )}

                        <AccionesArticuloRow
                          key={`articulo-${a.id}`}
                          garantiaId={detalle.garantia.id}
                          origen={detalle.garantia.origen}
                          articulo={a}
                          transiciones={catalogos?.transiciones ?? []}
                          permisos={permisos}
                          onSuccess={recargarTrasOperacion}
                        />
                      </Card>
                    );
                  })
                )}
              </section>

              <Card className="p-4 text-sm">
                <section
                  aria-label="Información de cierre y auditoría"
                  className="space-y-2"
                >
                <h3 className="font-semibold">Cierre y auditoría</h3>
                <dl className="grid gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Estado del folio</dt>
                    <dd>{etiqueta("estado", detalle.garantia.estado)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Abierto por</dt>
                    <dd>{detalle.garantia.abierto_por}</dd>
                  </div>
                  {detalle.garantia.cerrado_en && (
                    <div>
                      <dt className="text-muted-foreground">Cerrado en</dt>
                      <dd>{formatearFechaHoraGarantia(detalle.garantia.cerrado_en)}</dd>
                    </div>
                  )}
                </dl>

                {articulosCerrados.length > 0 && (
                  <div className="space-y-0.5 border-t pt-2 text-xs">
                    <p className="font-medium">Artículos cerrados</p>
                    {articulosCerrados.map((art) => (
                      <p key={`cierre-art-${art.id}`} className="text-muted-foreground">
                        {art.clave}: {formatearFechaHoraGarantia(art.cerrado_en ?? "")}
                      </p>
                    ))}
                  </div>
                )}

                {eventoCierre && (
                  <div className="border-t pt-2 text-xs">
                    <p className="font-medium">
                      Registro de{" "}
                      {minusculaInicial(
                        etiqueta("tipo_evento", eventoCierre.tipo),
                      )}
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

                {eventosGps.length > 0 && (
                  <div className="space-y-1 border-t pt-2 text-xs">
                    <p className="font-medium">Auditoría GPS de entregas</p>
                    {eventosGps.map((ev) => (
                      <div key={`auditoria-${ev.id}`} className="space-y-0.5">
                        {ev.distancia_entrega_m !== undefined && (
                          <p>
                            Distancia de entrega: {ev.distancia_entrega_m} m
                          </p>
                        )}
                        {ev.auditoria_gps && (
                          <p>
                            Auditoría GPS:{" "}
                            {etiqueta("auditoria_gps", ev.auditoria_gps)}{" "}
                            (ubicación aproximada)
                          </p>
                        )}
                        {ev.gps_lat !== undefined &&
                          ev.gps_lon !== undefined && (
                            <p className="text-muted-foreground">
                              Coordenadas GPS (ubicación aproximada):{" "}
                              {ev.gps_lat}, {ev.gps_lon}
                            </p>
                          )}
                      </div>
                    ))}
                  </div>
                )}
                </section>
              </Card>

              <section
                aria-label="Historial de eventos"
                className="space-y-2"
              >
                <h3 className="font-semibold">Historial de eventos</h3>
                {detalle.eventos.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Este folio aún no tiene eventos registrados.
                  </p>
                ) : (
                  detalle.eventos.map((evento) => {
                    const artRef = referenciaArticulo(
                      evento.articulo_ref,
                      detalle.garantia.articulos,
                    );
                    const tieneGps =
                      evento.gps_lat !== undefined &&
                      evento.gps_lon !== undefined;

                    return (
                      <Card key={evento.id} className="space-y-2 p-3 text-sm">
                        <div className="flex flex-wrap justify-between gap-3">
                          <strong>{etiqueta("tipo_evento", evento.tipo)}</strong>
                          <time className="text-xs text-muted-foreground">
                            {formatearFechaHoraGarantia(evento.created_at)}
                          </time>
                        </div>

                        <p>{evento.description}</p>

                        <div className="space-y-0.5 text-xs text-muted-foreground">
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
                            {formatearFechaHoraGarantia(evento.device_created_at)}
                          </p>
                          {evento.distancia_entrega_m !== undefined && (
                            <p className="text-foreground">
                              Distancia de entrega: {evento.distancia_entrega_m}{" "}
                              m
                            </p>
                          )}
                          {evento.auditoria_gps && (
                            <p className="text-foreground">
                              Auditoría GPS:{" "}
                              {etiqueta("auditoria_gps", evento.auditoria_gps)}{" "}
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
                                {(imagen.descripcion || imagen.subida_por) && (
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
                                  garantiaId={detalle.garantia.id}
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
              </section>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

export function GarantiasOficinaScreen() {
  const { permisos, cargando, error } = usePermisosGarantias();

  if (cargando) {
    return (
      <main className="p-6" role="status">
        Comprobando permisos de Garantías...
      </main>
    );
  }

  if (error) {
    return (
      <main className="p-6">
        <h1 className="text-xl font-semibold">Garantías de oficina</h1>
        <p role="alert" className="mt-3 text-destructive">
          No se pudieron verificar los permisos: {error}
        </p>
      </main>
    );
  }

  if (!puedeLeerGarantias(permisos)) {
    return (
      <main className="p-6">
        <h1 className="text-xl font-semibold">Garantías de oficina</h1>
        <p role="alert" className="mt-3">
          No tienes permiso para consultar garantías.
        </p>
      </main>
    );
  }

  return <BandejaGarantiasAutorizada permisos={permisos} />;
}

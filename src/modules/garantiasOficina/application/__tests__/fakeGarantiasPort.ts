import type { CatalogosGarantias } from "../../domain/catalogos";
import type {
  IdentidadComando,
  SolicitudAgregarArticulo,
  SolicitudAvanzarArticulo,
  SolicitudComandoArticulo,
  SolicitudComandoFolio,
} from "../../domain/comandos";
import type {
  ArticuloGarantia,
  DetalleGarantia,
  EventoGarantia,
  FiltrosGarantias,
  Garantia,
  ImagenGarantia,
  PaginaGarantias,
} from "../../domain/garantia";
import type {
  GarantiasPort,
  PaginaSolicitada,
} from "../ports/GarantiasPort";

export function makeFakeImagen(
  overrides: Partial<ImagenGarantia> = {},
): ImagenGarantia {
  return {
    id: "img-1",
    tipo: "evidencia",
    descripcion: "Evidencia de prueba",
    subida_por: "uid-oficina",
    created_at: "2026-11-15T10:00:00Z",
    url: "/garantias/garantia-1/eventos/evento-1/imagenes/img-1",
    ...overrides,
  };
}

export function makeFakeArticulo(
  overrides: Partial<ArticuloGarantia> = {},
): ArticuloGarantia {
  return {
    id: "articulo-1",
    garantia_id: "garantia-1",
    rol: "original",
    clave: "SILL-01",
    description: "Sillón reclinable",
    etapa: "registrado",
    ubicacion: "taller",
    created_at: "2026-11-15T09:00:00Z",
    updated_at: "2026-11-15T09:00:00Z",
    ...overrides,
  };
}

export function makeFakeGarantia(
  overrides: Partial<Garantia> = {},
): Garantia {
  return {
    id: "garantia-1",
    folio: "G-001",
    origen: "cliente",
    cliente_id: 15,
    estado: "abierto",
    description: "Garantía de prueba",
    abierto_por: "usuario-1",
    created_at: "2026-11-15T09:00:00Z",
    updated_at: "2026-11-15T09:00:00Z",
    articulos: [],
    ...overrides,
  };
}

export function makeFakeEvento(
  overrides: Partial<EventoGarantia> = {},
): EventoGarantia {
  return {
    id: "evento-1",
    garantia_id: "garantia-1",
    tipo: "apertura",
    description: "Folio abierto en pruebas",
    usuario: "usuario-1",
    created_at: "2026-11-15T09:00:00Z",
    device_created_at: "2026-11-15T08:59:50Z",
    clave_idempotencia: "key-1",
    imagenes: [],
    ...overrides,
  };
}

export function makeFakePaginaGarantias(
  overrides: Partial<PaginaGarantias> = {},
): PaginaGarantias {
  return {
    items: [makeFakeGarantia()],
    next_cursor: "",
    has_more: false,
    ...overrides,
  };
}

export function makeFakeDetalleGarantia(
  overrides: Partial<DetalleGarantia> = {},
): DetalleGarantia {
  return {
    garantia: makeFakeGarantia(),
    eventos: [],
    ...overrides,
  };
}

export function makeFakeCatalogosGarantias(
  overrides: Partial<CatalogosGarantias> = {},
): CatalogosGarantias {
  const etapasDetalle = [
    { codigo: "registrado", etiqueta: "Registrado" },
    { codigo: "pendiente_recoleccion", etiqueta: "Pendiente de recolección" },
    { codigo: "recolectado", etiqueta: "Recolectado" },
    { codigo: "en_revision", etiqueta: "En revisión" },
    { codigo: "orden_generada", etiqueta: "Orden a proveedor generada" },
    { codigo: "enviado_proveedor", etiqueta: "Enviado a proveedor" },
    { codigo: "dictamen_recibido", etiqueta: "Dictamen recibido" },
    { codigo: "reparado_proveedor", etiqueta: "Reparado por proveedor" },
    {
      codigo: "espera_respuesta_cliente",
      etiqueta: "Esperando respuesta del cliente",
    },
    { codigo: "en_taller", etiqueta: "En taller" },
    { codigo: "reparado_taller", etiqueta: "Reparado en taller" },
    { codigo: "cambio_autorizado", etiqueta: "Cambio autorizado" },
    { codigo: "listo_entrega", etiqueta: "Listo para entrega" },
    { codigo: "entregado", etiqueta: "Entregado" },
    { codigo: "reingresado_inventario", etiqueta: "Reingresado a inventario" },
    { codigo: "standby", etiqueta: "En espera de destino" },
    { codigo: "segunda_mano", etiqueta: "Segunda mano" },
    { codigo: "desarmado", etiqueta: "Desarmado" },
    { codigo: "merma", etiqueta: "Merma" },
  ];
  const ubicacionesDetalle = [
    { codigo: "domicilio_cliente", etiqueta: "Domicilio del cliente" },
    { codigo: "en_transito", etiqueta: "En tránsito" },
    { codigo: "almacen_revision", etiqueta: "Almacén de revisión" },
    { codigo: "taller", etiqueta: "Taller" },
    { codigo: "proveedor", etiqueta: "Proveedor" },
    { codigo: "almacen_segunda_mano", etiqueta: "Almacén de segunda mano" },
    { codigo: "entregado", etiqueta: "Entregado al cliente" },
    { codigo: "baja", etiqueta: "Dado de baja" },
  ];
  const estadosDetalle = [
    { codigo: "abierto", etiqueta: "Abierto" },
    { codigo: "en_proceso", etiqueta: "En proceso" },
    { codigo: "listo_entrega", etiqueta: "Listo para entrega" },
    { codigo: "entregado", etiqueta: "Entregado" },
    { codigo: "cerrado", etiqueta: "Cerrado" },
    { codigo: "cancelado", etiqueta: "Cancelado" },
  ];
  const tiposEventoDetalle = [
    { codigo: "folio_abierto", etiqueta: "Folio abierto" },
    { codigo: "folio_en_proceso", etiqueta: "Folio en proceso" },
    { codigo: "folio_listo_entrega", etiqueta: "Folio listo para entrega" },
    { codigo: "articulo_agregado", etiqueta: "Artículo agregado" },
    { codigo: "articulo_movido", etiqueta: "Artículo movido" },
    { codigo: "etapa_avanzada", etiqueta: "Etapa avanzada" },
    { codigo: "diagnostico_registrado", etiqueta: "Diagnóstico registrado" },
    { codigo: "dictamen_registrado", etiqueta: "Dictamen registrado" },
    { codigo: "cambio_autorizado", etiqueta: "Cambio autorizado" },
    { codigo: "desenlace_registrado", etiqueta: "Desenlace registrado" },
    { codigo: "devolucion_fallida", etiqueta: "No se pudo devolver" },
    { codigo: "folio_entregado", etiqueta: "Folio entregado" },
    { codigo: "folio_cerrado", etiqueta: "Folio cerrado" },
    { codigo: "folio_cancelado", etiqueta: "Folio cancelado" },
    { codigo: "evidencia_adjuntada", etiqueta: "Evidencia adjuntada" },
    { codigo: "correccion", etiqueta: "Corrección" },
    { codigo: "nota", etiqueta: "Nota" },
  ];

  return {
    etapas: etapasDetalle.map((e) => e.codigo),
    ubicaciones: ubicacionesDetalle.map((u) => u.codigo),
    estados: estadosDetalle.map((e) => e.codigo),
    tipos_evento: tiposEventoDetalle.map((t) => t.codigo),
    transiciones: [],
    rutas: [
      { codigo: "proveedor", etiqueta: "Proveedor" },
      { codigo: "taller", etiqueta: "Taller" },
    ],
    dictamenes: [
      { codigo: "aceptada", etiqueta: "Aceptada" },
      { codigo: "rechazada", etiqueta: "Rechazada" },
      { codigo: "sin_falla", etiqueta: "Sin falla" },
    ],
    roles_decisor: [
      { codigo: "oficina", etiqueta: "Oficina" },
      { codigo: "tecnica", etiqueta: "Técnica" },
      { codigo: "carpinteria", etiqueta: "Carpintería" },
    ],
    desenlaces: [
      { codigo: "reparado", etiqueta: "Reparado", registrable: false },
      { codigo: "reemplazado", etiqueta: "Reemplazado", registrable: false },
      { codigo: "devuelto", etiqueta: "Devuelto", registrable: false },
      { codigo: "segunda_mano", etiqueta: "Segunda mano", registrable: true },
      { codigo: "desarmado", etiqueta: "Desarmado", registrable: true },
      { codigo: "merma", etiqueta: "Merma", registrable: true },
    ],
    etapas_detalle: etapasDetalle,
    ubicaciones_detalle: ubicacionesDetalle,
    estados_detalle: estadosDetalle,
    tipos_evento_detalle: tiposEventoDetalle,
    origenes: [
      { codigo: "cliente", etiqueta: "Cliente" },
      { codigo: "piso", etiqueta: "Piso" },
    ],
    estados_cuenta: [
      { codigo: "liquidada", etiqueta: "Liquidada" },
      { codigo: "saldo_pendiente", etiqueta: "Saldo pendiente" },
    ],
    roles_articulo: [
      { codigo: "original", etiqueta: "Original" },
      { codigo: "reemplazo", etiqueta: "Reemplazo" },
    ],
    auditorias_gps: [
      { codigo: "sin_desvio", etiqueta: "Sin desvío" },
      { codigo: "con_desvio", etiqueta: "Con desvío" },
      { codigo: "no_aplica", etiqueta: "No aplica" },
    ],
    tipos_imagen: [
      { codigo: "evidencia", etiqueta: "Evidencia" },
      { codigo: "firma", etiqueta: "Firma" },
    ],
    ...overrides,
  };
}

type Respuesta<T> = T | (() => Promise<T>);

async function resolver<T>(fuente: Respuesta<T>): Promise<T> {
  return typeof fuente === "function"
    ? (fuente as () => Promise<T>)()
    : fuente;
}

export class FakeGarantiasPort implements GarantiasPort {
  listarResponse: Respuesta<PaginaGarantias> = makeFakePaginaGarantias();
  obtenerResponse: Respuesta<DetalleGarantia> = makeFakeDetalleGarantia();
  obtenerCatalogosResponse: Respuesta<CatalogosGarantias> =
    makeFakeCatalogosGarantias();
  obtenerPermisosResponse: Respuesta<readonly string[]> = [
    "garantias:leer",
  ];
  descargarImagenResponse: Respuesta<Blob> = new Blob(["img"], {
    type: "image/png",
  });
  agregarArticuloResponse: Respuesta<unknown> = { ok: true };
  avanzarArticuloResponse: Respuesta<unknown> = { ok: true };
  ejecutarComandoArticuloResponse: Respuesta<unknown> = { ok: true };
  ejecutarComandoFolioResponse: Respuesta<unknown> = { ok: true };

  throwOnNext: Partial<Record<keyof GarantiasPort, unknown>> = {};
  private readonly throwQueue: Partial<
    Record<keyof GarantiasPort, unknown[]>
  > = {};

  queueError(metodo: keyof GarantiasPort, ...errores: unknown[]): void {
    const cola = this.throwQueue[metodo] ?? [];
    cola.push(...errores);
    this.throwQueue[metodo] = cola;
  }

  listarCalls: Array<{
    filtros: FiltrosGarantias;
    pagina: PaginaSolicitada;
    signal?: AbortSignal;
  }> = [];
  obtenerCalls: Array<{ id: string; signal?: AbortSignal }> = [];
  obtenerCatalogosCalls: Array<{ signal?: AbortSignal }> = [];
  obtenerPermisosCalls: Array<{ signal?: AbortSignal }> = [];
  descargarImagenCalls: Array<{
    garantiaId: string;
    eventoId: string;
    imagenId: string;
    signal?: AbortSignal;
  }> = [];
  agregarArticuloCalls: Array<{
    garantiaId: string;
    solicitud: SolicitudAgregarArticulo;
    identidad: IdentidadComando;
    signal?: AbortSignal;
  }> = [];
  avanzarArticuloCalls: Array<{
    garantiaId: string;
    articuloId: string;
    solicitud: SolicitudAvanzarArticulo;
    identidad: IdentidadComando;
    signal?: AbortSignal;
  }> = [];
  ejecutarComandoArticuloCalls: Array<{
    garantiaId: string;
    articuloId: string;
    comando: SolicitudComandoArticulo;
    identidad: IdentidadComando;
    signal?: AbortSignal;
  }> = [];
  ejecutarComandoFolioCalls: Array<{
    garantiaId: string;
    comando: SolicitudComandoFolio;
    identidad: IdentidadComando;
    signal?: AbortSignal;
  }> = [];

  private consumirError(metodo: keyof GarantiasPort): void {
    const cola = this.throwQueue[metodo];
    if (cola && cola.length > 0) {
      throw cola.shift();
    }
    const err = this.throwOnNext[metodo];
    if (err !== undefined) {
      delete this.throwOnNext[metodo];
      throw err;
    }
  }

  async listar(
    filtros: FiltrosGarantias,
    pagina: PaginaSolicitada,
    signal?: AbortSignal,
  ): Promise<PaginaGarantias> {
    this.listarCalls.push({ filtros, pagina, signal });
    this.consumirError("listar");
    return resolver(this.listarResponse);
  }

  async obtener(id: string, signal?: AbortSignal): Promise<DetalleGarantia> {
    this.obtenerCalls.push({ id, signal });
    this.consumirError("obtener");
    return resolver(this.obtenerResponse);
  }

  async obtenerCatalogos(signal?: AbortSignal): Promise<CatalogosGarantias> {
    this.obtenerCatalogosCalls.push({ signal });
    this.consumirError("obtenerCatalogos");
    return resolver(this.obtenerCatalogosResponse);
  }

  async obtenerPermisos(signal?: AbortSignal): Promise<readonly string[]> {
    this.obtenerPermisosCalls.push({ signal });
    this.consumirError("obtenerPermisos");
    return resolver(this.obtenerPermisosResponse);
  }

  async descargarImagen(
    garantiaId: string,
    eventoId: string,
    imagenId: string,
    signal?: AbortSignal,
  ): Promise<Blob> {
    this.descargarImagenCalls.push({
      garantiaId,
      eventoId,
      imagenId,
      signal,
    });
    this.consumirError("descargarImagen");
    return resolver(this.descargarImagenResponse);
  }

  async agregarArticulo(
    garantiaId: string,
    solicitud: SolicitudAgregarArticulo,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<unknown> {
    this.agregarArticuloCalls.push({
      garantiaId,
      solicitud,
      identidad,
      signal,
    });
    this.consumirError("agregarArticulo");
    return resolver(this.agregarArticuloResponse);
  }

  async avanzarArticulo(
    garantiaId: string,
    articuloId: string,
    solicitud: SolicitudAvanzarArticulo,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<unknown> {
    this.avanzarArticuloCalls.push({
      garantiaId,
      articuloId,
      solicitud,
      identidad,
      signal,
    });
    this.consumirError("avanzarArticulo");
    return resolver(this.avanzarArticuloResponse);
  }

  async ejecutarComandoArticulo(
    garantiaId: string,
    articuloId: string,
    comando: SolicitudComandoArticulo,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<unknown> {
    this.ejecutarComandoArticuloCalls.push({
      garantiaId,
      articuloId,
      comando,
      identidad,
      signal,
    });
    this.consumirError("ejecutarComandoArticulo");
    return resolver(this.ejecutarComandoArticuloResponse);
  }

  async ejecutarComandoFolio(
    garantiaId: string,
    comando: SolicitudComandoFolio,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<unknown> {
    this.ejecutarComandoFolioCalls.push({
      garantiaId,
      comando,
      identidad,
      signal,
    });
    this.consumirError("ejecutarComandoFolio");
    return resolver(this.ejecutarComandoFolioResponse);
  }
}

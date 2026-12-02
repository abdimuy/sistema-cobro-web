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
  return {
    etapas: ["registrado", "en_revision"],
    ubicaciones: ["taller", "proveedor"],
    estados: ["abierto", "en_proceso", "cerrado"],
    tipos_evento: ["apertura", "diagnostico"],
    transiciones: [],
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
  entregarGarantiaResponse: Respuesta<unknown> = { ok: true };

  throwOnNext: Partial<Record<keyof GarantiasPort, unknown>> = {};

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
  entregarGarantiaCalls: Array<{
    garantiaId: string;
    firma: File;
    gpsLat: number;
    gpsLon: number;
    identidad: IdentidadComando;
    signal?: AbortSignal;
  }> = [];

  private consumirError(metodo: keyof GarantiasPort): void {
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

  async entregarGarantia(
    garantiaId: string,
    firma: File,
    gpsLat: number,
    gpsLon: number,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<unknown> {
    this.entregarGarantiaCalls.push({
      garantiaId,
      firma,
      gpsLat,
      gpsLon,
      identidad,
      signal,
    });
    this.consumirError("entregarGarantia");
    return resolver(this.entregarGarantiaResponse);
  }
}

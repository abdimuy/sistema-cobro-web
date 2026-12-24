import type { GarantiaAbierta, IdentidadComando, SolicitudAbrirGarantia, SolicitudComandoArticulo, SolicitudComandoFolio, SolicitudAgregarArticulo, SolicitudAvanzarArticulo } from "../../domain/comandos";
import type { CatalogosGarantias } from "../../domain/catalogos";
import type {
  ContadoresGarantias,
  DetalleGarantia,
  FiltrosContadoresGarantias,
  FiltrosGarantias,
  PaginaGarantias,
  VentasDeClienteGarantia,
} from "../../domain/garantia";

export interface PaginaSolicitada {
  readonly cursor?: string;
  readonly limit: number;
}

export interface GarantiasPort {
  abrirGarantia(
    solicitud: SolicitudAbrirGarantia,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<GarantiaAbierta>;

  agregarArticulo(
    garantiaId: string,
    solicitud: SolicitudAgregarArticulo,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<unknown>;

  avanzarArticulo(
    garantiaId: string,
    articuloId: string,
    solicitud: SolicitudAvanzarArticulo,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<unknown>;

  ejecutarComandoFolio(
    garantiaId: string,
    comando: SolicitudComandoFolio,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<unknown>;

  ejecutarComandoArticulo(
    garantiaId: string,
    articuloId: string,
    comando: SolicitudComandoArticulo,
    identidad: IdentidadComando,
    signal?: AbortSignal,
  ): Promise<unknown>;

  obtenerCatalogos(signal?: AbortSignal): Promise<CatalogosGarantias>;

  obtenerPermisos(signal?: AbortSignal): Promise<readonly string[]>;

  listar(
    filtros: FiltrosGarantias,
    pagina: PaginaSolicitada,
    signal?: AbortSignal,
  ): Promise<PaginaGarantias>;

  obtenerContadores(
    filtros?: FiltrosContadoresGarantias,
    signal?: AbortSignal,
  ): Promise<ContadoresGarantias>;

  obtener(
    id: string,
    signal?: AbortSignal,
  ): Promise<DetalleGarantia>;

  listarVentasCliente(
    clienteId: number,
    opciones?: { readonly folio?: string },
    signal?: AbortSignal,
  ): Promise<VentasDeClienteGarantia>;

  descargarImagen(
    garantiaId: string,
    eventoId: string,
    imagenId: string,
    signal?: AbortSignal,
  ): Promise<Blob>;
}

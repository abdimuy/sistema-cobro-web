import type { CatalogosGarantias } from "../../domain/catalogos";
import type {
  DetalleGarantia,
  FiltrosGarantias,
  PaginaGarantias,
} from "../../domain/garantia";
import type {
  GarantiasPort,
  PaginaSolicitada,
} from "../ports/GarantiasPort";

// Casos de uso de solo lectura para Garantías de oficina.
// Mantienen a la capa de presentación desacoplada de infraestructura.

export function listarGarantias(
  port: GarantiasPort,
  filtros: FiltrosGarantias,
  pagina: PaginaSolicitada,
  signal?: AbortSignal,
): Promise<PaginaGarantias> {
  return port.listar(filtros, pagina, signal);
}

export function obtenerDetalleGarantia(
  port: GarantiasPort,
  id: string,
  signal?: AbortSignal,
): Promise<DetalleGarantia> {
  return port.obtener(id, signal);
}

export function obtenerCatalogosGarantias(
  port: GarantiasPort,
  signal?: AbortSignal,
): Promise<CatalogosGarantias> {
  return port.obtenerCatalogos(signal);
}

export function obtenerPermisosGarantias(
  port: GarantiasPort,
  signal?: AbortSignal,
): Promise<readonly string[]> {
  return port.obtenerPermisos(signal);
}

export function descargarImagenGarantia(
  port: GarantiasPort,
  garantiaId: string,
  eventoId: string,
  imagenId: string,
  signal?: AbortSignal,
): Promise<Blob> {
  return port.descargarImagen(garantiaId, eventoId, imagenId, signal);
}

import type { CatalogosGarantias } from "../../domain/catalogos";
import { DomainError } from "../../domain/errors";
import type {
  ContadoresGarantias,
  DetalleGarantia,
  FiltrosContadoresGarantias,
  FiltrosGarantias,
  PaginaGarantias,
  VentasDeClienteGarantia,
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

export function obtenerContadoresGarantias(
  port: GarantiasPort,
  filtros: FiltrosContadoresGarantias = {},
  signal?: AbortSignal,
): Promise<ContadoresGarantias> {
  return port.obtenerContadores(filtros, signal);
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

export async function descargarImagenGarantia(
  port: GarantiasPort,
  garantiaId: string,
  eventoId: string,
  imagenId: string,
  signal?: AbortSignal,
): Promise<Blob> {
  const blob = await port.descargarImagen(
    garantiaId,
    eventoId,
    imagenId,
    signal,
  );
  if (!blob.type.startsWith("image/")) {
    throw new DomainError(
      "imagen_invalida",
      "El archivo recibido no es una imagen.",
    );
  }
  return blob;
}

export function listarVentasClienteGarantia(
  port: GarantiasPort,
  clienteId: number,
  opciones?: { readonly folio?: string },
  signal?: AbortSignal,
): Promise<VentasDeClienteGarantia> {
  return port.listarVentasCliente(clienteId, opciones, signal);
}

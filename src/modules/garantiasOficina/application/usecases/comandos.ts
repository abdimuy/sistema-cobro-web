import type {
  GarantiaAbierta,
  IdentidadComando,
  SolicitudAbrirGarantia,
  SolicitudAgregarArticulo,
  SolicitudAvanzarArticulo,
  SolicitudComandoArticulo,
  SolicitudComandoFolio,
} from "../../domain/comandos";
import type { GarantiasPort } from "../ports/GarantiasPort";

// Casos de uso de comandos para Garantías de oficina.

export function agregarArticuloGarantia(
  port: GarantiasPort,
  garantiaId: string,
  solicitud: SolicitudAgregarArticulo,
  identidad: IdentidadComando,
  signal?: AbortSignal,
): Promise<unknown> {
  return port.agregarArticulo(garantiaId, solicitud, identidad, signal);
}

export function avanzarArticuloGarantia(
  port: GarantiasPort,
  garantiaId: string,
  articuloId: string,
  solicitud: SolicitudAvanzarArticulo,
  identidad: IdentidadComando,
  signal?: AbortSignal,
): Promise<unknown> {
  return port.avanzarArticulo(
    garantiaId,
    articuloId,
    solicitud,
    identidad,
    signal,
  );
}

export function ejecutarComandoArticuloGarantia(
  port: GarantiasPort,
  garantiaId: string,
  articuloId: string,
  comando: SolicitudComandoArticulo,
  identidad: IdentidadComando,
  signal?: AbortSignal,
): Promise<unknown> {
  return port.ejecutarComandoArticulo(
    garantiaId,
    articuloId,
    comando,
    identidad,
    signal,
  );
}

export function ejecutarComandoFolioGarantia(
  port: GarantiasPort,
  garantiaId: string,
  comando: SolicitudComandoFolio,
  identidad: IdentidadComando,
  signal?: AbortSignal,
): Promise<unknown> {
  return port.ejecutarComandoFolio(garantiaId, comando, identidad, signal);
}

export function vincularVentaGarantia(
  port: GarantiasPort,
  garantiaId: string,
  ventaId: number,
  identidad: IdentidadComando,
  signal?: AbortSignal,
): Promise<unknown> {
  return port.ejecutarComandoFolio(
    garantiaId,
    { tipo: "vincular-venta", venta_id: ventaId },
    identidad,
    signal,
  );
}

export function abrirGarantia(
  port: GarantiasPort,
  solicitud: SolicitudAbrirGarantia,
  identidad: IdentidadComando,
  signal?: AbortSignal,
): Promise<GarantiaAbierta> {
  return port.abrirGarantia(solicitud, identidad, signal);
}

/**
 * Distancia legible: metros enteros hasta 1000 m; desde ahí, km con 1 decimal.
 * El servidor entrega metros sin redondear (p. ej. 767.2449938474358).
 */
export function formatearDistanciaGarantia(metros: number): string {
  if (!Number.isFinite(metros)) return "";
  const redondeados = Math.round(metros);
  if (redondeados < 1000) return `${redondeados} m`;
  return `${(metros / 1000).toLocaleString("es-MX", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} km`;
}

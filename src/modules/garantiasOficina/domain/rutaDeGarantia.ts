/** Parámetro de la dirección que abre el detalle de una garantía al cargar la pantalla. */
export const PARAM_GARANTIA = "garantia";

/** Dirección que abre la lista de garantías con el detalle de [id] abierto (para otra ventana). */
export function rutaDeGarantia(id: string): string {
  return `/garantias?${PARAM_GARANTIA}=${encodeURIComponent(id)}`;
}

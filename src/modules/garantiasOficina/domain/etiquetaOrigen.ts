// Cómo se le dice al origen de una garantía en pantalla. El catálogo del
// servidor dice "Cliente" y "Piso"; en la oficina se habla del mueble.
const LARGAS: Record<string, string> = {
  cliente: "Mueble de un cliente",
  piso: "Mueble de la tienda",
};

// Para donde no cabe la frase completa (filtro rápido, columna de la tabla).
const CORTAS: Record<string, string> = {
  cliente: "De un cliente",
  piso: "De la tienda",
};

export function etiquetaOrigenGarantia(
  codigo: string,
  respaldo: string,
  { corta = false }: { readonly corta?: boolean } = {},
): string {
  return (corta ? CORTAS : LARGAS)[codigo] ?? respaldo;
}

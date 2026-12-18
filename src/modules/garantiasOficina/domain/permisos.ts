import type { TipoComandoArticulo } from "./comandos";
import type { Garantia } from "./garantia";

export type PermisoGarantia =
  | "garantias:leer"
  | "garantias:crear"
  | "garantias:actualizar"
  | "garantias:autorizar"
  | "garantias:cerrar";

const PERMISOS_COMANDO: Record<TipoComandoArticulo, PermisoGarantia> = {
  diagnostico: "garantias:actualizar",
  dictamen: "garantias:actualizar",
  mover: "garantias:actualizar",
  "cambio-fisico": "garantias:autorizar",
  "no-devuelto": "garantias:autorizar",
  desenlace: "garantias:autorizar",
};

export function puedeEjecutarComando(
  permisos: readonly string[],
  comando: TipoComandoArticulo,
): boolean {
  return permisos.includes(PERMISOS_COMANDO[comando]);
}

export function puedeLeerGarantias(
  permisos: readonly string[],
): boolean {
  return permisos.includes("garantias:leer");
}

export function puedeListoEntrega(
  permisos: readonly string[],
): boolean {
  return permisos.includes("garantias:actualizar");
}

export function puedeCerrarGarantia(
  permisos: readonly string[],
): boolean {
  return permisos.includes("garantias:cerrar");
}

export function tieneArticuloFueraDelTaller(
  garantia: Pick<Garantia, "articulos">,
): boolean {
  return garantia.articulos.some(
    (articulo) =>
      articulo.ubicacion === "proveedor" ||
      articulo.ubicacion === "en_transito",
  );
}

export function puedeCancelarGarantia(
  garantia: Pick<Garantia, "estado" | "articulos">,
  permisos: readonly string[],
): boolean {
  return (
    puedeCerrarGarantia(permisos) &&
    (garantia.estado === "abierto" || garantia.estado === "en_proceso") &&
    !tieneArticuloFueraDelTaller(garantia)
  );
}

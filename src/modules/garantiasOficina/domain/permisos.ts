import type { TipoComandoArticulo } from "./comandos";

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

export function puedeVincularVenta(
  permisos: readonly string[],
): boolean {
  return (
    permisos.includes("garantias:crear") && permisos.includes("clientes:leer")
  );
}

export function puedeAbrirGarantia(
  permisos: readonly string[],
): boolean {
  return permisos.includes("garantias:crear");
}

/** El mueble de un cliente también pide `clientes:leer` (ventas y domicilio). */
export function puedeAbrirGarantiaDeCliente(
  permisos: readonly string[],
): boolean {
  return puedeVincularVenta(permisos);
}

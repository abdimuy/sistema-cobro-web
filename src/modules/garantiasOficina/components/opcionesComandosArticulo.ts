export const RUTAS_DIAGNOSTICO = ["proveedor", "taller"] as const;
export const DICTAMENES_ARTICULO = [
  "aceptada",
  "rechazada",
  "sin_falla",
] as const;
export const DESENLACES_ARTICULO = [
  "reparado",
  "reemplazado",
  "devuelto",
  "segunda_mano",
  "desarmado",
  "merma",
] as const;
export const ROLES_DECISOR_ARTICULO = [
  "oficina",
  "tecnica",
  "carpinteria",
] as const;

export type RutaDiagnostico = (typeof RUTAS_DIAGNOSTICO)[number];
export type DictamenOpcion = (typeof DICTAMENES_ARTICULO)[number];
export type DesenlaceOpcion = (typeof DESENLACES_ARTICULO)[number];
export type RolDecisor = (typeof ROLES_DECISOR_ARTICULO)[number];

export interface OpcionesComandosArticulo {
  readonly rutas: readonly RutaDiagnostico[];
  readonly dictamenes: readonly DictamenOpcion[];
  readonly desenlaces: readonly DesenlaceOpcion[];
  readonly rolesDecisor: readonly RolDecisor[];
}

// Punto único de acceso para las listas de comandos de artículo; se conectará
// directamente a GET /v2/garantias/catalogos en cuanto el API las exponga.
export function obtenerOpcionesComandosArticulo(): OpcionesComandosArticulo {
  return {
    rutas: RUTAS_DIAGNOSTICO,
    dictamenes: DICTAMENES_ARTICULO,
    desenlaces: DESENLACES_ARTICULO,
    rolesDecisor: ROLES_DECISOR_ARTICULO,
  };
}

import {
  obtenerDesenlacesRegistrables,
  obtenerUbicacionesManuales,
  type CatalogosGarantias,
  type OpcionCatalogo,
  type OpcionDesenlace,
} from "../domain/catalogos";

export interface FuenteOpcionesComandosArticulo {
  readonly rutas: readonly OpcionCatalogo[];
  readonly dictamenes: readonly OpcionCatalogo[];
  readonly desenlacesRegistrables: readonly OpcionDesenlace[];
  readonly rolesDecisor: readonly OpcionCatalogo[];
  readonly ubicacionesManuales?: readonly OpcionCatalogo[];
}

export interface OpcionesComandosArticulo {
  readonly rutas: readonly OpcionCatalogo[];
  readonly dictamenes: readonly OpcionCatalogo[];
  readonly desenlaces: readonly OpcionDesenlace[];
  readonly rolesDecisor: readonly OpcionCatalogo[];
  readonly ubicacionesManuales: readonly OpcionCatalogo[];
}

const OPCIONES_VACIAS: OpcionesComandosArticulo = {
  rutas: [],
  dictamenes: [],
  desenlaces: [],
  rolesDecisor: [],
  ubicacionesManuales: [],
};

/**
 * Construye las listas de comandos de artículo a partir del catálogo o contexto,
 * asegurando que los desenlaces ofrecidos sean únicamente registrables.
 */
export function obtenerOpcionesComandosArticulo(
  fuente: FuenteOpcionesComandosArticulo | CatalogosGarantias | null,
): OpcionesComandosArticulo {
  if (!fuente) {
    return OPCIONES_VACIAS;
  }

  if ("desenlacesRegistrables" in fuente) {
    return {
      rutas: fuente.rutas,
      dictamenes: fuente.dictamenes,
      desenlaces: fuente.desenlacesRegistrables.filter((d) => d.registrable),
      rolesDecisor: fuente.rolesDecisor,
      ubicacionesManuales: fuente.ubicacionesManuales ?? [],
    };
  }

  return {
    rutas: fuente.rutas,
    dictamenes: fuente.dictamenes,
    desenlaces: obtenerDesenlacesRegistrables(fuente),
    rolesDecisor: fuente.roles_decisor,
    ubicacionesManuales: obtenerUbicacionesManuales(fuente),
  };
}

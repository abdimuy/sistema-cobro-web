import { useContext } from "react";
import { GarantiasContext, type ValorGarantiasContext } from "./contextos";

export type CatalogosGarantiasContextValue = Pick<
  ValorGarantiasContext,
  | "catalogos"
  | "etiqueta"
  | "rutas"
  | "dictamenes"
  | "desenlacesRegistrables"
  | "rolesDecisor"
>;

export function useCatalogosGarantiasContext(): CatalogosGarantiasContextValue {
  const ctx = useContext(GarantiasContext);
  if (!ctx) {
    throw new Error(
      "useCatalogosGarantiasContext: falta <GarantiasProvider> — envuelve el árbol en la entrada del módulo",
    );
  }
  return {
    catalogos: ctx.catalogos,
    etiqueta: ctx.etiqueta,
    rutas: ctx.rutas,
    dictamenes: ctx.dictamenes,
    desenlacesRegistrables: ctx.desenlacesRegistrables,
    rolesDecisor: ctx.rolesDecisor,
  };
}

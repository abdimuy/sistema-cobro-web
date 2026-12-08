import { createContext } from "react";
import type { GarantiasPort } from "../../application/ports/GarantiasPort";
import type {
  CatalogosGarantias,
  ClaveCatalogoEtiquetas,
  OpcionCatalogo,
  OpcionDesenlace,
} from "../../domain/catalogos";

export interface ValorGarantiasContext {
  readonly port: GarantiasPort;
  readonly catalogos: CatalogosGarantias | null;
  readonly establecerCatalogos: (catalogos: CatalogosGarantias | null) => void;
  readonly etiqueta: (categoria: ClaveCatalogoEtiquetas, codigo: string) => string;
  readonly rutas: readonly OpcionCatalogo[];
  readonly dictamenes: readonly OpcionCatalogo[];
  readonly desenlacesRegistrables: readonly OpcionDesenlace[];
  readonly rolesDecisor: readonly OpcionCatalogo[];
}

export const GarantiasContext = createContext<ValorGarantiasContext | null>(
  null,
);

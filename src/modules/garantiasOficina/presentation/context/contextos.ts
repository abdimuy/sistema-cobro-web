import { createContext } from "react";
import type { GarantiasPort } from "../../application/ports/GarantiasPort";
import type {
  CatalogosGarantias,
  ClaveCatalogoEtiquetas,
  OpcionCatalogo,
  OpcionDesenlace,
} from "../../domain/catalogos";

export interface ReporteEstadoCatalogos {
  readonly cargando: boolean;
  readonly error: string | null;
  readonly reintentar: () => void;
}

export interface ValorGarantiasContext {
  readonly port: GarantiasPort;
  readonly catalogos: CatalogosGarantias | null;
  readonly cargandoCatalogos: boolean;
  readonly errorCatalogos: string | null;
  readonly catalogosListos: boolean;
  readonly catalogosGestionados: boolean;
  readonly reintentarCatalogos: () => void;
  readonly establecerCatalogos: (catalogos: CatalogosGarantias | null) => void;
  readonly reportarEstadoCatalogos: (estado: ReporteEstadoCatalogos) => void;
  readonly etiqueta: (categoria: ClaveCatalogoEtiquetas, codigo: string) => string;
  readonly rutas: readonly OpcionCatalogo[];
  readonly dictamenes: readonly OpcionCatalogo[];
  readonly desenlacesRegistrables: readonly OpcionDesenlace[];
  readonly rolesDecisor: readonly OpcionCatalogo[];
  readonly ubicacionesManuales: readonly OpcionCatalogo[];
}

export const GarantiasContext = createContext<ValorGarantiasContext | null>(
  null,
);

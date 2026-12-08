import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { GarantiasPort } from "../../application/ports/GarantiasPort";
import {
  obtenerDesenlacesRegistrables,
  obtenerEtiquetaCatalogo,
  type CatalogosGarantias,
  type ClaveCatalogoEtiquetas,
} from "../../domain/catalogos";
import { GarantiasContext } from "./contextos";

// GarantiasProvider entrega el puerto y el catálogo compartido al subárbol de Garantías de oficina.
// GarantiasContainer inyecta el adaptador HTTP en producción; las pruebas, FakeGarantiasPort.
export function GarantiasProvider({
  port,
  catalogosIniciales = null,
  children,
}: {
  port: GarantiasPort;
  catalogosIniciales?: CatalogosGarantias | null;
  children: ReactNode;
}) {
  const [catalogos, setCatalogos] = useState<CatalogosGarantias | null>(
    catalogosIniciales,
  );

  const etiqueta = useCallback(
    (categoria: ClaveCatalogoEtiquetas, codigo: string) =>
      obtenerEtiquetaCatalogo(catalogos, categoria, codigo),
    [catalogos],
  );

  const rutas = useMemo(() => catalogos?.rutas ?? [], [catalogos]);
  const dictamenes = useMemo(() => catalogos?.dictamenes ?? [], [catalogos]);
  const desenlacesRegistrables = useMemo(
    () => obtenerDesenlacesRegistrables(catalogos),
    [catalogos],
  );
  const rolesDecisor = useMemo(
    () => catalogos?.roles_decisor ?? [],
    [catalogos],
  );

  const valor = useMemo(
    () => ({
      port,
      catalogos,
      establecerCatalogos: setCatalogos,
      etiqueta,
      rutas,
      dictamenes,
      desenlacesRegistrables,
      rolesDecisor,
    }),
    [
      port,
      catalogos,
      etiqueta,
      rutas,
      dictamenes,
      desenlacesRegistrables,
      rolesDecisor,
    ],
  );

  return (
    <GarantiasContext.Provider value={valor}>
      {children}
    </GarantiasContext.Provider>
  );
}

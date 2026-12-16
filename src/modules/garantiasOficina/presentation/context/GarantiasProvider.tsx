import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { GarantiasPort } from "../../application/ports/GarantiasPort";
import {
  obtenerDesenlacesRegistrables,
  obtenerEtiquetaCatalogo,
  obtenerUbicacionesManuales,
  type CatalogosGarantias,
  type ClaveCatalogoEtiquetas,
} from "../../domain/catalogos";
import { GarantiasContext, type ReporteEstadoCatalogos } from "./contextos";

const REINTENTO_VACIO = () => {};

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
  const [estadoCatalogos, setEstadoCatalogos] = useState<{
    gestionados: boolean;
    cargando: boolean;
    error: string | null;
    reintentar: () => void;
  }>({
    gestionados: false,
    cargando: false,
    error: null,
    reintentar: REINTENTO_VACIO,
  });

  const reportarEstadoCatalogos = useCallback(
    (siguiente: ReporteEstadoCatalogos) => {
      setEstadoCatalogos((prev) => {
        if (
          prev.gestionados &&
          prev.cargando === siguiente.cargando &&
          prev.error === siguiente.error &&
          prev.reintentar === siguiente.reintentar
        ) {
          return prev;
        }
        return {
          gestionados: true,
          cargando: siguiente.cargando,
          error: siguiente.error,
          reintentar: siguiente.reintentar,
        };
      });
    },
    [],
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
  const ubicacionesManuales = useMemo(
    () => obtenerUbicacionesManuales(catalogos),
    [catalogos],
  );

  const catalogosListos =
    catalogos !== null &&
    !estadoCatalogos.cargando &&
    estadoCatalogos.error === null;

  const valor = useMemo(
    () => ({
      port,
      catalogos,
      cargandoCatalogos: estadoCatalogos.cargando,
      errorCatalogos: estadoCatalogos.error,
      catalogosListos,
      catalogosGestionados: estadoCatalogos.gestionados,
      reintentarCatalogos: estadoCatalogos.reintentar,
      establecerCatalogos: setCatalogos,
      reportarEstadoCatalogos,
      etiqueta,
      rutas,
      dictamenes,
      desenlacesRegistrables,
      rolesDecisor,
      ubicacionesManuales,
    }),
    [
      port,
      catalogos,
      estadoCatalogos,
      catalogosListos,
      reportarEstadoCatalogos,
      etiqueta,
      rutas,
      dictamenes,
      desenlacesRegistrables,
      rolesDecisor,
      ubicacionesManuales,
    ],
  );

  return (
    <GarantiasContext.Provider value={valor}>
      {children}
    </GarantiasContext.Provider>
  );
}

import { useCallback, useContext, useEffect, useState } from "react";
import { obtenerCatalogosGarantias } from "../../application/usecases/consultas";
import type { CatalogosGarantias } from "../../domain/catalogos";
import { mensajeErrorGarantias } from "../../infrastructure/mappers/errorMapper";
import { GarantiasContext } from "../context/contextos";
import { useGarantiasPort } from "../context/useGarantiasPort";

export function useCatalogosGarantias() {
  const port = useGarantiasPort();
  const ctx = useContext(GarantiasContext);
  const establecerCatalogos = ctx?.establecerCatalogos;
  const reportarEstadoCatalogos = ctx?.reportarEstadoCatalogos;
  const [catalogos, setCatalogos] = useState<CatalogosGarantias | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  const reintentar = useCallback(() => {
    setIntento((n) => n + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setError(null);
    reportarEstadoCatalogos?.({ cargando: true, error: null, reintentar });

    void obtenerCatalogosGarantias(port, controller.signal)
      .then((resultado) => {
        if (!controller.signal.aborted) {
          setCatalogos(resultado);
          establecerCatalogos?.(resultado);
          setError(null);
          reportarEstadoCatalogos?.({
            cargando: false,
            error: null,
            reintentar,
          });
        }
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted) {
          const mensaje = mensajeErrorGarantias(e);
          setCatalogos(null);
          establecerCatalogos?.(null);
          setError(mensaje);
          reportarEstadoCatalogos?.({
            cargando: false,
            error: mensaje,
            reintentar,
          });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      });

    return () => controller.abort();
  }, [port, intento, establecerCatalogos, reportarEstadoCatalogos, reintentar]);

  return { catalogos, cargando, error, reintentar };
}

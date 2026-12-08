import { useContext, useEffect, useState } from "react";
import { obtenerCatalogosGarantias } from "../../application/usecases/consultas";
import type { CatalogosGarantias } from "../../domain/catalogos";
import { mensajeErrorGarantias } from "../../infrastructure/mappers/errorMapper";
import { GarantiasContext } from "../context/contextos";
import { useGarantiasPort } from "../context/useGarantiasPort";

export function useCatalogosGarantias() {
  const port = useGarantiasPort();
  const ctx = useContext(GarantiasContext);
  const establecerCatalogos = ctx?.establecerCatalogos;
  const [catalogos, setCatalogos] = useState<CatalogosGarantias | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    void obtenerCatalogosGarantias(port, controller.signal)
      .then((resultado) => {
        if (!controller.signal.aborted) {
          setCatalogos(resultado);
          establecerCatalogos?.(resultado);
        }
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted) {
          setError(mensajeErrorGarantias(e));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      });

    return () => controller.abort();
  }, [port, establecerCatalogos]);

  return { catalogos, cargando, error };
}

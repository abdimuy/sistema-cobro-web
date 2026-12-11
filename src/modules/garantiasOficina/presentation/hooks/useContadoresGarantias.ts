import { useContext, useEffect, useState } from "react";
import { obtenerContadoresGarantias } from "../../application/usecases/consultas";
import type {
  ContadoresGarantias,
  FiltrosContadoresGarantias,
} from "../../domain/garantia";
import { mensajeErrorGarantias } from "../../infrastructure/mappers/errorMapper";
import { GarantiasContext } from "../context/contextos";
import { useGarantiasPort } from "../context/useGarantiasPort";

export function useContadoresGarantias(
  filtros: FiltrosContadoresGarantias = {},
  revision = 0,
) {
  const port = useGarantiasPort();
  const ctx = useContext(GarantiasContext);
  const [contadores, setContadores] = useState<ContadoresGarantias | null>(
    null,
  );
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { q, origen, cliente_id, mios } = filtros;

  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setError(null);

    void obtenerContadoresGarantias(
      port,
      { q, origen, cliente_id, mios },
      controller.signal,
    )
      .then((resultado) => {
        if (!controller.signal.aborted) setContadores(resultado);
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted) setError(mensajeErrorGarantias(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargando(false);
      });

    return () => controller.abort();
  }, [port, q, origen, cliente_id, mios, revision]);

  if (ctx?.catalogosGestionados && ctx.catalogos === null) {
    if (ctx.errorCatalogos) {
      return { contadores: null, cargando: false, error: ctx.errorCatalogos };
    }
    return { contadores: null, cargando: true, error: null };
  }

  return { contadores, cargando, error };
}

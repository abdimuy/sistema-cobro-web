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

  const {
    q,
    estado,
    origen,
    cliente_id,
    etapa,
    ubicacion,
    desde,
    hasta,
    mios,
  } = filtros;

  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setError(null);

    const filtrosLimpios: FiltrosContadoresGarantias = {
      ...(q !== undefined ? { q } : {}),
      ...(estado !== undefined ? { estado } : {}),
      ...(origen !== undefined ? { origen } : {}),
      ...(cliente_id !== undefined ? { cliente_id } : {}),
      ...(etapa !== undefined ? { etapa } : {}),
      ...(ubicacion !== undefined ? { ubicacion } : {}),
      ...(desde !== undefined ? { desde } : {}),
      ...(hasta !== undefined ? { hasta } : {}),
      ...(mios !== undefined ? { mios } : {}),
    };

    void obtenerContadoresGarantias(port, filtrosLimpios, controller.signal)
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
  }, [
    port,
    q,
    estado,
    origen,
    cliente_id,
    etapa,
    ubicacion,
    desde,
    hasta,
    mios,
    revision,
  ]);

  if (ctx?.catalogosGestionados && ctx.catalogos === null) {
    if (ctx.errorCatalogos) {
      return { contadores: null, cargando: false, error: ctx.errorCatalogos };
    }
    return { contadores: null, cargando: true, error: null };
  }

  return { contadores, cargando, error };
}

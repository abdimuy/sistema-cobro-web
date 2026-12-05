import { useEffect, useState } from "react";
import {
  listarGarantias,
  obtenerDetalleGarantia,
} from "../../application/usecases/consultas";
import type {
  DetalleGarantia,
  FiltrosGarantias,
  PaginaGarantias,
} from "../../domain/garantia";
import { mensajeErrorGarantias } from "../../infrastructure/mappers/errorMapper";
import { useGarantiasPort } from "../context/useGarantiasPort";

export function useBandejaGarantias(
  filtros: FiltrosGarantias,
  cursor?: string,
  revision = 0,
) {
  const port = useGarantiasPort();
  const [pagina, setPagina] = useState<PaginaGarantias | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const {
    estado, origen, cliente_id, etapa, ubicacion, desde, hasta,
  } = filtros;

  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setError(null);
    setPagina(null);

    void listarGarantias(
      port,
      { estado, origen, cliente_id, etapa, ubicacion, desde, hasta },
      { limit: 20, cursor },
      controller.signal,
    ).then((resultado) => {
      if (!controller.signal.aborted) setPagina(resultado);
    }).catch((e: unknown) => {
      if (!controller.signal.aborted) setError(mensajeErrorGarantias(e));
    }).finally(() => {
      if (!controller.signal.aborted) setCargando(false);
    });

    return () => controller.abort();
  }, [port, estado, origen, cliente_id, etapa, ubicacion, desde, hasta, cursor, revision]);

  return { pagina, cargando, error };
}

export function useDetalleGarantia(id: string | null, revision = 0) {
  const port = useGarantiasPort();
  const [detalle, setDetalle] = useState<DetalleGarantia | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setDetalle(null);
      setError(null);
      setCargando(false);
      return;
    }

    const controller = new AbortController();
    setDetalle(null);
    setError(null);
    setCargando(true);

    void obtenerDetalleGarantia(port, id, controller.signal).then((resultado) => {
      if (!controller.signal.aborted) setDetalle(resultado);
    }).catch((e: unknown) => {
      if (!controller.signal.aborted) setError(mensajeErrorGarantias(e));
    }).finally(() => {
      if (!controller.signal.aborted) setCargando(false);
    });

    return () => controller.abort();
  }, [id, port, revision]);

  return { detalle, cargando, error };
}

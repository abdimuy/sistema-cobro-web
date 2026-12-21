import { useContext, useEffect, useRef, useState } from "react";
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
import { GarantiasContext } from "../context/contextos";
import { useGarantiasPort } from "../context/useGarantiasPort";

export function useBandejaGarantias(
  filtros: FiltrosGarantias,
  cursor?: string,
  revision = 0,
) {
  const port = useGarantiasPort();
  const ctx = useContext(GarantiasContext);
  const [pagina, setPagina] = useState<PaginaGarantias | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const revisionPreviaRef = useRef(revision);

  const {
    vista,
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

  const errorCatalogos = ctx?.errorCatalogos ?? null;
  const reintentarCatalogos = ctx?.reintentarCatalogos;

  useEffect(() => {
    if (revisionPreviaRef.current !== revision) {
      revisionPreviaRef.current = revision;
      if (errorCatalogos) {
        reintentarCatalogos?.();
      }
    }
  }, [revision, errorCatalogos, reintentarCatalogos]);

  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setError(null);
    setPagina(null);

    void listarGarantias(
      port,
      {
        vista,
        q,
        estado,
        origen,
        cliente_id,
        etapa,
        ubicacion,
        desde,
        hasta,
        mios,
      },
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
  }, [
    port,
    vista,
    q,
    estado,
    origen,
    cliente_id,
    etapa,
    ubicacion,
    desde,
    hasta,
    mios,
    cursor,
    revision,
  ]);

  // Nunca entregar filas mientras el catálogo está cargando o falló para evitar "Otro estado".
  if (ctx?.catalogosGestionados && ctx.catalogos === null) {
    if (ctx.errorCatalogos) {
      return { pagina: null, cargando: false, error: ctx.errorCatalogos };
    }
    return { pagina: null, cargando: true, error: null };
  }

  return { pagina, cargando, error };
}

export function useDetalleGarantia(id: string | null, revision = 0) {
  const port = useGarantiasPort();
  const [detalle, setDetalle] = useState<DetalleGarantia | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idAnteriorRef = useRef<string | null>(null);

  useEffect(() => {
    if (!id) {
      idAnteriorRef.current = null;
      setDetalle(null);
      setError(null);
      setCargando(false);
      return;
    }

    const controller = new AbortController();
    const cambioDeId = idAnteriorRef.current !== id;
    idAnteriorRef.current = id;
    if (cambioDeId) {
      setDetalle(null);
    }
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

import { useEffect, useState } from "react";
import type { GarantiasPort } from "../../application/ports/GarantiasPort";
import { obtenerDetalleGarantia } from "../../application/usecases/consultas";
import { construirBitacoraFolio } from "../../domain/bitacora";
import type {
  EventoGarantia,
  Garantia,
  HitoBitacoraGarantia,
} from "../../domain/garantia";
import { mensajeErrorGarantias } from "../../infrastructure/mappers/errorMapper";
import { useCatalogosGarantiasContext } from "../context/useCatalogosGarantiasContext";
import { useGarantiasPort } from "../context/useGarantiasPort";

// Caché por instancia del puerto para evitar fugas entre pruebas y refetches al abrir el popover.
const CACHE_EVENTOS_POR_PUERTO = new WeakMap<
  GarantiasPort,
  Map<string, readonly EventoGarantia[]>
>();

function cacheDePuerto(
  port: GarantiasPort,
): Map<string, readonly EventoGarantia[]> {
  let mapa = CACHE_EVENTOS_POR_PUERTO.get(port);
  if (!mapa) {
    mapa = new Map<string, readonly EventoGarantia[]>();
    CACHE_EVENTOS_POR_PUERTO.set(port, mapa);
  }
  return mapa;
}

export function useBitacoraGarantia(
  garantia: Garantia | null,
  activo: boolean,
): {
  readonly hitos: readonly HitoBitacoraGarantia[];
  readonly cargando: boolean;
  readonly error: string | null;
} {
  const port = useGarantiasPort();
  const { catalogos } = useCatalogosGarantiasContext();
  const [eventos, setEventos] = useState<readonly EventoGarantia[] | null>(
    null,
  );
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const garantiaId = garantia?.id ?? null;
  const yaTraeBitacora = Boolean(
    garantia?.bitacora && garantia.bitacora.length > 0,
  );
  const llave = garantia ? `${garantia.id}:${garantia.updated_at}` : null;

  useEffect(() => {
    if (!garantiaId || !llave || yaTraeBitacora) {
      setEventos(null);
      setCargando(false);
      setError(null);
      return;
    }

    const cache = cacheDePuerto(port);
    const enCache = cache.get(llave);
    if (enCache) {
      setEventos(enCache);
      setCargando(false);
      setError(null);
      return;
    }

    if (!activo) {
      return;
    }

    const controller = new AbortController();
    setCargando(true);
    setError(null);

    void obtenerDetalleGarantia(port, garantiaId, controller.signal)
      .then((detalle) => {
        if (!controller.signal.aborted) {
          cache.set(llave, detalle.eventos);
          setEventos(detalle.eventos);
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
  }, [port, garantiaId, llave, activo, yaTraeBitacora]);

  if (!garantia) {
    return { hitos: [], cargando: false, error: null };
  }

  const hitos = construirBitacoraFolio(garantia, eventos ?? [], catalogos);

  return { hitos, cargando, error };
}

import { useEffect, useState } from "react";
import { obtenerPermisosGarantias } from "../../application/usecases/consultas";
import { mensajeErrorGarantias } from "../../infrastructure/mappers/errorMapper";
import { useGarantiasPort } from "../context/useGarantiasPort";

export interface EstadoPermisosGarantias {
  readonly permisos: readonly string[];
  readonly cargando: boolean;
  readonly error: string | null;
}

export function usePermisosGarantias(): EstadoPermisosGarantias {
  const port = useGarantiasPort();
  const [permisos, setPermisos] = useState<readonly string[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    void obtenerPermisosGarantias(port, controller.signal)
      .then((resultado) => {
        if (!controller.signal.aborted) {
          setPermisos(resultado);
        }
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted) {
          setPermisos([]);
          setError(mensajeErrorGarantias(e));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargando(false);
      });

    return () => controller.abort();
  }, [port]);

  return { permisos, cargando, error };
}

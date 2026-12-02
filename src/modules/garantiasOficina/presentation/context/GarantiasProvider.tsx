import { useMemo, type ReactNode } from "react";
import type { GarantiasPort } from "../../application/ports/GarantiasPort";
import { GarantiasContext } from "./contextos";

// GarantiasProvider entrega el puerto al subárbol de Garantías de oficina.
// GarantiasContainer inyecta el adaptador HTTP en producción; las pruebas, FakeGarantiasPort.
export function GarantiasProvider({
  port,
  children,
}: {
  port: GarantiasPort;
  children: ReactNode;
}) {
  const valor = useMemo(() => ({ port }), [port]);
  return (
    <GarantiasContext.Provider value={valor}>
      {children}
    </GarantiasContext.Provider>
  );
}

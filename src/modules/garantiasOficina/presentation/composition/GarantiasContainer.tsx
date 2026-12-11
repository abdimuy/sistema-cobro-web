import { useMemo, type ReactNode } from "react";
import { apiClient } from "../../infrastructure/http/apiClient";
import { HttpGarantiasAdapter } from "../../infrastructure/http/HttpGarantiasAdapter";
import { GarantiasProvider } from "../context/GarantiasProvider";

// Raíz de composición: instancia el adaptador HTTP real una sola vez para el módulo.
// Las pruebas montan GarantiasProvider con FakeGarantiasPort.
export function GarantiasContainer({ children }: { children: ReactNode }) {
  const port = useMemo(() => new HttpGarantiasAdapter(apiClient), []);
  return <GarantiasProvider port={port}>{children}</GarantiasProvider>;
}

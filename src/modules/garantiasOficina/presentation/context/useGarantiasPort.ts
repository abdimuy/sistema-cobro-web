import { useContext } from "react";
import type { GarantiasPort } from "../../application/ports/GarantiasPort";
import { GarantiasContext } from "./contextos";

export function useGarantiasPort(): GarantiasPort {
  const ctx = useContext(GarantiasContext);
  if (!ctx) {
    throw new Error(
      "useGarantiasPort: falta <GarantiasProvider> — envuelve el árbol en la entrada del módulo",
    );
  }
  return ctx.port;
}

import { createContext } from "react";
import type { GarantiasPort } from "../../application/ports/GarantiasPort";

export const GarantiasContext = createContext<{ port: GarantiasPort } | null>(
  null,
);

import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { FakeGarantiasPort } from "../application/__tests__/fakeGarantiasPort";
import { GarantiasProvider } from "../presentation/context/GarantiasProvider";

// renderConGarantias monta `ui` dentro de GarantiasProvider usando FakeGarantiasPort.
// Devuelve el puerto para configurar respuestas/errores e inspeccionar llamadas.
export function renderConGarantias(
  ui: ReactElement,
  opciones: {
    port?: FakeGarantiasPort;
  } = {},
) {
  const port = opciones.port ?? new FakeGarantiasPort();
  const resultado = render(
    <GarantiasProvider port={port}>{ui}</GarantiasProvider>,
  );
  return { ...resultado, port };
}

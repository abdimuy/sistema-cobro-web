import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { FakeGarantiasPort } from "../application/__tests__/fakeGarantiasPort";
import type { CatalogosGarantias } from "../domain/catalogos";
import { GarantiasProvider } from "../presentation/context/GarantiasProvider";

// renderConGarantias monta `ui` dentro de GarantiasProvider usando FakeGarantiasPort.
// Devuelve el puerto para configurar respuestas/errores e inspeccionar llamadas.
export function renderConGarantias(
  ui: ReactElement,
  opciones: {
    port?: FakeGarantiasPort;
    catalogos?: CatalogosGarantias | null;
  } = {},
) {
  const port = opciones.port ?? new FakeGarantiasPort();
  const resultado = render(
    <GarantiasProvider port={port} catalogosIniciales={opciones.catalogos}>
      {ui}
    </GarantiasProvider>,
  );
  return { ...resultado, port };
}

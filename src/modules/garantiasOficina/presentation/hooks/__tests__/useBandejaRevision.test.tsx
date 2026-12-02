import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import {
  FakeGarantiasPort,
  makeFakePaginaGarantias,
} from "../../../application/__tests__/fakeGarantiasPort";
import { GarantiasProvider } from "../../context/GarantiasProvider";
import { useBandejaGarantias } from "../useGarantias";

describe("useBandejaGarantias - actualización", () => {
  it("vuelve a consultar al cambiar la revisión", async () => {
    const port = new FakeGarantiasPort();
    port.listarResponse = makeFakePaginaGarantias({
      items: [],
      has_more: false,
      next_cursor: "",
    });
    const filtros = { estado: "en_proceso" };

    const wrapper = ({ children }: { children: ReactNode }) => (
      <GarantiasProvider port={port}>{children}</GarantiasProvider>
    );

    const { rerender } = renderHook(
      ({ revision }) =>
        useBandejaGarantias(filtros, "cursor-prueba", revision),
      {
        initialProps: { revision: 0 },
        wrapper,
      },
    );

    await waitFor(() => {
      expect(port.listarCalls).toHaveLength(1);
    });

    const primera = port.listarCalls[0];

    rerender({ revision: 1 });

    await waitFor(() => {
      expect(port.listarCalls).toHaveLength(2);
    });

    const segunda = port.listarCalls[1];

    expect(segunda.filtros).toEqual(primera.filtros);
    expect(segunda.pagina).toEqual(primera.pagina);
    expect(segunda.pagina).toEqual({
      limit: 20,
      cursor: "cursor-prueba",
    });

    expect(primera.signal?.aborted).toBe(true);
  });
});

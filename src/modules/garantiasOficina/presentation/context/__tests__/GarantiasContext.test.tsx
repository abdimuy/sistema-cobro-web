import { describe, expect, it, vi } from "vitest";
import { renderHook, screen } from "@testing-library/react";
import { FakeGarantiasPort } from "../../../application/__tests__/fakeGarantiasPort";
import { renderConGarantias } from "../../../test/renderConGarantias";
import { GarantiasProvider } from "../GarantiasProvider";
import { useGarantiasPort } from "../useGarantiasPort";

describe("GarantiasContext / useGarantiasPort", () => {
  it("devuelve el puerto provisto por GarantiasProvider", () => {
    const port = new FakeGarantiasPort();
    const { result } = renderHook(() => useGarantiasPort(), {
      wrapper: ({ children }) => (
        <GarantiasProvider port={port}>{children}</GarantiasProvider>
      ),
    });

    expect(result.current).toBe(port);
  });

  it("falla explícitamente si se usa fuera de GarantiasProvider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(() => renderHook(() => useGarantiasPort())).toThrow(
        "useGarantiasPort: falta <GarantiasProvider>",
      );
    } finally {
      spy.mockRestore();
    }
  });

  it("renderConGarantias monta los hijos con GarantiasProvider y expone FakeGarantiasPort", () => {
    function Consumidor() {
      const port = useGarantiasPort();
      return (
        <span data-testid="puerto-ok">
          {port instanceof FakeGarantiasPort ? "fake-listo" : "otro"}
        </span>
      );
    }

    const customPort = new FakeGarantiasPort();
    const { port } = renderConGarantias(<Consumidor />, { port: customPort });

    expect(port).toBe(customPort);
    expect(screen.getByTestId("puerto-ok")).toHaveTextContent("fake-listo");
  });
});

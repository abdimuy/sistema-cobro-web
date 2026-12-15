import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import {
  FakeGarantiasPort,
  makeFakeCatalogosGarantias,
  makeFakeContadoresGarantias,
} from "../../../application/__tests__/fakeGarantiasPort";
import { DomainError } from "../../../domain/errors";
import { GarantiasProvider } from "../../context/GarantiasProvider";
import { useCatalogosGarantias } from "../useCatalogosGarantias";
import { useContadoresGarantias } from "../useContadoresGarantias";

function wrapperDe(port: FakeGarantiasPort) {
  return ({ children }: { children: ReactNode }) => (
    <GarantiasProvider port={port}>{children}</GarantiasProvider>
  );
}

describe("useContadoresGarantias", () => {
  it("consulta GET /garantias/contadores enviando filtros q, origen, cliente_id y mios", async () => {
    const port = new FakeGarantiasPort();
    const esperado = makeFakeContadoresGarantias({ todas: 21 });
    port.obtenerContadoresResponse = esperado;

    const { result } = renderHook(
      () =>
        useContadoresGarantias({
          q: "Martha",
          origen: "cliente",
          cliente_id: 24037,
          mios: true,
        }),
      { wrapper: wrapperDe(port) },
    );

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.contadores).toEqual(esperado);
    expect(result.current.error).toBeNull();
    expect(port.obtenerContadoresCalls[0].filtros).toEqual({
      q: "Martha",
      origen: "cliente",
      cliente_id: 24037,
      mios: true,
    });
    expect(port.obtenerContadoresCalls[0].signal).toBeInstanceOf(AbortSignal);
  });

  it("reenvía estado, etapa, ubicacion, desde y hasta y vuelve a consultar al cambiarlos", async () => {
    const port = new FakeGarantiasPort();
    port.obtenerContadoresResponse = makeFakeContadoresGarantias({ todas: 9 });

    const { result, rerender } = renderHook(
      ({ estado, etapa }: { estado: string; etapa: string }) =>
        useContadoresGarantias({
          q: "Ropero",
          estado,
          origen: "cliente",
          cliente_id: 24037,
          etapa,
          ubicacion: "taller",
          desde: "2026-11-10T06:00:00Z",
          hasta: "2026-11-16T06:00:00Z",
          mios: false,
        }),
      {
        initialProps: { estado: "en_proceso", etapa: "en_taller" },
        wrapper: wrapperDe(port),
      },
    );

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(port.obtenerContadoresCalls[0].filtros).toEqual({
      q: "Ropero",
      estado: "en_proceso",
      origen: "cliente",
      cliente_id: 24037,
      etapa: "en_taller",
      ubicacion: "taller",
      desde: "2026-11-10T06:00:00Z",
      hasta: "2026-11-16T06:00:00Z",
      mios: false,
    });

    rerender({ estado: "listo_entrega", etapa: "listo_entrega" });

    await waitFor(() => {
      expect(port.obtenerContadoresCalls).toHaveLength(2);
    });
    expect(port.obtenerContadoresCalls[1].filtros).toMatchObject({
      estado: "listo_entrega",
      etapa: "listo_entrega",
    });
  });

  it("aborta petición anterior al cambiar filtros y oculta contadores mientras carga catálogo", async () => {
    let resolverCatalogos:
      | ((c: ReturnType<typeof makeFakeCatalogosGarantias>) => void)
      | undefined;
    const port = new FakeGarantiasPort();
    port.obtenerCatalogosResponse = () =>
      new Promise((resolve) => {
        resolverCatalogos = resolve;
      });
    port.obtenerContadoresResponse = () => new Promise(() => {});

    const { result, rerender, unmount } = renderHook(
      ({ origen }) => ({
        catalogos: useCatalogosGarantias(),
        contadores: useContadoresGarantias({ origen }),
      }),
      {
        initialProps: { origen: "cliente" },
        wrapper: wrapperDe(port),
      },
    );

    expect(result.current.contadores.cargando).toBe(true);
    expect(result.current.contadores.contadores).toBeNull();

    const sig1 = port.obtenerContadoresCalls[0].signal as AbortSignal;
    rerender({ origen: "piso" });
    expect(sig1.aborted).toBe(true);

    resolverCatalogos?.(makeFakeCatalogosGarantias());
    const sig2 = port.obtenerContadoresCalls[1].signal as AbortSignal;
    unmount();
    expect(sig2.aborted).toBe(true);
  });

  it("expone error en español si falla el endpoint de contadores", async () => {
    const port = new FakeGarantiasPort();
    port.queueError(
      "obtenerContadores",
      new DomainError("http_500", "Ocurrió un problema interno en el servidor."),
    );

    const { result } = renderHook(() => useContadoresGarantias(), {
      wrapper: wrapperDe(port),
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.contadores).toBeNull();
    expect(result.current.error).toBe(
      "Ocurrió un problema interno en el servidor.",
    );
  });
});

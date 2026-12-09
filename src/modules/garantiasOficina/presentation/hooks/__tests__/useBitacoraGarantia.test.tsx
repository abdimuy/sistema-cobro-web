import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import {
  FakeGarantiasPort,
  makeFakeArticulo,
  makeFakeCatalogosGarantias,
  makeFakeDetalleGarantia,
  makeFakeEvento,
  makeFakeGarantia,
} from "../../../application/__tests__/fakeGarantiasPort";
import { DomainError } from "../../../domain/errors";
import { GarantiasProvider } from "../../context/GarantiasProvider";
import { useBitacoraGarantia } from "../useBitacoraGarantia";

function wrapperConCatalogos(port: FakeGarantiasPort) {
  const catalogos = makeFakeCatalogosGarantias();
  return ({ children }: { children: ReactNode }) => (
    <GarantiasProvider port={port} catalogosIniciales={catalogos}>
      {children}
    </GarantiasProvider>
  );
}

describe("useBitacoraGarantia", () => {
  it("devuelve la bitácora del API sin llamar al endpoint de detalle", () => {
    const port = new FakeGarantiasPort();
    const garantia = makeFakeGarantia({
      bitacora: [
        {
          codigo: "folio_abierto",
          etiqueta: "Folio abierto",
          fecha: "2026-11-25T18:15:00Z",
          estado: "actual",
        },
      ],
    });

    const { result } = renderHook(() => useBitacoraGarantia(garantia, true), {
      wrapper: wrapperConCatalogos(port),
    });

    expect(port.obtenerCalls).toHaveLength(0);
    expect(result.current.cargando).toBe(false);
    expect(result.current.hitos).toHaveLength(1);
    expect(result.current.hitos[0].etiqueta).toBe("Folio abierto");
  });

  it("carga perezosamente al activar y reutiliza la caché sin volver a pedir", async () => {
    const port = new FakeGarantiasPort();
    const garantia = makeFakeGarantia({
      id: "gar-hover",
      estado: "en_proceso",
      updated_at: "2026-12-08T10:00:00Z",
      articulos: [makeFakeArticulo({ etapa: "en_taller", ruta: "taller" })],
    });
    port.obtenerResponse = makeFakeDetalleGarantia({
      garantia,
      eventos: [
        makeFakeEvento({
          id: "evt-1",
          garantia_id: "gar-hover",
          tipo: "folio_abierto",
          created_at: "2026-12-05T10:00:00Z",
        }),
        makeFakeEvento({
          id: "evt-2",
          garantia_id: "gar-hover",
          tipo: "diagnostico_registrado",
          etapa_hasta: "en_taller",
          created_at: "2026-12-08T10:00:00Z",
        }),
      ],
    });

    const { result, rerender } = renderHook(
      ({ activo }) => useBitacoraGarantia(garantia, activo),
      {
        initialProps: { activo: false },
        wrapper: wrapperConCatalogos(port),
      },
    );

    expect(port.obtenerCalls).toHaveLength(0);

    rerender({ activo: true });

    await waitFor(() => {
      expect(port.obtenerCalls).toHaveLength(1);
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.hitos.some((h) => h.codigo === "en_taller")).toBe(
      true,
    );

    rerender({ activo: false });
    rerender({ activo: true });

    expect(port.obtenerCalls).toHaveLength(1);
  });

  it("cancela con AbortSignal al ocultar y traduce errores en español", async () => {
    const port = new FakeGarantiasPort();
    port.obtenerResponse = () => new Promise(() => {});
    const garantia = makeFakeGarantia({ id: "gar-abort" });

    const { unmount } = renderHook(() => useBitacoraGarantia(garantia, true), {
      wrapper: wrapperConCatalogos(port),
    });

    const signal = port.obtenerCalls[0].signal as AbortSignal;
    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);

    const portError = new FakeGarantiasPort();
    portError.queueError(
      "obtener",
      new DomainError("http_500", "Error del servidor al consultar detalle"),
    );
    const garantiaError = makeFakeGarantia({ id: "gar-err" });

    const { result } = renderHook(
      () => useBitacoraGarantia(garantiaError, true),
      { wrapper: wrapperConCatalogos(portError) },
    );

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
      expect(result.current.error).toBe(
        "Error del servidor al consultar detalle",
      );
    });
  });
});

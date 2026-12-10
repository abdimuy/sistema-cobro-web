import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import {
  FakeGarantiasPort,
  makeFakeCatalogosGarantias,
  makeFakeGarantia,
  makeFakeSeguimiento,
} from "../../../application/__tests__/fakeGarantiasPort";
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
  it("proyecta directamente seguimiento.hitos del API sin disparar llamadas a obtener", () => {
    const port = new FakeGarantiasPort();
    const garantia = makeFakeGarantia({
      seguimiento: makeFakeSeguimiento({
        dias_sin_movimiento: 10,
        detenido: true,
        hitos: [
          {
            codigo: "folio_abierto",
            etiqueta: "Folio abierto",
            fecha: "2026-11-25T18:10:00Z",
            estado: "hecho",
          },
          {
            codigo: "enviado_proveedor",
            etiqueta: "Enviado a proveedor",
            fecha: "2026-11-29T16:00:00Z",
            estado: "actual",
          },
          {
            codigo: "dictamen_recibido",
            etiqueta: "Dictamen recibido",
            estado: "pendiente",
          },
        ],
      }),
    });

    const { result } = renderHook(() => useBitacoraGarantia(garantia, true), {
      wrapper: wrapperConCatalogos(port),
    });

    expect(port.obtenerCalls).toHaveLength(0);
    expect(result.current.cargando).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.hitos).toEqual([
      {
        codigo: "folio_abierto",
        etiqueta: "Folio abierto",
        fecha: "2026-11-25T18:10:00Z",
        estado: "completado",
      },
      {
        codigo: "enviado_proveedor",
        etiqueta: "Enviado a proveedor",
        fecha: "2026-11-29T16:00:00Z",
        estado: "actual",
        dias_en_paso: 10,
        detenido: true,
      },
      {
        codigo: "dictamen_recibido",
        etiqueta: "Dictamen recibido",
        fecha: null,
        estado: "pendiente",
      },
    ]);
  });

  it("marca folio_cancelado como cancelado y devuelve vacío si no hay seguimiento", () => {
    const port = new FakeGarantiasPort();
    const cancelada = makeFakeGarantia({
      estado: "cancelado",
      seguimiento: makeFakeSeguimiento({
        hitos: [
          {
            codigo: "folio_cancelado",
            etiqueta: "Cancelado",
            fecha: "2026-12-01T12:00:00Z",
            estado: "hecho",
          },
        ],
      }),
    });

    const { result: resCancelada } = renderHook(
      () => useBitacoraGarantia(cancelada, true),
      { wrapper: wrapperConCatalogos(port) },
    );
    expect(resCancelada.current.hitos[0].estado).toBe("cancelado");

    const { result: resVacia } = renderHook(
      () => useBitacoraGarantia(makeFakeGarantia(), true),
      { wrapper: wrapperConCatalogos(port) },
    );
    expect(resVacia.current.hitos).toEqual([]);
    expect(port.obtenerCalls).toHaveLength(0);
  });
});

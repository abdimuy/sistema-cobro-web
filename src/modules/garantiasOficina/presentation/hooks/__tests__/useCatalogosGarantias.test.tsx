import type { ReactNode } from "react";
import { AxiosError, type AxiosResponse } from "axios";
import { describe, expect, it } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import {
  FakeGarantiasPort,
  makeFakeCatalogosGarantias,
} from "../../../application/__tests__/fakeGarantiasPort";
import { GarantiasProvider } from "../../context/GarantiasProvider";
import { DomainError } from "../../../domain/errors";
import { useCatalogosGarantias } from "../useCatalogosGarantias";

function wrapperDe(port: FakeGarantiasPort) {
  return ({ children }: { children: ReactNode }) => (
    <GarantiasProvider port={port}>{children}</GarantiasProvider>
  );
}

const catalogos = makeFakeCatalogosGarantias({
  etapas: ["registrado", "diagnostico"],
  ubicaciones: ["taller", "proveedor"],
  estados: ["abierto", "cerrado"],
  tipos_evento: ["diagnostico"],
  transiciones: [],
});

describe("useCatalogosGarantias", () => {
  it("carga los catálogos del servidor", async () => {
    const port = new FakeGarantiasPort();
    port.obtenerCatalogosResponse = catalogos;

    const { result } = renderHook(() => useCatalogosGarantias(), {
      wrapper: wrapperDe(port),
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.catalogos).toEqual(catalogos);
    expect(result.current.error).toBeNull();
    expect(port.obtenerCatalogosCalls[0].signal).toBeInstanceOf(AbortSignal);
  });

  it("muestra un error si fallan los catálogos", async () => {
    const port = new FakeGarantiasPort();
    port.throwOnNext.obtenerCatalogos = new DomainError(
      "http_503",
      "Servicio no disponible",
    );

    const { result } = renderHook(() => useCatalogosGarantias(), {
      wrapper: wrapperDe(port),
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.error).toBe("Servicio no disponible");
    expect(result.current.catalogos).toBeNull();
  });

  it("traduce a español un AxiosError 403 al cargar catálogos", async () => {
    const port = new FakeGarantiasPort();
    const err403 = new AxiosError("Request failed with status code 403");
    err403.response = { status: 403, data: {} } as AxiosResponse;
    port.throwOnNext.obtenerCatalogos = err403;

    const { result } = renderHook(() => useCatalogosGarantias(), {
      wrapper: wrapperDe(port),
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.error).toBe(
      "No tienes permiso para realizar esta operación.",
    );
  });

  it("cancela la consulta al desmontarse", () => {
    const port = new FakeGarantiasPort();
    port.obtenerCatalogosResponse = () => new Promise(() => {});

    const { unmount } = renderHook(() => useCatalogosGarantias(), {
      wrapper: wrapperDe(port),
    });

    const signal = port.obtenerCatalogosCalls[0].signal as AbortSignal;

    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
  });

  it("permite reintentar tras un fallo y limpia el error al recuperarse", async () => {
    const port = new FakeGarantiasPort();
    port.queueError(
      "obtenerCatalogos",
      new DomainError("http_503", "Servicio temporalmente fuera"),
    );
    port.obtenerCatalogosResponse = catalogos;

    const { result } = renderHook(() => useCatalogosGarantias(), {
      wrapper: wrapperDe(port),
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.error).toBe("Servicio temporalmente fuera");
    expect(result.current.catalogos).toBeNull();

    act(() => {
      result.current.reintentar();
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
      expect(result.current.catalogos).toEqual(catalogos);
    });

    expect(result.current.error).toBeNull();
    expect(port.obtenerCatalogosCalls).toHaveLength(2);
  });
});

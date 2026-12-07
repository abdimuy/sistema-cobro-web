import type { ReactNode } from "react";
import { AxiosError, type AxiosResponse } from "axios";
import { describe, expect, it } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { FakeGarantiasPort } from "../../../application/__tests__/fakeGarantiasPort";
import { DomainError } from "../../../domain/errors";
import { GarantiasProvider } from "../../context/GarantiasProvider";
import { usePermisosGarantias } from "../usePermisosGarantias";

function wrapperDe(port: FakeGarantiasPort) {
  return ({ children }: { children: ReactNode }) => (
    <GarantiasProvider port={port}>{children}</GarantiasProvider>
  );
}

describe("usePermisosGarantias", () => {
  it("consulta /me a través del puerto y carga los permisos efectivos", async () => {
    const port = new FakeGarantiasPort();
    port.obtenerPermisosResponse = [
      "garantias:leer",
      "garantias:actualizar",
    ];

    const { result } = renderHook(() => usePermisosGarantias(), {
      wrapper: wrapperDe(port),
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.permisos).toEqual([
      "garantias:leer",
      "garantias:actualizar",
    ]);
    expect(result.current.error).toBeNull();
    expect(port.obtenerPermisosCalls[0].signal).toBeInstanceOf(AbortSignal);
  });

  it("acepta una sesión sin permisos", async () => {
    const port = new FakeGarantiasPort();
    port.obtenerPermisosResponse = [];

    const { result } = renderHook(() => usePermisosGarantias(), {
      wrapper: wrapperDe(port),
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.permisos).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("propaga el rechazo si la respuesta de permisos es inválida", async () => {
    const port = new FakeGarantiasPort();
    port.throwOnNext.obtenerPermisos = new DomainError(
      "garantias_respuesta_invalida",
      "La respuesta de permisos no es válida",
    );

    const { result } = renderHook(() => usePermisosGarantias(), {
      wrapper: wrapperDe(port),
    });

    await waitFor(() => {
      expect(result.current.error).toBe(
        "La respuesta de permisos no es válida",
      );
    });

    expect(result.current.permisos).toEqual([]);
  });

  it("no concede permisos si el servidor falla", async () => {
    const port = new FakeGarantiasPort();
    port.throwOnNext.obtenerPermisos = new DomainError(
      "http_401",
      "Tu sesión expiró o no tienes autorización. Inicia sesión nuevamente.",
    );

    const { result } = renderHook(() => usePermisosGarantias(), {
      wrapper: wrapperDe(port),
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.permisos).toEqual([]);
    expect(result.current.error).toBe(
      "Tu sesión expiró o no tienes autorización. Inicia sesión nuevamente.",
    );
  });

  it("traduce a español un AxiosError 403 al consultar permisos", async () => {
    const port = new FakeGarantiasPort();
    const err403 = new AxiosError("Request failed with status code 403");
    err403.response = { status: 403, data: {} } as AxiosResponse;
    port.throwOnNext.obtenerPermisos = err403;

    const { result } = renderHook(() => usePermisosGarantias(), {
      wrapper: wrapperDe(port),
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.permisos).toEqual([]);
    expect(result.current.error).toBe(
      "No tienes permiso para realizar esta operación.",
    );
  });

  it("cancela la solicitud al desmontar el componente", () => {
    const port = new FakeGarantiasPort();
    port.obtenerPermisosResponse = () => new Promise(() => {});

    const { unmount } = renderHook(() => usePermisosGarantias(), {
      wrapper: wrapperDe(port),
    });

    const signal = port.obtenerPermisosCalls[0].signal as AbortSignal;
    expect(signal.aborted).toBe(false);

    unmount();

    expect(signal.aborted).toBe(true);
  });
});

import type { ReactNode } from "react";
import { AxiosError, type AxiosResponse } from "axios";
import { describe, expect, it } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import {
  FakeGarantiasPort,
  makeFakeCatalogosGarantias,
  makeFakeDetalleGarantia,
  makeFakePaginaGarantias,
} from "../../../application/__tests__/fakeGarantiasPort";
import { GarantiasProvider } from "../../context/GarantiasProvider";
import { DomainError } from "../../../domain/errors";
import { useCatalogosGarantias } from "../useCatalogosGarantias";
import {
  useBandejaGarantias,
  useDetalleGarantia,
} from "../useGarantias";

function wrapperDe(port: FakeGarantiasPort) {
  return ({ children }: { children: ReactNode }) => (
    <GarantiasProvider port={port}>{children}</GarantiasProvider>
  );
}

const pagina = makeFakePaginaGarantias({
  items: [],
  next_cursor: "cursor-2",
  has_more: true,
});

const detalle = makeFakeDetalleGarantia({
  garantia: {
    id: "garantia-1",
    folio: "G-001",
    origen: "cliente",
    venta_por_vincular: false,
    estado: "abierto",
    description: "Garantía de prueba",
    abierto_por: "usuario-1",
    created_at: "2026-11-15T09:00:00Z",
    updated_at: "2026-11-15T09:00:00Z",
    articulos: [],
    acciones_disponibles: [],
  },
  eventos: [],
});

describe("useBandejaGarantias", () => {
  it("solicita la primera página con límite de 20", async () => {
    const port = new FakeGarantiasPort();
    port.listarResponse = pagina;

    const { result } = renderHook(
      () => useBandejaGarantias({ estado: "abierto" }),
      { wrapper: wrapperDe(port) },
    );

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.pagina).toEqual(pagina);
    expect(result.current.error).toBeNull();
    expect(port.listarCalls[0]).toMatchObject({
      filtros: { estado: "abierto" },
      pagina: { limit: 20, cursor: undefined },
    });
    expect(port.listarCalls[0].signal).toBeInstanceOf(AbortSignal);
  });

  it("consulta una página utilizando el cursor recibido", async () => {
    const port = new FakeGarantiasPort();
    port.listarResponse = pagina;

    renderHook(() => useBandejaGarantias({}, "cursor-2"), {
      wrapper: wrapperDe(port),
    });

    await waitFor(() => {
      expect(port.listarCalls[0]?.pagina).toEqual({
        limit: 20,
        cursor: "cursor-2",
      });
    });
  });

  it("cancela la petición anterior al cambiar el filtro", () => {
    const port = new FakeGarantiasPort();
    port.listarResponse = () => new Promise(() => {});

    const { rerender, unmount } = renderHook(
      ({ estado }) => useBandejaGarantias({ estado }),
      {
        initialProps: { estado: "abierto" },
        wrapper: wrapperDe(port),
      },
    );

    const primeraSignal = port.listarCalls[0].signal as AbortSignal;

    rerender({ estado: "cerrado" });

    expect(primeraSignal.aborted).toBe(true);
    expect(port.listarCalls).toHaveLength(2);

    const segundaSignal = port.listarCalls[1].signal as AbortSignal;
    expect(segundaSignal.aborted).toBe(false);

    unmount();
    expect(segundaSignal.aborted).toBe(true);
  });

  it("muestra el error y no conserva una página inválida", async () => {
    const port = new FakeGarantiasPort();
    port.throwOnNext.listar = new DomainError("http_500", "Error 500");

    const { result } = renderHook(() => useBandejaGarantias({}), {
      wrapper: wrapperDe(port),
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.error).toBe("Error 500");
    expect(result.current.pagina).toBeNull();
  });

  it("traduce a español un AxiosError 403 en bandeja", async () => {
    const port = new FakeGarantiasPort();
    const err403 = new AxiosError("Request failed with status code 403");
    err403.response = { status: 403, data: {} } as AxiosResponse;
    port.throwOnNext.listar = err403;

    const { result } = renderHook(() => useBandejaGarantias({}), {
      wrapper: wrapperDe(port),
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.error).toBe(
      "No tienes permiso para realizar esta operación.",
    );
  });

  it("envía el filtro etapa al puerto al listar garantías (F6)", async () => {
    const port = new FakeGarantiasPort();
    port.listarResponse = pagina;

    const { rerender } = renderHook(
      ({ etapa }) => useBandejaGarantias({ etapa }),
      {
        initialProps: { etapa: "en_taller" },
        wrapper: wrapperDe(port),
      },
    );

    await waitFor(() => {
      expect(port.listarCalls).toHaveLength(1);
    });
    expect(port.listarCalls[0].filtros).toEqual({ etapa: "en_taller" });

    rerender({ etapa: "reparado_taller" });

    await waitFor(() => {
      expect(port.listarCalls).toHaveLength(2);
    });
    expect(port.listarCalls[1].filtros).toEqual({ etapa: "reparado_taller" });
  });

  it("envía vista y búsqueda q en los filtros de la bandeja", async () => {
    const port = new FakeGarantiasPort();
    port.listarResponse = pagina;

    renderHook(
      () =>
        useBandejaGarantias({
          vista: "proveedor_taller",
          q: "GA-002781",
          mios: true,
        }),
      { wrapper: wrapperDe(port) },
    );

    await waitFor(() => {
      expect(port.listarCalls).toHaveLength(1);
    });

    expect(port.listarCalls[0].filtros).toMatchObject({
      vista: "proveedor_taller",
      q: "GA-002781",
      mios: true,
    });
  });

  it("oculta la página mientras el catálogo carga y recupera al reintentar tras fallo de catálogo", async () => {
    let resolverCatalogos: ((c: ReturnType<typeof makeFakeCatalogosGarantias>) => void) | undefined;
    const port = new FakeGarantiasPort();
    port.obtenerCatalogosResponse = () =>
      new Promise((resolve) => {
        resolverCatalogos = resolve;
      });
    port.listarResponse = makeFakePaginaGarantias();

    const { result } = renderHook(
      () => ({
        catalogos: useCatalogosGarantias(),
        bandeja: useBandejaGarantias({}),
      }),
      { wrapper: wrapperDe(port) },
    );

    await waitFor(() => {
      expect(port.listarCalls).toHaveLength(1);
    });

    // Aunque listar ya respondió, la bandeja sigue en carga sin entregar filas sin catálogo.
    expect(result.current.bandeja.cargando).toBe(true);
    expect(result.current.bandeja.pagina).toBeNull();

    resolverCatalogos?.(makeFakeCatalogosGarantias());

    await waitFor(() => {
      expect(result.current.bandeja.cargando).toBe(false);
    });
    expect(result.current.bandeja.pagina?.items).toHaveLength(1);
  });

  it("expone error si falla el catálogo sin pintar filas y reintenta catálogo cuando cambia la revisión", async () => {
    const port = new FakeGarantiasPort();
    port.queueError(
      "obtenerCatalogos",
      new DomainError("http_503", "Catálogo no disponible"),
    );

    const { result, rerender } = renderHook(
      ({ revision }) => ({
        catalogos: useCatalogosGarantias(),
        bandeja: useBandejaGarantias({}, undefined, revision),
      }),
      {
        initialProps: { revision: 0 },
        wrapper: wrapperDe(port),
      },
    );

    await waitFor(() => {
      expect(result.current.catalogos.cargando).toBe(false);
    });

    expect(result.current.bandeja.cargando).toBe(false);
    expect(result.current.bandeja.error).toBe("Catálogo no disponible");
    expect(result.current.bandeja.pagina).toBeNull();

    rerender({ revision: 1 });

    await waitFor(() => {
      expect(result.current.bandeja.cargando).toBe(false);
      expect(result.current.bandeja.pagina?.items).toHaveLength(1);
    });
    expect(result.current.bandeja.error).toBeNull();
    expect(port.obtenerCatalogosCalls).toHaveLength(2);
  });
});

describe("useDetalleGarantia", () => {
  it("no consulta cuando no hay folio seleccionado", () => {
    const port = new FakeGarantiasPort();

    const { result } = renderHook(() => useDetalleGarantia(null), {
      wrapper: wrapperDe(port),
    });

    expect(port.obtenerCalls).toHaveLength(0);
    expect(result.current.detalle).toBeNull();
    expect(result.current.cargando).toBe(false);
  });

  it("obtiene el detalle del folio seleccionado", async () => {
    const port = new FakeGarantiasPort();
    port.obtenerResponse = detalle;

    const { result } = renderHook(() => useDetalleGarantia("garantia-1"), {
      wrapper: wrapperDe(port),
    });

    await waitFor(() => {
      expect(result.current.detalle).toEqual(detalle);
    });

    expect(port.obtenerCalls[0].id).toBe("garantia-1");
    expect(port.obtenerCalls[0].signal).toBeInstanceOf(AbortSignal);
  });

  it("vuelve a consultar cuando cambia la revisión", async () => {
    const port = new FakeGarantiasPort();
    port.obtenerResponse = detalle;

    const { rerender } = renderHook(
      ({ revision }) => useDetalleGarantia("garantia-1", revision),
      {
        initialProps: { revision: 0 },
        wrapper: wrapperDe(port),
      },
    );

    await waitFor(() => {
      expect(port.obtenerCalls).toHaveLength(1);
    });

    rerender({ revision: 1 });

    await waitFor(() => {
      expect(port.obtenerCalls).toHaveLength(2);
    });
  });

  it("mantiene el detalle visible durante refresco por revisión y lo limpia al cambiar de id", async () => {
    const port = new FakeGarantiasPort();
    port.obtenerResponse = detalle;

    const { result, rerender } = renderHook(
      ({ id, revision }) => useDetalleGarantia(id, revision),
      {
        initialProps: { id: "garantia-1", revision: 0 },
        wrapper: wrapperDe(port),
      },
    );

    await waitFor(() => {
      expect(result.current.detalle).toEqual(detalle);
      expect(result.current.cargando).toBe(false);
    });

    let resolverRefresco: ((valor: typeof detalle) => void) | undefined;
    port.obtenerResponse = () =>
      new Promise((resolve) => {
        resolverRefresco = resolve;
      });

    rerender({ id: "garantia-1", revision: 1 });

    await waitFor(() => {
      expect(result.current.cargando).toBe(true);
    });
    expect(result.current.detalle).toEqual(detalle);

    const detalleActualizado = {
      ...detalle,
      garantia: { ...detalle.garantia, folio: "GA-0001-ACT" },
    };
    resolverRefresco?.(detalleActualizado);

    await waitFor(() => {
      expect(result.current.detalle).toEqual(detalleActualizado);
      expect(result.current.cargando).toBe(false);
    });

    port.obtenerResponse = () => new Promise(() => {});
    rerender({ id: "garantia-2", revision: 1 });

    await waitFor(() => {
      expect(result.current.detalle).toBeNull();
      expect(result.current.cargando).toBe(true);
    });
  });

  it("cancela el detalle anterior al seleccionar otro folio", () => {
    const port = new FakeGarantiasPort();
    port.obtenerResponse = () => new Promise(() => {});

    const { rerender, unmount } = renderHook(
      ({ id }) => useDetalleGarantia(id),
      {
        initialProps: { id: "garantia-1" },
        wrapper: wrapperDe(port),
      },
    );

    const primeraSignal = port.obtenerCalls[0].signal as AbortSignal;

    rerender({ id: "garantia-2" });

    expect(primeraSignal.aborted).toBe(true);
    expect(port.obtenerCalls).toHaveLength(2);

    unmount();
    expect((port.obtenerCalls[1].signal as AbortSignal).aborted).toBe(true);
  });

  it("limpia el detalle cuando se deselecciona el folio", async () => {
    const port = new FakeGarantiasPort();
    port.obtenerResponse = detalle;

    const { result, rerender } = renderHook(
      ({ id }: { id: string | null }) => useDetalleGarantia(id),
      {
        initialProps: { id: "garantia-1" as string | null },
        wrapper: wrapperDe(port),
      },
    );

    await waitFor(() => {
      expect(result.current.detalle).toEqual(detalle);
    });

    rerender({ id: null });

    await waitFor(() => {
      expect(result.current.detalle).toBeNull();
    });

    expect(result.current.error).toBeNull();
  });

  it("presenta un error de consulta", async () => {
    const port = new FakeGarantiasPort();
    port.throwOnNext.obtener = new DomainError(
      "http_404",
      "Folio no encontrado",
    );

    const { result } = renderHook(
      () => useDetalleGarantia("garantia-inexistente"),
      { wrapper: wrapperDe(port) },
    );

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.error).toBe("Folio no encontrado");
    expect(result.current.detalle).toBeNull();
  });
});

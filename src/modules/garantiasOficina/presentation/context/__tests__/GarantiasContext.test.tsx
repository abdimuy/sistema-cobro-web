import { describe, expect, it, vi } from "vitest";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { DomainError } from "../../../domain/errors";
import {
  FakeGarantiasPort,
  makeFakeCatalogosGarantias,
} from "../../../application/__tests__/fakeGarantiasPort";
import { renderConGarantias } from "../../../test/renderConGarantias";
import { useCatalogosGarantias } from "../../hooks/useCatalogosGarantias";
import { GarantiasProvider } from "../GarantiasProvider";
import { useCatalogosGarantiasContext } from "../useCatalogosGarantiasContext";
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
      expect(() => renderHook(() => useCatalogosGarantiasContext())).toThrow(
        "useCatalogosGarantiasContext: falta <GarantiasProvider>",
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

  it("expone búsqueda de etiquetas con respaldo genérico y solo desenlaces registrables", () => {
    const catalogos = makeFakeCatalogosGarantias({
      desenlaces: [
        { codigo: "reparado", etiqueta: "Reparado", registrable: false },
        { codigo: "segunda_mano", etiqueta: "Segunda mano", registrable: true },
        { codigo: "merma", etiqueta: "Merma", registrable: true },
      ],
    });

    const { result } = renderHook(() => useCatalogosGarantiasContext(), {
      wrapper: ({ children }) => (
        <GarantiasProvider
          port={new FakeGarantiasPort()}
          catalogosIniciales={catalogos}
        >
          {children}
        </GarantiasProvider>
      ),
    });

    expect(result.current.etiqueta("etapa", "registrado")).toBe("Registrado");
    expect(result.current.etiqueta("tipo_evento", "folio_cerrado")).toBe(
      "Folio cerrado",
    );
    expect(result.current.etiqueta("origen", "piso")).toBe("Piso");
    expect(result.current.etiqueta("estado_cuenta", "saldo_pendiente")).toBe(
      "Saldo pendiente",
    );
    expect(result.current.etiqueta("auditoria_gps", "con_desvio")).toBe(
      "Con desvío",
    );

    // Nunca expone el código crudo cuando falta en el catálogo.
    expect(result.current.etiqueta("etapa", "codigo_inexistente_xyz")).toBe(
      "Otra etapa",
    );
    expect(
      result.current.etiqueta("tipo_evento", "evento_inexistente_xyz"),
    ).toBe("Otro evento");

    expect(result.current.rutas).toEqual(catalogos.rutas);
    expect(result.current.dictamenes).toEqual(catalogos.dictamenes);
    expect(result.current.rolesDecisor).toEqual(catalogos.roles_decisor);
    expect(result.current.desenlacesRegistrables).toEqual([
      { codigo: "segunda_mano", etiqueta: "Segunda mano", registrable: true },
      { codigo: "merma", etiqueta: "Merma", registrable: true },
    ]);
  });

  it("actualiza el catálogo compartido en el contexto cuando useCatalogosGarantias carga", async () => {
    const port = new FakeGarantiasPort();
    port.obtenerCatalogosResponse = makeFakeCatalogosGarantias({
      etapas_detalle: [
        { codigo: "nueva_etapa", etiqueta: "Etapa desde servidor" },
      ],
    });

    const { result } = renderHook(
      () => ({
        carga: useCatalogosGarantias(),
        ctx: useCatalogosGarantiasContext(),
      }),
      {
        wrapper: ({ children }) => (
          <GarantiasProvider port={port}>{children}</GarantiasProvider>
        ),
      },
    );

    expect(result.current.ctx.etiqueta("etapa", "nueva_etapa")).toBe(
      "Otra etapa",
    );

    await waitFor(() => {
      expect(result.current.carga.cargando).toBe(false);
    });

    expect(result.current.ctx.etiqueta("etapa", "nueva_etapa")).toBe(
      "Etapa desde servidor",
    );
    expect(result.current.ctx.catalogosListos).toBe(true);
    expect(result.current.ctx.cargandoCatalogos).toBe(false);
    expect(result.current.ctx.errorCatalogos).toBeNull();
  });

  it("propaga cargandoCatalogos, errorCatalogos y reintentarCatalogos en el contexto", async () => {
    const port = new FakeGarantiasPort();
    port.queueError(
      "obtenerCatalogos",
      new DomainError("http_503", "Sin catálogos"),
    );

    const { result } = renderHook(
      () => ({
        carga: useCatalogosGarantias(),
        ctx: useCatalogosGarantiasContext(),
      }),
      {
        wrapper: ({ children }) => (
          <GarantiasProvider port={port}>{children}</GarantiasProvider>
        ),
      },
    );

    expect(result.current.ctx.cargandoCatalogos).toBe(true);
    expect(result.current.ctx.catalogosListos).toBe(false);

    await waitFor(() => {
      expect(result.current.carga.cargando).toBe(false);
    });

    expect(result.current.ctx.errorCatalogos).toBe("Sin catálogos");
    expect(result.current.ctx.catalogosListos).toBe(false);

    act(() => {
      result.current.ctx.reintentarCatalogos();
    });

    await waitFor(() => {
      expect(result.current.ctx.catalogosListos).toBe(true);
    });
    expect(result.current.ctx.errorCatalogos).toBeNull();
    expect(port.obtenerCatalogosCalls).toHaveLength(2);
  });
});

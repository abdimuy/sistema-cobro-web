import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import {
  FakeGarantiasPort,
  makeFakeCatalogosGarantias,
  makeFakeGarantia,
  makeFakePaginaGarantias,
} from "../../application/__tests__/fakeGarantiasPort";
import type { CatalogosGarantias } from "../../domain/catalogos";
import { DomainError } from "../../domain/errors";
import { renderConGarantias } from "../../test/renderConGarantias";
import { GarantiasOficinaScreen } from "../GarantiasOficinaScreen";

describe("GarantiasOficinaScreen — espera y reintento de catálogos (sin 'Otro estado')", () => {
  afterEach(() => {
    cleanup();
  });

  it("no pinta ninguna fila ni 'Otro estado' mientras el catálogo sigue cargando", async () => {
    let resolverCatalogos: ((c: CatalogosGarantias) => void) | undefined;
    const port = new FakeGarantiasPort();
    port.obtenerPermisosResponse = ["garantias:leer"];
    port.obtenerCatalogosResponse = () =>
      new Promise((resolve) => {
        resolverCatalogos = resolve;
      });
    port.listarResponse = makeFakePaginaGarantias({
      items: [
        makeFakeGarantia({
          id: "gar-pend",
          folio: "GA-9001",
          estado: "abierto",
          origen: "cliente",
          description: "Respaldo dañado",
        }),
      ],
    });

    renderConGarantias(<GarantiasOficinaScreen />, { port });

    await waitFor(() => {
      expect(port.listarCalls).toHaveLength(1);
    });

    // Mientras el catálogo está pendiente muestra el esqueleto sin pintar filas ni "Otro estado".
    expect(
      screen.getByRole("status", { name: "Cargando garantías" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("GA-9001")).toBeNull();
    expect(screen.queryByText("Otro estado")).toBeNull();
    expect(screen.queryByText("Otro origen")).toBeNull();

    resolverCatalogos?.(makeFakeCatalogosGarantias());

    const celdaFolio = await screen.findByText("GA-9001");
    const fila = celdaFolio.closest("tr");
    expect(fila).not.toBeNull();
    expect(fila?.textContent).toContain("Abierto");
    expect(fila?.textContent).toContain("De un cliente");
    expect(screen.queryByText("Otro estado")).toBeNull();
  });

  it("oculta filas si falla el catálogo y permite reintentar hasta pintar datos reales", async () => {
    const port = new FakeGarantiasPort();
    port.obtenerPermisosResponse = ["garantias:leer"];
    port.queueError(
      "obtenerCatalogos",
      new DomainError("http_503", "Servicio de catálogos no disponible."),
    );
    port.obtenerCatalogosResponse = makeFakeCatalogosGarantias();
    port.listarResponse = makeFakePaginaGarantias({
      items: [
        makeFakeGarantia({
          id: "gar-retry",
          folio: "GA-9002",
          estado: "en_proceso",
          origen: "piso",
        }),
      ],
    });

    renderConGarantias(<GarantiasOficinaScreen />, { port });

    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("No se pudieron cargar las garantías");
    expect(alerta).toHaveTextContent("Servicio de catálogos no disponible.");
    expect(screen.queryByText("GA-9002")).toBeNull();
    expect(screen.queryByText("Otro estado")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    const celdaFolio = await screen.findByText("GA-9002");
    const fila = celdaFolio.closest("tr");
    expect(fila).not.toBeNull();
    expect(fila?.textContent).toContain("En proceso");
    expect(fila?.textContent).toContain("De la tienda");
    expect(port.obtenerCatalogosCalls.length).toBeGreaterThanOrEqual(2);
  });
});

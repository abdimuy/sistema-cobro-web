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

    // Aunque la bandeja ya respondió, ninguna fila se pinta hasta tener el catálogo.
    expect(screen.getByText("Cargando garantías...")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /GA-9001/ })).toBeNull();
    expect(screen.queryByText("Otro estado")).toBeNull();
    expect(screen.queryByText("Otro origen")).toBeNull();

    resolverCatalogos?.(makeFakeCatalogosGarantias());

    const botonFolio = await screen.findByRole("button", { name: /GA-9001/ });
    expect(botonFolio).toBeInTheDocument();
    expect(botonFolio.textContent).toContain("Abierto");
    expect(botonFolio.textContent).toContain("Cliente");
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

    const botonReintentar = await screen.findByRole("button", {
      name: "Reintentar",
    });
    expect(botonReintentar).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /GA-9002/ })).toBeNull();
    expect(screen.queryByText("Otro estado")).toBeNull();

    fireEvent.click(botonReintentar);

    const botonFolio = await screen.findByRole("button", { name: /GA-9002/ });
    expect(botonFolio.textContent).toContain("En proceso");
    expect(botonFolio.textContent).toContain("Piso");
    expect(port.obtenerCatalogosCalls).toHaveLength(2);
  });
});

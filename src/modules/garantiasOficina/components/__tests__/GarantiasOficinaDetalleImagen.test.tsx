import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  FakeGarantiasPort,
  makeFakeCatalogosGarantias,
  makeFakeDetalleGarantia,
  makeFakeEvento,
  makeFakeGarantia,
  makeFakeImagen,
  makeFakePaginaGarantias,
  makeFakeArticulo,
} from "../../application/__tests__/fakeGarantiasPort";
import { DomainError } from "../../domain/errors";
import { GarantiasProvider } from "../../presentation/context/GarantiasProvider";
import { GarantiasOficinaScreen } from "../GarantiasOficinaScreen";

const mocks = vi.hoisted(() => ({
  portActual: null as FakeGarantiasPort | null,
}));

vi.mock("../../presentation/composition/crearGarantiasPort", () => ({
  crearGarantiasPort: () => mocks.portActual,
}));

describe("GarantiasOficinaScreen — error de imagen no tumba el detalle", () => {
  beforeEach(() => {
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:evidencia"),
      revokeObjectURL: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
    mocks.portActual = null;
    vi.unstubAllGlobals();
  });

  it("mantiene visible la información del folio y artículos cuando falla la descarga de una imagen", async () => {
    const port = new FakeGarantiasPort();
    mocks.portActual = port;

    const garantia = makeFakeGarantia({
      id: "gar-1",
      folio: "GA-0777",
      description: "Respaldo de recámara",
      articulos: [
        makeFakeArticulo({
          id: "art-1",
          garantia_id: "gar-1",
          clave: "REC-01",
          description: "Cabecera king",
        }),
      ],
    });

    port.obtenerPermisosResponse = ["garantias:leer"];
    port.obtenerCatalogosResponse = makeFakeCatalogosGarantias();
    port.listarResponse = makeFakePaginaGarantias({ items: [garantia] });
    port.obtenerResponse = makeFakeDetalleGarantia({
      garantia,
      eventos: [
        makeFakeEvento({
          id: "evt-1",
          garantia_id: "gar-1",
          tipo: "evidencia",
          description: "Foto tomada en oficina",
          imagenes: [makeFakeImagen({ id: "img-rota", tipo: "evidencia" })],
        }),
      ],
    });
    port.throwOnNext.descargarImagen = new DomainError(
      "http_404",
      "No se encontró el recurso solicitado.",
    );

    render(
      <GarantiasProvider port={port}>
        <GarantiasOficinaScreen />
      </GarantiasProvider>,
    );

    const botonFolio = await screen.findByRole(
      "button",
      { name: /GA-0777/ },
      { timeout: 5000 },
    );
    fireEvent.click(botonFolio);

    expect(
      await screen.findByText("REC-01", {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText("Evidencias fotográficas")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ver imagen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se encontró el recurso solicitado.",
    );

    // El detalle completo sigue montado e intacto tras el fallo de la imagen.
    expect(screen.getByText("REC-01")).toBeInTheDocument();
    expect(screen.getByText("Cabecera king")).toBeInTheDocument();
    expect(screen.getByText("Línea de tiempo")).toBeInTheDocument();
    expect(screen.getByText("Foto tomada en oficina")).toBeInTheDocument();
  });
});

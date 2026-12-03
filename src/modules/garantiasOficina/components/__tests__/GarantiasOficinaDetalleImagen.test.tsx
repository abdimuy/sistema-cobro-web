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

describe("GarantiasOficinaScreen — detalle e imágenes", () => {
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
    expect(screen.getByText("Imágenes del evento (1)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ver imagen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se encontró el recurso solicitado.",
    );

    // El detalle completo sigue montado e intacto tras el fallo de la imagen.
    expect(screen.getByText("REC-01")).toBeInTheDocument();
    expect(screen.getByText("Cabecera king")).toBeInTheDocument();
    expect(screen.getByText("Historial de eventos")).toBeInTheDocument();
    expect(screen.getByText("Foto tomada en oficina")).toBeInTheDocument();
  });

  it("muestra Firma de conformidad, auditoría GPS y ruta en el detalle real", async () => {
    const port = new FakeGarantiasPort();
    mocks.portActual = port;

    const garantia = makeFakeGarantia({
      id: "gar-2",
      folio: "GA-0888",
      description: "Comedor 6 sillas",
      articulos: [
        makeFakeArticulo({
          id: "art-2",
          garantia_id: "gar-2",
          clave: "COM-06",
          description: "Mesa principal",
          ruta: "taller",
          ubicacion: "entregado",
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
          id: "evt-entrega",
          garantia_id: "gar-2",
          articulo_ref: "art-2",
          tipo: "entrega",
          description: "Entregado al cliente",
          distancia_entrega_m: 18,
          auditoria_gps: "aproximada",
          imagenes: [
            makeFakeImagen({
              id: "img-firma",
              tipo: "firma",
              descripcion: "Firma de recepción",
            }),
          ],
        }),
      ],
    });

    render(
      <GarantiasProvider port={port}>
        <GarantiasOficinaScreen />
      </GarantiasProvider>,
    );

    const botonFolio = await screen.findByRole(
      "button",
      { name: /GA-0888/ },
      { timeout: 5000 },
    );
    fireEvent.click(botonFolio);

    expect(
      await screen.findByText("Firma de conformidad", {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Ver firma de conformidad" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Distancia de entrega: 18 m/).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/ubicación aproximada/i).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("Ruta").parentElement).toHaveTextContent("Taller");
  });
});

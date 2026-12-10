import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  FakeGarantiasPort,
  makeFakeArticulo,
  makeFakeAuditoriaEntrega,
  makeFakeCatalogosGarantias,
  makeFakeDetalleGarantia,
  makeFakeEvento,
  makeFakeGarantia,
  makeFakeImagen,
  makeFakePaginaGarantias,
  makeFakeRutaArticulo,
} from "../../application/__tests__/fakeGarantiasPort";
import { DomainError } from "../../domain/errors";
import { renderConGarantias } from "../../test/renderConGarantias";
import { GarantiasOficinaScreen } from "../GarantiasOficinaScreen";

describe("GarantiasOficinaScreen — detalle modal e imágenes", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:evidencia"),
      revokeObjectURL: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("mantiene visible la información del folio y artículos cuando falla la descarga de una imagen", async () => {
    const user = userEvent.setup();
    const port = new FakeGarantiasPort();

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
          tipo: "evidencia_adjuntada",
          description: "Foto tomada en oficina",
          imagenes: [makeFakeImagen({ id: "img-rota", tipo: "evidencia" })],
        }),
      ],
    });
    port.throwOnNext.descargarImagen = new DomainError(
      "http_404",
      "No se encontró el recurso solicitado.",
    );

    renderConGarantias(<GarantiasOficinaScreen />, { port });

    const celdaFolio = await screen.findByText("GA-0777", {}, { timeout: 5000 });
    await user.click(celdaFolio);

    expect(
      await screen.findByText("REC-01", {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Cabecera king").length).toBeGreaterThanOrEqual(
      1,
    );

    await user.click(screen.getByRole("tab", { name: /Historial/ }));
    expect(screen.getByText("Imágenes del evento (1)")).toBeInTheDocument();
    expect(screen.getByText("Foto tomada en oficina")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Ver imagen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se encontró el recurso solicitado.",
    );
    expect(screen.getByText("Foto tomada en oficina")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Artículos/ }));
    expect(screen.getByText("REC-01")).toBeInTheDocument();
    expect(screen.getAllByText("Cabecera king").length).toBeGreaterThanOrEqual(
      1,
    );
  });

  it("muestra Firma de conformidad, auditoría GPS sin firma y ruta del artículo en el detalle", async () => {
    const user = userEvent.setup();
    const port = new FakeGarantiasPort();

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
          ruta_articulo: makeFakeRutaArticulo({
            tipo: "taller",
            tipo_etiqueta: "Taller",
          }),
        }),
      ],
    });

    port.obtenerPermisosResponse = ["garantias:leer"];
    port.obtenerCatalogosResponse = makeFakeCatalogosGarantias();
    port.listarResponse = makeFakePaginaGarantias({ items: [garantia] });
    port.obtenerResponse = makeFakeDetalleGarantia({
      garantia,
      auditoria_entrega: makeFakeAuditoriaEntrega({
        resultado: "sin_desvio",
        resultado_etiqueta: "Sin desvío",
        distancia_m: 18,
        entregado_en: "2026-11-15T12:00:00Z",
        requiere_justificacion: false,
      }),
      eventos: [
        makeFakeEvento({
          id: "evt-entrega",
          garantia_id: "gar-2",
          articulo_ref: "art-2",
          tipo: "folio_entregado",
          description: "Entregado al cliente",
          distancia_entrega_m: 18,
          auditoria_gps: "sin_desvio",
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

    renderConGarantias(<GarantiasOficinaScreen />, { port });

    const celdaFolio = await screen.findByText("GA-0888", {}, { timeout: 5000 });
    await user.click(celdaFolio);

    expect(
      await screen.findByText("COM-06", {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByText("Ruta").parentElement).toHaveTextContent("Taller");
    expect(
      screen.getByRole("list", { name: "Ruta del artículo COM-06" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Historial/ }));
    expect(screen.getByText("Firma de conformidad")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Ver firma de conformidad" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Distancia de entrega: 18 m/)).toBeInTheDocument();
    expect(screen.getByText(/ubicación aproximada/i)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Auditoría" }));
    expect(screen.getByText("Auditoría GPS de entregas")).toBeInTheDocument();
    expect(screen.getByText("Sin desvío")).toBeInTheDocument();
    expect(
      screen.getAllByText(/ubicación aproximada/i).length,
    ).toBeGreaterThan(0);
  });
});

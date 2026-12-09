import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import {
  FakeGarantiasPort,
  makeFakeArticulo,
  makeFakeCatalogosGarantias,
  makeFakeDetalleGarantia,
  makeFakeEvento,
  makeFakeGarantia,
} from "../../application/__tests__/fakeGarantiasPort";
import { derivarFaseGarantia } from "../../domain/fase";
import { DomainError } from "../../domain/errors";
import { renderConGarantias } from "../../test/renderConGarantias";
import { FaseGarantiaAnillo } from "../FaseGarantiaAnillo";
import { FaseGarantiaCell } from "../FaseGarantiaCell";

describe("FaseGarantiaAnillo y FaseGarantiaCell", () => {
  const catalogos = makeFakeCatalogosGarantias();
  const ahora = new Date("2026-12-09T18:00:00Z");

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("dibuja el anillo según fase, pista punteada al estar detenido, palomita en cerrado y X en cancelado", () => {
    const enProcesoDetenido = makeFakeGarantia({
      estado: "en_proceso",
      fase_desde: "2026-11-27T12:00:00Z",
      dias_en_fase: 12,
      detenido: true,
    });
    const faseDetenida = derivarFaseGarantia(
      enProcesoDetenido,
      catalogos,
      ahora,
    );

    const { rerender } = renderConGarantias(
      <FaseGarantiaAnillo fase={faseDetenida} />,
      { catalogos },
    );

    const svgDetenido = screen.getByTestId("fase-anillo");
    expect(svgDetenido.getAttribute("data-arcos")).toBe("2");
    expect(svgDetenido.getAttribute("data-tono")).toBe("detenido");
    expect(
      svgDetenido.querySelector("[data-pista]")?.getAttribute("data-pista"),
    ).toBe("punteada");

    const normal = makeFakeGarantia({
      estado: "listo_entrega",
      fase_desde: "2026-12-09T13:00:00Z",
      dias_en_fase: 0,
      detenido: false,
    });
    rerender(<FaseGarantiaAnillo fase={derivarFaseGarantia(normal, catalogos, ahora)} />);
    expect(screen.getByTestId("fase-anillo").getAttribute("data-tono")).toBe(
      "listo_entrega",
    );
    expect(
      screen
        .getByTestId("fase-anillo")
        .querySelector("[data-pista]")
        ?.getAttribute("data-pista"),
    ).toBe("continua");

    const cerrada = makeFakeGarantia({
      estado: "cerrado",
      cerrado_en: "2026-12-03T18:00:00Z",
    });
    rerender(
      <FaseGarantiaCell
        garantia={cerrada}
        fase={derivarFaseGarantia(cerrada, catalogos, ahora)}
      />,
    );
    expect(screen.getByTestId("fase-cifra")).toHaveTextContent("5");
    expect(screen.getByText("Cerrado")).toBeInTheDocument();

    const cancelada = makeFakeGarantia({
      estado: "cancelado",
      fase_alcanzada: 2,
    });
    rerender(
      <FaseGarantiaCell
        garantia={cancelada}
        fase={derivarFaseGarantia(cancelada, catalogos, ahora)}
      />,
    );
    expect(screen.getByTestId("fase-cifra")).toHaveTextContent("—");
    expect(screen.getByTestId("fase-meta")).toHaveTextContent(
      "llegó a en proceso",
    );
  });

  it("muestra meta compacta cuando detenido en modo compact=true", () => {
    const garantia = makeFakeGarantia({
      estado: "en_proceso",
      fase_desde: "2026-11-27T12:00:00Z",
      dias_en_fase: 12,
      detenido: true,
    });
    const fase = derivarFaseGarantia(garantia, catalogos, ahora);

    renderConGarantias(
      <FaseGarantiaCell garantia={garantia} fase={fase} compact />,
      { catalogos },
    );

    expect(screen.getByTestId("fase-meta-compacta")).toHaveTextContent("12 d");
    expect(screen.queryByTestId("fase-meta")).toBeNull();
  });

  it("espera 180 ms de hover antes de abrir la bitácora y no dispara petición si el cursor sale antes", async () => {
    vi.useFakeTimers();
    const port = new FakeGarantiasPort();
    const garantia = makeFakeGarantia({
      id: "gar-hover",
      folio: "GA-002781",
      estado: "en_proceso",
      fase_desde: "2026-11-27T12:00:00Z",
      dias_en_fase: 12,
      detenido: true,
      articulos: [
        makeFakeArticulo({
          ruta: "proveedor",
          etapa: "enviado_proveedor",
        }),
      ],
    });
    port.obtenerResponse = makeFakeDetalleGarantia({
      garantia,
      eventos: [
        makeFakeEvento({
          id: "e-1",
          garantia_id: "gar-hover",
          tipo: "folio_abierto",
          created_at: "2026-11-25T18:10:00Z",
        }),
        makeFakeEvento({
          id: "e-2",
          garantia_id: "gar-hover",
          tipo: "etapa_avanzada",
          etapa_hasta: "enviado_proveedor",
          created_at: "2026-11-29T16:00:00Z",
        }),
      ],
    });

    const fase = derivarFaseGarantia(garantia, catalogos, ahora);
    renderConGarantias(<FaseGarantiaCell garantia={garantia} fase={fase} />, {
      port,
      catalogos,
    });

    const disparador = screen.getByRole("button", {
      name: /Fase: En proceso, hace 12 d, detenido/,
    });

    // Entrar y salir antes de 180 ms no abre ni llama al servidor.
    fireEvent.mouseEnter(disparador);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    fireEvent.mouseLeave(disparador);
    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(port.obtenerCalls).toHaveLength(0);

    // Permanecer >= 180 ms abre el popover y consulta el detalle.
    fireEvent.mouseEnter(disparador);
    await act(async () => {
      vi.advanceTimersByTime(180);
      await Promise.resolve();
      await Promise.resolve();
    });

    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveTextContent("Bitácora · GA-002781");
    expect(tooltip).toHaveTextContent("Detenido · 12 d");
    expect(
      within(tooltip).getByRole("list", { name: "Bitácora de la garantía" }),
    ).toBeInTheDocument();
    expect(tooltip).toHaveTextContent("Enviado a proveedor");
    expect(port.obtenerCalls).toHaveLength(1);
  });

  it("permite abrir y cerrar la bitácora con teclado (Enter y Escape) y muestra error si falla", async () => {
    const port = new FakeGarantiasPort();
    port.queueError(
      "obtener",
      new DomainError("http_500", "Sin conexión con el servidor."),
    );

    const garantia = makeFakeGarantia({
      id: "gar-kbd",
      folio: "GA-002799",
      estado: "abierto",
    });
    const fase = derivarFaseGarantia(garantia, catalogos, ahora);

    renderConGarantias(<FaseGarantiaCell garantia={garantia} fase={fase} />, {
      port,
      catalogos,
    });

    const disparador = screen.getByRole("button", { name: /Fase: Abierto/ });
    fireEvent.keyDown(disparador, { key: "Enter" });

    expect(
      await screen.findByText("No se pudo leer la bitácora"),
    ).toBeInTheDocument();
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveTextContent("Sin conexión con el servidor.");

    fireEvent.keyDown(disparador, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});

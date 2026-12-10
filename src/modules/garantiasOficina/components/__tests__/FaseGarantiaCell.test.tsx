import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import {
  FakeGarantiasPort,
  makeFakeCatalogosGarantias,
  makeFakeGarantia,
  makeFakeSeguimiento,
} from "../../application/__tests__/fakeGarantiasPort";
import { derivarFaseGarantia } from "../../domain/fase";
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

  it("dibuja el anillo según fase con proporción exacta sobre 5 pasos, pista punteada al estar detenido, palomita en cerrado y X en cancelado", () => {
    const circunferencia = 2 * Math.PI * 11;

    const enProcesoDetenido = makeFakeGarantia({
      estado: "en_proceso",
      seguimiento: makeFakeSeguimiento({
        fase: 2,
        fase_etiqueta: "En proceso",
        en_fase_desde: "2026-11-27T12:00:00Z",
        dias_en_fase: 12,
        detenido: true,
      }),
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

    // Detecta mutación si el anillo se divide entre 4 en vez de 5 (arcos = 2 => 2/5 de circunferencia).
    const arcoProgreso2 = svgDetenido.querySelector(
      'g[transform="rotate(-90 14 14)"] circle',
    );
    const dash2 = arcoProgreso2?.getAttribute("stroke-dasharray")?.split(" ");
    expect(dash2).toHaveLength(2);
    expect(Number(dash2?.[0])).toBeCloseTo((circunferencia * 2) / 5, 4);
    expect(Number(dash2?.[1])).toBeCloseTo(circunferencia, 4);

    const normal = makeFakeGarantia({
      estado: "listo_entrega",
      seguimiento: makeFakeSeguimiento({
        fase: 3,
        fase_etiqueta: "Listo para entrega",
        en_fase_desde: "2026-12-09T13:00:00Z",
        dias_en_fase: 0,
        detenido: false,
      }),
    });
    rerender(
      <FaseGarantiaAnillo fase={derivarFaseGarantia(normal, catalogos, ahora)} />,
    );
    expect(screen.getByTestId("fase-anillo").getAttribute("data-tono")).toBe(
      "listo_entrega",
    );
    expect(
      screen
        .getByTestId("fase-anillo")
        .querySelector("[data-pista]")
        ?.getAttribute("data-pista"),
    ).toBe("continua");
    const arcoProgreso3 = screen
      .getByTestId("fase-anillo")
      .querySelector('g[transform="rotate(-90 14 14)"] circle');
    const dash3 = arcoProgreso3?.getAttribute("stroke-dasharray")?.split(" ");
    expect(Number(dash3?.[0])).toBeCloseTo((circunferencia * 3) / 5, 4);

    const cerrada = makeFakeGarantia({
      estado: "cerrado",
      cerrado_en: "2026-12-03T18:00:00Z",
      seguimiento: makeFakeSeguimiento({
        fase: 5,
        fase_etiqueta: "Cerrado",
        en_fase_desde: "2026-12-03T18:00:00Z",
        dias_en_fase: 0,
        detenido: false,
      }),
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
      cerrado_en: "2026-12-04T18:00:00Z",
      seguimiento: makeFakeSeguimiento({
        fase: undefined,
        fase_etiqueta: "Cancelado",
        en_fase_desde: "2026-12-04T18:00:00Z",
        dias_en_fase: 0,
        detenido: false,
      }),
    });
    rerender(
      <FaseGarantiaCell
        garantia={cancelada}
        fase={derivarFaseGarantia(cancelada, catalogos, ahora)}
      />,
    );
    expect(screen.getByTestId("fase-cifra")).toHaveTextContent("—");
    expect(screen.getByText("Cancelado")).toBeInTheDocument();
  });

  it("muestra meta compacta cuando detenido en modo compact=true", () => {
    const garantia = makeFakeGarantia({
      estado: "en_proceso",
      seguimiento: makeFakeSeguimiento({
        fase: 2,
        fase_etiqueta: "En proceso",
        en_fase_desde: "2026-11-27T12:00:00Z",
        dias_en_fase: 12,
        detenido: true,
      }),
    });
    const fase = derivarFaseGarantia(garantia, catalogos, ahora);

    renderConGarantias(
      <FaseGarantiaCell garantia={garantia} fase={fase} compact />,
      { catalogos },
    );

    expect(screen.getByTestId("fase-meta-compacta")).toHaveTextContent("12 d");
    expect(screen.queryByTestId("fase-meta")).toBeNull();
  });

  it("espera 180 ms de hover antes de abrir la bitácora y la pinta desde seguimiento.hitos sin llamar a obtener", async () => {
    vi.useFakeTimers();
    const port = new FakeGarantiasPort();
    const garantia = makeFakeGarantia({
      id: "gar-hover",
      folio: "GA-002781",
      estado: "en_proceso",
      seguimiento: makeFakeSeguimiento({
        fase: 2,
        fase_etiqueta: "En proceso",
        en_fase_desde: "2026-11-27T12:00:00Z",
        dias_en_fase: 12,
        dias_sin_movimiento: 10,
        detenido: true,
        hitos: [
          {
            codigo: "folio_abierto",
            etiqueta: "Folio abierto",
            fecha: "2026-11-25T18:10:00Z",
            estado: "hecho",
          },
          {
            codigo: "enviado_proveedor",
            etiqueta: "Enviado a proveedor",
            fecha: "2026-11-29T16:00:00Z",
            estado: "actual",
          },
          {
            codigo: "dictamen_recibido",
            etiqueta: "Dictamen recibido",
            estado: "pendiente",
          },
        ],
      }),
    });

    const fase = derivarFaseGarantia(garantia, catalogos, ahora);
    renderConGarantias(<FaseGarantiaCell garantia={garantia} fase={fase} />, {
      port,
      catalogos,
    });

    const disparador = screen.getByRole("button", {
      name: /Fase: En proceso, hace 12 d, detenido/,
    });

    // Entrar y salir antes de 180 ms no abre el popover.
    fireEvent.mouseEnter(disparador);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    fireEvent.mouseLeave(disparador);
    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(screen.queryByRole("tooltip")).toBeNull();

    // Permanecer >= 180 ms abre el popover con los hitos del seguimiento sin consultar /garantias/{id}.
    fireEvent.mouseEnter(disparador);
    await act(async () => {
      vi.advanceTimersByTime(180);
      await Promise.resolve();
    });

    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveTextContent("Bitácora · GA-002781");
    expect(tooltip).toHaveTextContent("Detenido · 12 d");
    expect(
      within(tooltip).getByRole("list", { name: "Bitácora de la garantía" }),
    ).toBeInTheDocument();
    expect(tooltip).toHaveTextContent("Enviado a proveedor");
    expect(tooltip).toHaveTextContent("Dictamen recibido");
    expect(port.obtenerCalls).toHaveLength(0);
  });

  it("permite abrir y cerrar la bitácora con teclado (Enter y Escape)", () => {
    const port = new FakeGarantiasPort();
    const garantia = makeFakeGarantia({
      id: "gar-kbd",
      folio: "GA-002799",
      estado: "abierto",
      seguimiento: makeFakeSeguimiento({
        fase: 1,
        fase_etiqueta: "Abierto",
        en_fase_desde: "2026-12-08T18:00:00Z",
        dias_en_fase: 1,
        detenido: false,
      }),
    });
    const fase = derivarFaseGarantia(garantia, catalogos, ahora);

    renderConGarantias(<FaseGarantiaCell garantia={garantia} fase={fase} />, {
      port,
      catalogos,
    });

    const disparador = screen.getByRole("button", { name: /Fase: Abierto/ });
    fireEvent.keyDown(disparador, { key: "Enter" });

    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveTextContent("Bitácora · GA-002799");
    expect(tooltip).toHaveTextContent("Folio abierto");
    expect(port.obtenerCalls).toHaveLength(0);

    fireEvent.keyDown(disparador, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import {
  makeFakeCatalogosGarantias,
  makeFakeGarantia,
  makeFakeSeguimiento,
} from "../../application/__tests__/fakeGarantiasPort";
import { construirPasosFolioDetalle } from "../bitacora";

describe("domain/bitacora", () => {
  const catalogos = makeFakeCatalogosGarantias();
  const ahora = new Date("2026-12-09T16:00:00Z");

  it("construye la línea de 5 pasos del detalle usando garantia.seguimiento del API", () => {
    const garantia = makeFakeGarantia({
      estado: "en_proceso",
      created_at: "2026-12-05T16:12:00Z",
      seguimiento: makeFakeSeguimiento({
        fase: 2,
        fase_etiqueta: "En proceso",
        en_fase_desde: "2026-12-06T16:00:00Z",
        dias_en_fase: 3,
        detenido: false,
        hitos: [
          {
            codigo: "folio_abierto",
            etiqueta: "Folio abierto",
            fecha: "2026-12-05T16:12:00Z",
            estado: "hecho",
          },
          {
            codigo: "en_revision",
            etiqueta: "En revisión",
            fecha: "2026-12-06T16:00:00Z",
            estado: "actual",
          },
        ],
      }),
    });

    const { pasos, pasoActualResumen } = construirPasosFolioDetalle(
      garantia,
      [],
      catalogos,
      ahora,
    );

    expect(pasos).toHaveLength(5);
    expect(pasos.map((p) => [p.etiqueta, p.estado])).toEqual([
      ["Abierto", "completado"],
      ["En proceso", "actual"],
      ["Listo para entrega", "pendiente"],
      ["Entregado", "pendiente"],
      ["Cerrado", "pendiente"],
    ]);
    expect(pasoActualResumen).toContain("En proceso");
  });

  it("marca cancelado en el carril correspondiente y cerrado con todos completados", () => {
    const cancelada = makeFakeGarantia({
      estado: "cancelado",
      cerrado_en: "2026-12-08T10:00:00Z",
      seguimiento: makeFakeSeguimiento({
        fase: undefined,
        fase_etiqueta: "Cancelado",
        en_fase_desde: "2026-12-08T10:00:00Z",
      }),
    });
    const resCancelada = construirPasosFolioDetalle(
      cancelada,
      [],
      catalogos,
      ahora,
    );
    expect(resCancelada.pasos[0].estado).toBe("cancelado");
    expect(resCancelada.pasoActualResumen).toContain("Cancelado");

    const cerrada = makeFakeGarantia({
      estado: "cerrado",
      cerrado_en: "2026-12-08T18:00:00Z",
      seguimiento: makeFakeSeguimiento({
        fase: 5,
        fase_etiqueta: "Cerrado",
        en_fase_desde: "2026-12-08T18:00:00Z",
      }),
    });
    const resCerrada = construirPasosFolioDetalle(
      cerrada,
      [],
      catalogos,
      ahora,
    );
    expect(resCerrada.pasos.every((p) => p.estado === "completado")).toBe(true);
    expect(resCerrada.pasoActualResumen).toBe("Cerrado · Garantía concluida");
  });
});

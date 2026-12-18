import { describe, expect, it } from "vitest";
import {
  makeFakeCatalogosGarantias,
  makeFakeGarantia,
  makeFakeSeguimiento,
} from "../../application/__tests__/fakeGarantiasPort";
import {
  derivarFaseGarantia,
  diasAbiertoGarantia,
  formatearDiaCortoGarantia,
  formatearFechaCortaGarantia,
  textoRelativoGarantia,
} from "../fase";

describe("domain/fase", () => {
  const catalogos = makeFakeCatalogosGarantias();
  const ahora = new Date("2026-12-09T18:00:00Z");

  it("formatea fechas cortas en zona fija de negocio America/Mexico_City", () => {
    // 2026-12-09T00:10:00Z equivale a 08/12 18:10 en CDMX (-06:00)
    expect(formatearFechaCortaGarantia("2026-12-09T00:10:00Z")).toBe(
      "08/12 18:10",
    );
    expect(formatearDiaCortoGarantia("2026-12-09T00:10:00Z")).toBe("08/12");
  });

  it("formatea texto relativo en minutos, horas y días", () => {
    expect(textoRelativoGarantia(12 * 60_000)).toBe("hace 12 min");
    expect(textoRelativoGarantia(5 * 3_600_000)).toBe("hace 5 h");
    expect(textoRelativoGarantia(12 * 86_400_000)).toBe("hace 12 d");
  });

  it("proyecta fase, detenido y días en fase directamente desde garantia.seguimiento", () => {
    const abiertoReciente = makeFakeGarantia({
      estado: "abierto",
      seguimiento: makeFakeSeguimiento({
        fase: 1,
        fase_etiqueta: "Abierto",
        en_fase_desde: "2026-12-08T18:00:00Z",
        dias_en_fase: 1,
        detenido: false,
      }),
    });
    expect(derivarFaseGarantia(abiertoReciente, catalogos, ahora)).toEqual({
      kind: "abierto",
      numero: 1,
      nombre: "Abierto",
      arcos: 1,
      enCarril: true,
      detenido: false,
      diasEnFase: 1,
      meta: "hace 1 d",
      metaCompacta: null,
    });

    const abiertoDetenido = makeFakeGarantia({
      estado: "abierto",
      seguimiento: makeFakeSeguimiento({
        fase: 1,
        fase_etiqueta: "Abierto",
        en_fase_desde: "2026-12-07T18:00:00Z",
        dias_en_fase: 2, // API usa >= umbral_dias (2)
        detenido: true,
        umbral_dias: 2,
      }),
    });
    expect(derivarFaseGarantia(abiertoDetenido, catalogos, ahora)).toMatchObject({
      numero: 1,
      detenido: true,
      diasEnFase: 2,
      metaCompacta: "2 d",
    });

    const enProcesoNoDetenidoPeseAlTiempo = makeFakeGarantia({
      estado: "en_proceso",
      seguimiento: makeFakeSeguimiento({
        fase: 2,
        fase_etiqueta: "En proceso",
        en_fase_desde: "2026-11-27T12:00:00Z", // El cliente no recalcula por umbral propio
        dias_en_fase: 12,
        detenido: false,
      }),
    });
    expect(
      derivarFaseGarantia(enProcesoNoDetenidoPeseAlTiempo, catalogos, ahora),
    ).toMatchObject({
      kind: "en_proceso",
      numero: 2,
      nombre: "En proceso",
      detenido: false,
      diasEnFase: 12,
      meta: "hace 12 d",
      metaCompacta: null,
    });

    const listoEntrega = makeFakeGarantia({
      estado: "listo_entrega",
      seguimiento: makeFakeSeguimiento({
        fase: 3,
        fase_etiqueta: "Listo para entrega",
        en_fase_desde: "2026-12-09T13:00:00Z",
        dias_en_fase: 0,
        detenido: false,
      }),
    });
    expect(derivarFaseGarantia(listoEntrega, catalogos, ahora)).toMatchObject({
      kind: "listo_entrega",
      numero: 3,
      nombre: "Listo para entrega",
      detenido: false,
      meta: "hace 5 h",
    });

    const entregado = makeFakeGarantia({
      estado: "entregado",
      seguimiento: makeFakeSeguimiento({
        fase: 4,
        fase_etiqueta: "Entregado",
        en_fase_desde: "2026-12-09T00:10:00Z",
        dias_en_fase: 0,
        detenido: false,
      }),
    });
    expect(derivarFaseGarantia(entregado, catalogos, ahora)).toMatchObject({
      kind: "entregado",
      numero: 4,
      nombre: "Entregado",
      detenido: false,
      meta: "08/12 18:10",
    });

    const cerrado = makeFakeGarantia({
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
    expect(derivarFaseGarantia(cerrado, catalogos, ahora)).toMatchObject({
      kind: "cerrado",
      numero: 5,
      nombre: "Cerrado",
      detenido: false,
      meta: "03/12 12:00",
    });
  });

  it("maneja cancelado sin fase en seguimiento y folios sin seguimiento sin inventar cálculos", () => {
    const cancelado = makeFakeGarantia({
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
    expect(derivarFaseGarantia(cancelado, catalogos, ahora)).toEqual({
      kind: "cancelado",
      numero: null,
      nombre: "Cancelado",
      arcos: 1,
      enCarril: false,
      detenido: false,
      diasEnFase: null,
      meta: "04/12 12:00",
      metaCompacta: null,
    });

    const sinSeguimiento = makeFakeGarantia({
      estado: "en_proceso",
      created_at: "2026-11-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    });
    expect(derivarFaseGarantia(sinSeguimiento, catalogos, ahora)).toEqual({
      kind: "en_proceso",
      numero: 2,
      nombre: "En proceso",
      arcos: 2,
      enCarril: true,
      detenido: false,
      diasEnFase: null,
      meta: null,
      metaCompacta: null,
    });
  });

  it("calcula días abierto hasta el cierre", () => {
    const cerrada = makeFakeGarantia({
      estado: "cerrado",
      created_at: "2026-11-24T18:00:00Z",
      cerrado_en: "2026-12-09T18:00:00Z",
    });
    expect(diasAbiertoGarantia(cerrada, new Date("2026-12-20T00:00:00Z"))).toBe(
      15,
    );
  });
});

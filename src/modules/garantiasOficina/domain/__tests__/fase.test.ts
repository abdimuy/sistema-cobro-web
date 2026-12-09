import { describe, expect, it } from "vitest";
import {
  makeFakeArticulo,
  makeFakeCatalogosGarantias,
  makeFakeGarantia,
} from "../../application/__tests__/fakeGarantiasPort";
import {
  arcosAlcanzadosGarantia,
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

  it("deriva las 5 fases y señala detenido cuando rebasa el umbral", () => {
    const abiertoReciente = makeFakeGarantia({
      estado: "abierto",
      created_at: "2026-12-08T18:00:00Z",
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
      created_at: "2026-12-06T12:00:00Z", // > 2 d
    });
    expect(derivarFaseGarantia(abiertoDetenido, catalogos, ahora)).toMatchObject(
      {
        numero: 1,
        detenido: true,
        diasEnFase: 3,
        metaCompacta: "3 d",
      },
    );

    const enProcesoDetenido = makeFakeGarantia({
      estado: "en_proceso",
      fase_desde: "2026-11-27T12:00:00Z", // 12 d (> 10 d)
    });
    expect(
      derivarFaseGarantia(enProcesoDetenido, catalogos, ahora),
    ).toMatchObject({
      kind: "en_proceso",
      numero: 2,
      nombre: "En proceso",
      detenido: true,
      diasEnFase: 12,
      meta: "hace 12 d",
      metaCompacta: "12 d",
    });

    const listoEntrega = makeFakeGarantia({
      estado: "listo_entrega",
      fase_desde: "2026-12-09T13:00:00Z",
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
      fase_desde: "2026-12-09T00:10:00Z",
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
    });
    expect(derivarFaseGarantia(cerrado, catalogos, ahora)).toMatchObject({
      kind: "cerrado",
      numero: 5,
      nombre: "Cerrado",
      detenido: false,
      meta: "03/12 12:00",
    });
  });

  it("prioriza los campos calculados por el API (dias_en_fase, detenido, fase_alcanzada)", () => {
    const garantiaApi = makeFakeGarantia({
      estado: "en_proceso",
      fase_desde: "2026-12-08T18:00:00Z", // localmente sería 1 d y no detenido
      dias_en_fase: 14,
      detenido: true,
    });

    expect(derivarFaseGarantia(garantiaApi, catalogos, ahora)).toMatchObject({
      diasEnFase: 14,
      detenido: true,
      metaCompacta: "14 d",
    });

    const canceladoConFase = makeFakeGarantia({
      estado: "cancelado",
      fase_alcanzada: 2,
    });
    expect(
      derivarFaseGarantia(canceladoConFase, catalogos, ahora),
    ).toMatchObject({
      kind: "cancelado",
      numero: null,
      arcos: 2,
      enCarril: false,
      detenido: false,
      meta: "llegó a en proceso",
    });
  });

  it("no inventa meta usando updated_at cuando en_proceso no tiene fase_desde", () => {
    const sinFaseDesde = makeFakeGarantia({
      estado: "en_proceso",
      updated_at: "2026-12-01T00:00:00Z",
    });

    expect(derivarFaseGarantia(sinFaseDesde, catalogos, ahora)).toMatchObject({
      numero: 2,
      diasEnFase: null,
      detenido: false,
      meta: null,
    });
  });

  it("calcula arcos alcanzados en cancelado y días abierto hasta el cierre", () => {
    const canceladoEnApertura = makeFakeGarantia({
      estado: "cancelado",
      articulos: [makeFakeArticulo({ etapa: "registrado" })],
    });
    expect(arcosAlcanzadosGarantia(canceladoEnApertura)).toBe(1);

    const canceladoTrasAvanzar = makeFakeGarantia({
      estado: "cancelado",
      articulos: [makeFakeArticulo({ etapa: "en_revision" })],
    });
    expect(arcosAlcanzadosGarantia(canceladoTrasAvanzar)).toBe(2);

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

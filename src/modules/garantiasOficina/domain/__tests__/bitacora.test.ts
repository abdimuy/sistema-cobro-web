import { describe, expect, it } from "vitest";
import {
  makeFakeArticulo,
  makeFakeCatalogosGarantias,
  makeFakeEvento,
  makeFakeGarantia,
} from "../../application/__tests__/fakeGarantiasPort";
import { construirBitacoraFolio, construirPasosFolioDetalle } from "../bitacora";

describe("domain/bitacora", () => {
  const catalogos = makeFakeCatalogosGarantias();
  const ahora = new Date("2026-12-09T16:00:00Z");

  it("usa directamente la bitácora del API si viene informada", () => {
    const bitacoraApi = [
      {
        codigo: "folio_abierto",
        etiqueta: "Folio abierto",
        fecha: "2026-11-25T18:15:00Z",
        estado: "completado" as const,
      },
      {
        codigo: "enviado_proveedor",
        etiqueta: "Enviado a proveedor",
        fecha: "2026-11-29T16:00:00Z",
        estado: "actual" as const,
        dias_en_paso: 10,
        detenido: true,
      },
    ];

    const resultado = construirBitacoraFolio(
      makeFakeGarantia({ bitacora: bitacoraApi }),
      [],
      catalogos,
      ahora,
    );

    expect(resultado).toEqual(bitacoraApi);
  });

  it("construye bitácora con fechas reales, paso actual detenido y pasos pendientes según la ruta", () => {
    const garantia = makeFakeGarantia({
      estado: "en_proceso",
      origen: "cliente",
      created_at: "2026-11-25T18:15:00Z",
      fase_desde: "2026-11-29T16:00:00Z",
      dias_en_fase: 10,
      detenido: true,
      articulos: [
        makeFakeArticulo({
          ruta: "proveedor",
          etapa: "enviado_proveedor",
        }),
      ],
    });

    const eventos = [
      makeFakeEvento({
        id: "e-1",
        tipo: "folio_abierto",
        created_at: "2026-11-25T18:15:00Z",
      }),
      makeFakeEvento({
        id: "e-2",
        tipo: "etapa_avanzada",
        etapa_hasta: "recolectado",
        created_at: "2026-11-27T15:40:00Z",
      }),
      makeFakeEvento({
        id: "e-3",
        tipo: "etapa_avanzada",
        etapa_hasta: "en_revision",
        created_at: "2026-11-28T17:00:00Z",
      }),
      makeFakeEvento({
        id: "e-4",
        tipo: "diagnostico_registrado",
        etapa_hasta: "orden_generada",
        created_at: "2026-11-28T21:20:00Z",
      }),
      makeFakeEvento({
        id: "e-5",
        tipo: "etapa_avanzada",
        etapa_hasta: "enviado_proveedor",
        created_at: "2026-11-29T16:00:00Z",
      }),
    ];

    const bitacora = construirBitacoraFolio(garantia, eventos, catalogos, ahora);

    expect(bitacora[0]).toMatchObject({
      codigo: "folio_abierto",
      etiqueta: "Folio abierto",
      estado: "completado",
    });
    expect(bitacora.find((h) => h.codigo === "enviado_proveedor")).toEqual({
      codigo: "enviado_proveedor",
      etiqueta: "Enviado a proveedor",
      fecha: "2026-11-29T16:00:00Z",
      estado: "actual",
      dias_en_paso: 10,
      detenido: true,
    });
    expect(
      bitacora
        .filter((h) => h.estado === "pendiente")
        .map((h) => h.etiqueta),
    ).toEqual([
      "Dictamen recibido",
      "Reparado por proveedor",
      "Listo para entrega",
      "Entregado",
    ]);
  });

  it("cierra la bitácora sin pendientes cuando el folio fue cancelado", () => {
    const cancelada = makeFakeGarantia({
      estado: "cancelado",
      cerrado_en: "2026-12-01T12:00:00Z",
    });

    const hitos = construirBitacoraFolio(
      cancelada,
      [
        makeFakeEvento({
          id: "e-1",
          tipo: "folio_abierto",
          created_at: "2026-11-30T10:00:00Z",
        }),
        makeFakeEvento({
          id: "e-2",
          tipo: "folio_cancelado",
          created_at: "2026-12-01T12:00:00Z",
        }),
      ],
      catalogos,
      ahora,
    );

    expect(hitos.map((h) => h.codigo)).toEqual([
      "folio_abierto",
      "folio_cancelado",
    ]);
    expect(hitos[1]).toMatchObject({
      etiqueta: "Folio cancelado",
      estado: "cancelado",
    });
  });

  it("construye la línea de 5 pasos del encabezado del detalle con sus etiquetas", () => {
    const garantia = makeFakeGarantia({
      estado: "en_proceso",
      created_at: "2026-12-05T16:12:00Z",
      fase_desde: "2026-12-06T16:00:00Z",
    });
    const eventos = [
      makeFakeEvento({
        id: "e-1",
        tipo: "folio_abierto",
        created_at: "2026-12-05T16:12:00Z",
      }),
      makeFakeEvento({
        id: "e-2",
        tipo: "folio_en_proceso",
        created_at: "2026-12-06T16:00:00Z",
      }),
    ];

    const { pasos, pasoActualResumen } = construirPasosFolioDetalle(
      garantia,
      eventos,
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
});

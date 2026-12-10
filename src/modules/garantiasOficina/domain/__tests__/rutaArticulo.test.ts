import { describe, expect, it } from "vitest";
import {
  makeFakeArticulo,
  makeFakeCatalogosGarantias,
  makeFakeGarantia,
  makeFakeRutaArticulo,
} from "../../application/__tests__/fakeGarantiasPort";
import { construirRutaArticulo } from "../rutaArticulo";

describe("domain/rutaArticulo", () => {
  const catalogos = makeFakeCatalogosGarantias();

  it("proyecta directamente articulo.ruta_articulo sin reconstruir reglas desde eventos", () => {
    const garantia = makeFakeGarantia({ origen: "piso" });
    const articulo = makeFakeArticulo({
      ruta: "taller",
      etapa: "en_taller",
      ruta_articulo: makeFakeRutaArticulo({
        tipo: "taller",
        tipo_etiqueta: "Taller",
        pasos: [
          {
            codigo: "registrado",
            etiqueta: "Registrado",
            fecha: "2026-11-28T15:15:00Z",
            estado: "hecho",
          },
          {
            codigo: "en_taller",
            etiqueta: "En taller",
            fecha: "2026-12-02T15:00:00Z",
            estado: "actual",
          },
          {
            codigo: "reparado_taller",
            etiqueta: "Reparado en taller",
            estado: "pendiente",
          },
        ],
      }),
    });

    const ruta = construirRutaArticulo(garantia, articulo, [], catalogos);

    expect(ruta.resumen).toBe("Taller");
    expect(ruta.pasos).toEqual([
      {
        codigo: "registrado",
        etiqueta: "Registrado",
        fecha: "2026-11-28T15:15:00Z",
        estado: "completado",
      },
      {
        codigo: "en_taller",
        etiqueta: "En taller",
        fecha: "2026-12-02T15:00:00Z",
        estado: "actual",
      },
      {
        codigo: "reparado_taller",
        etiqueta: "Reparado en taller",
        fecha: null,
        estado: "pendiente",
      },
    ]);
  });

  it("marca segun_diagnostico y segun_destino como por_definir mientras están pendientes", () => {
    const articulo = makeFakeArticulo({
      ruta_articulo: makeFakeRutaArticulo({
        tipo: "antes_del_diagnostico",
        tipo_etiqueta: "Según el diagnóstico",
        pasos: [
          {
            codigo: "en_revision",
            etiqueta: "En revisión",
            fecha: "2026-12-01T16:40:00Z",
            estado: "actual",
          },
          {
            codigo: "segun_diagnostico",
            etiqueta: "Según el diagnóstico",
            estado: "pendiente",
          },
        ],
      }),
    });

    const ruta = construirRutaArticulo(
      makeFakeGarantia(),
      articulo,
      [],
      catalogos,
    );

    expect(ruta.resumen).toBe("Según el diagnóstico");
    expect(ruta.pasos[1]).toEqual({
      codigo: "segun_diagnostico",
      etiqueta: "Según el diagnóstico",
      fecha: null,
      estado: "por_definir",
    });
  });

  it("devuelve ruta vacía cuando el API aún no envía ruta_articulo", () => {
    const ruta = construirRutaArticulo(
      makeFakeGarantia(),
      makeFakeArticulo(),
      [],
      catalogos,
    );
    expect(ruta).toEqual({ pasos: [], resumen: "" });
  });
});

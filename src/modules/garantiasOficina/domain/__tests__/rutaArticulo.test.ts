import { describe, expect, it } from "vitest";
import {
  makeFakeArticulo,
  makeFakeCatalogosGarantias,
  makeFakeEvento,
  makeFakeGarantia,
} from "../../application/__tests__/fakeGarantiasPort";
import { construirRutaArticulo } from "../rutaArticulo";

describe("domain/rutaArticulo", () => {
  const catalogos = makeFakeCatalogosGarantias();

  it("antes del diagnóstico muestra 'Según el diagnóstico' y completa al final", () => {
    const garantia = makeFakeGarantia({ origen: "piso" });
    const articulo = makeFakeArticulo({
      etapa: "en_revision",
      created_at: "2026-12-05T16:00:00Z",
      updated_at: "2026-12-07T16:00:00Z",
    });

    const ruta = construirRutaArticulo(garantia, articulo, [], catalogos);

    expect(ruta.resumen).toBe("Se completa al registrar el diagnóstico");
    expect(ruta.pasos.map((p) => [p.etiqueta, p.estado])).toEqual([
      ["Registrado", "completado"],
      ["En revisión", "actual"],
      ["Según el diagnóstico", "por_definir"],
      ["Listo para entrega", "pendiente"],
      ["Reingresado a inventario", "pendiente"],
    ]);
  });

  it("construye la ruta de proveedor con quién decidió y fechas reales", () => {
    const garantia = makeFakeGarantia({ origen: "piso" });
    const articulo = makeFakeArticulo({
      id: "art-1",
      ruta: "proveedor",
      etapa: "enviado_proveedor",
      created_at: "2026-12-05T10:00:00Z",
      updated_at: "2026-12-09T10:00:00Z",
    });
    const eventos = [
      makeFakeEvento({
        id: "e-1",
        articulo_ref: "art-1",
        tipo: "etapa_avanzada",
        etapa_hasta: "en_revision",
        created_at: "2026-12-07T10:00:00Z",
      }),
      makeFakeEvento({
        id: "e-2",
        articulo_ref: "art-1",
        tipo: "diagnostico_registrado",
        etapa_hasta: "orden_generada",
        rol_decisor: "oficina",
        created_at: "2026-12-08T10:00:00Z",
      }),
      makeFakeEvento({
        id: "e-3",
        articulo_ref: "art-1",
        tipo: "etapa_avanzada",
        etapa_hasta: "enviado_proveedor",
        created_at: "2026-12-09T10:00:00Z",
      }),
    ];

    const ruta = construirRutaArticulo(garantia, articulo, eventos, catalogos);

    expect(ruta.resumen).toBe("Proveedor · Oficina decidió");
    expect(ruta.pasos.map((p) => [p.codigo, p.estado])).toEqual([
      ["registrado", "completado"],
      ["en_revision", "completado"],
      ["orden_generada", "completado"],
      ["enviado_proveedor", "actual"],
      ["dictamen_recibido", "pendiente"],
      ["reparado_proveedor", "pendiente"],
      ["listo_entrega", "pendiente"],
      ["reingresado_inventario", "pendiente"],
    ]);
  });

  it("construye la ruta de taller para cliente con terminal entregado", () => {
    const garantia = makeFakeGarantia({ origen: "cliente" });
    const articulo = makeFakeArticulo({
      id: "art-1",
      ruta: "taller",
      etapa: "en_taller",
    });
    const eventos = [
      makeFakeEvento({
        id: "e-diag",
        articulo_ref: "art-1",
        tipo: "diagnostico_registrado",
        etapa_hasta: "en_taller",
        rol_decisor: "tecnica",
        created_at: "2026-12-08T10:00:00Z",
      }),
    ];

    const ruta = construirRutaArticulo(garantia, articulo, eventos, catalogos);

    expect(ruta.resumen).toBe("Taller · Técnica decidió");
    expect(ruta.pasos.map((p) => p.codigo)).toEqual([
      "registrado",
      "en_revision",
      "en_taller",
      "reparado_taller",
      "listo_entrega",
      "entregado",
    ]);
  });

  it("construye la ruta de cambio físico en espera de destino y tras registrar desenlace", () => {
    const garantia = makeFakeGarantia({ origen: "piso" });
    const enEspera = makeFakeArticulo({
      id: "art-orig",
      etapa: "standby",
    });

    const rutaEspera = construirRutaArticulo(garantia, enEspera, [], catalogos);
    expect(rutaEspera.resumen).toBe("Cambio físico · se entrega el reemplazo");
    expect(rutaEspera.pasos.map((p) => [p.codigo, p.estado])).toEqual([
      ["registrado", "completado"],
      ["en_revision", "completado"],
      ["cambio_autorizado", "completado"],
      ["standby", "actual"],
      ["destino_pendiente", "por_definir"],
    ]);

    const conDestino = makeFakeArticulo({
      id: "art-orig",
      etapa: "segunda_mano",
      desenlace: "segunda_mano",
      cerrado_en: "2026-12-09T12:00:00Z",
    });
    const rutaFinal = construirRutaArticulo(garantia, conDestino, [], catalogos);
    expect(rutaFinal.pasos.map((p) => [p.codigo, p.estado])).toEqual([
      ["registrado", "completado"],
      ["en_revision", "completado"],
      ["cambio_autorizado", "completado"],
      ["standby", "completado"],
      ["segunda_mano", "completado"],
    ]);
  });

  it("usa ruta_pasos directa del API cuando ya viene informada", () => {
    const pasosApi = [
      {
        codigo: "registrado",
        etiqueta: "Registrado",
        fecha: "2026-12-05T10:00:00Z",
        estado: "completado" as const,
      },
      {
        codigo: "en_taller",
        etiqueta: "En taller",
        fecha: "2026-12-08T10:00:00Z",
        estado: "actual" as const,
      },
    ];
    const ruta = construirRutaArticulo(
      makeFakeGarantia(),
      makeFakeArticulo({ ruta: "taller", ruta_pasos: pasosApi }),
      [],
      catalogos,
    );

    expect(ruta.pasos).toEqual(pasosApi);
  });
});

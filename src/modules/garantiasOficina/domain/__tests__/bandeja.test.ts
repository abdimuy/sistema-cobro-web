import { describe, expect, it } from "vitest";
import {
  makeFakeArticulo,
  makeFakeCatalogosGarantias,
  makeFakeGarantia,
  makeFakeSeguimiento,
} from "../../application/__tests__/fakeGarantiasPort";
import { construirResumenFilaBandeja } from "../bandeja";

describe("domain/bandeja", () => {
  const catalogos = makeFakeCatalogosGarantias();

  it("construye resumen de fila proyectando seguimiento.siguiente_paso, cliente_nombre, seguimiento.articulo_principal y vista", () => {
    const resumen = construirResumenFilaBandeja(
      makeFakeGarantia({
        folio: "GA-002781",
        origen: "cliente",
        cliente_id: 24037,
        cliente_nombre: "Martha Elena Cisneros",
        ciudad: "Zamora",
        estado: "en_proceso",
        created_at: "2026-12-05T10:12:00Z",
        seguimiento: makeFakeSeguimiento({
          fase: 2,
          fase_etiqueta: "En proceso",
          en_fase_desde: "2026-12-05T10:12:00Z",
          dias_en_fase: 4,
          detenido: false,
          siguiente_paso: {
            accion: "avanzar_articulo",
            etiqueta: "Recibir dictamen",
            articulo_id: "art-1",
            etapa_destino: "dictamen_recibido",
          },
          vista: { codigo: "proveedor_taller", etiqueta: "Proveedor y taller" },
          articulo_principal: "Lavadora 19 kg",
        }),
        articulos: [
          makeFakeArticulo({ description: "Otro texto", etapa: "enviado_proveedor" }),
          makeFakeArticulo({ id: "art-2", description: "Puerta extra", etapa: "en_revision" }),
        ],
      }),
      catalogos,
      new Date("2026-12-09T18:00:00Z"),
    );

    expect(resumen).toMatchObject({
      clienteEtiqueta: "Martha Elena Cisneros",
      articuloPrincipal: "Lavadora 19 kg",
      articulosExtra: 1,
      ciudad: "Zamora",
      siguientePaso: "Recibir dictamen",
      vista: "proveedor_taller",
      diasAbierto: 4,
    });
    expect(resumen.fase.nombre).toBe("En proceso");
  });

  it("resuelve clienteEtiqueta y vista en folios sin cliente_nombre o sin seguimiento", () => {
    const clienteSinNombre = construirResumenFilaBandeja(
      makeFakeGarantia({
        origen: "cliente",
        cliente_id: 24001,
        ciudad: "Uruapan",
      }),
      catalogos,
    );
    expect(clienteSinNombre.clienteEtiqueta).toBe("Cliente #24001");
    expect(clienteSinNombre.siguientePaso).toBeNull();
    expect(clienteSinNombre.vista).toBeNull();

    const pisoSinSeguimiento = construirResumenFilaBandeja(
      makeFakeGarantia({
        origen: "piso",
        cliente_id: undefined,
        description: "Comedor 6 sillas",
      }),
      catalogos,
    );
    expect(pisoSinSeguimiento.clienteEtiqueta).toBe("Mueble de la tienda");
    expect(pisoSinSeguimiento.articuloPrincipal).toBe("Comedor 6 sillas");
  });
});

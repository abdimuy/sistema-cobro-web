import { describe, expect, it } from "vitest";
import {
  makeFakeArticulo,
  makeFakeCatalogosGarantias,
  makeFakeGarantia,
  makeFakeSeguimiento,
} from "../../application/__tests__/fakeGarantiasPort";
import {
  VISTAS_PENDIENTES_GARANTIA,
  calcularContadoresVistas,
  construirResumenFilaBandeja,
  filtrarGarantiasPorBusqueda,
  perteneceAVistaPendientes,
} from "../bandeja";

describe("domain/bandeja", () => {
  const catalogos = makeFakeCatalogosGarantias();

  it("expone código real proveedor_taller y lee vista únicamente desde seguimiento.vista.codigo", () => {
    expect(VISTAS_PENDIENTES_GARANTIA.map((v) => v.codigo)).toEqual([
      "todas",
      "por_recibir",
      "en_revision",
      "proveedor_taller",
      "por_entregar",
      "por_cerrar",
    ]);

    const conVistaApi = makeFakeGarantia({
      estado: "en_proceso",
      seguimiento: makeFakeSeguimiento({
        fase: 2,
        fase_etiqueta: "En proceso",
        vista: { codigo: "proveedor_taller", etiqueta: "Proveedor y taller" },
      }),
    });
    const sinVista = makeFakeGarantia({ estado: "cerrado" });

    expect(perteneceAVistaPendientes(sinVista, "todas")).toBe(true);
    expect(perteneceAVistaPendientes(conVistaApi, "proveedor_taller")).toBe(true);
    expect(perteneceAVistaPendientes(conVistaApi, "por_recibir")).toBe(false);
    expect(perteneceAVistaPendientes(sinVista, "por_recibir")).toBe(false);
  });

  it("usa los contadores del API cuando existen o cuenta solo por seguimiento.vista", () => {
    const items = [
      makeFakeGarantia({
        id: "1",
        seguimiento: makeFakeSeguimiento({
          vista: { codigo: "por_recibir", etiqueta: "Por recibir" },
        }),
      }),
      makeFakeGarantia({
        id: "2",
        seguimiento: makeFakeSeguimiento({
          vista: { codigo: "proveedor_taller", etiqueta: "Proveedor y taller" },
        }),
      }),
    ];

    expect(calcularContadoresVistas(items)).toEqual({
      todas: 2,
      por_recibir: 1,
      en_revision: 0,
      proveedor_taller: 1,
      por_entregar: 0,
      por_cerrar: 0,
    });

    const delApi = {
      todas: 21,
      por_recibir: 3,
      en_revision: 5,
      proveedor_taller: 7,
      por_entregar: 2,
      por_cerrar: 4,
    };
    expect(calcularContadoresVistas(items, delApi)).toEqual(delApi);
  });

  it("filtra compatibilidad por folio, cliente_nombre y artículos sin usar cliente_telefono", () => {
    const items = [
      makeFakeGarantia({
        id: "1",
        folio: "GA-002799",
        cliente_nombre: "José Luis Ramírez Ochoa",
        ciudad: "Uruapan",
        articulos: [
          makeFakeArticulo({
            clave: "SAL-MOD",
            description: "Sala modular Toscana",
          }),
        ],
      }),
      makeFakeGarantia({
        id: "2",
        folio: "GA-002781",
        cliente_nombre: "Martha Elena Cisneros",
        ciudad: "Zamora",
        articulos: [
          makeFakeArticulo({
            clave: "LAV-19",
            description: "Lavadora 19 kg",
          }),
        ],
      }),
    ];

    expect(filtrarGarantiasPorBusqueda(items, "jose luis").map((g) => g.id)).toEqual(["1"]);
    expect(filtrarGarantiasPorBusqueda(items, "lavadora").map((g) => g.id)).toEqual(["2"]);
    expect(filtrarGarantiasPorBusqueda(items, "GA-002781").map((g) => g.id)).toEqual(["2"]);
    expect(filtrarGarantiasPorBusqueda(items, "   ")).toHaveLength(2);
  });

  it("construye resumen de fila proyectando seguimiento.siguiente_paso, cliente_nombre y seguimiento.articulo_principal", () => {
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

    const sinNombreCliente = construirResumenFilaBandeja(
      makeFakeGarantia({
        origen: "cliente",
        cliente_id: 24001,
        ciudad: "Uruapan",
      }),
      catalogos,
    );
    expect(sinNombreCliente.clienteEtiqueta).toBe("Cliente #24001");
    expect(sinNombreCliente.siguientePaso).toBeNull();
  });
});

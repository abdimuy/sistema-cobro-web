import { describe, expect, it } from "vitest";
import {
  makeFakeArticulo,
  makeFakeCatalogosGarantias,
  makeFakeGarantia,
} from "../../application/__tests__/fakeGarantiasPort";
import {
  VISTAS_PENDIENTES_GARANTIA,
  calcularContadoresVistas,
  clasificarVistaPendientes,
  construirResumenFilaBandeja,
  filtrarGarantiasPorBusqueda,
  obtenerSiguientePasoGarantia,
  perteneceAVistaPendientes,
} from "../bandeja";

describe("domain/bandeja", () => {
  const catalogos = makeFakeCatalogosGarantias();

  it("clasifica correctamente las 5 vistas de pendientes", () => {
    expect(VISTAS_PENDIENTES_GARANTIA.map((v) => v.etiqueta)).toEqual([
      "Todas",
      "Por recibir",
      "En revisión",
      "Proveedor y taller",
      "Por entregar",
      "Por cerrar",
    ]);

    const gPorRecibir = makeFakeGarantia({ estado: "abierto" });
    const gRecolectado = makeFakeGarantia({
      estado: "en_proceso",
      articulos: [makeFakeArticulo({ etapa: "recolectado" })],
    });
    const gRevision = makeFakeGarantia({
      estado: "en_proceso",
      articulos: [makeFakeArticulo({ etapa: "en_revision" })],
    });
    const gProveedor = makeFakeGarantia({
      estado: "en_proceso",
      articulos: [makeFakeArticulo({ etapa: "dictamen_recibido" })],
    });
    const gTaller = makeFakeGarantia({
      estado: "en_proceso",
      articulos: [makeFakeArticulo({ etapa: "en_taller" })],
    });
    const gEntregar = makeFakeGarantia({ estado: "listo_entrega" });
    const gCerrar = makeFakeGarantia({ estado: "entregado" });
    const gCerrado = makeFakeGarantia({ estado: "cerrado" });
    const gCancelado = makeFakeGarantia({ estado: "cancelado" });

    expect(clasificarVistaPendientes(gPorRecibir)).toBe("por_recibir");
    expect(clasificarVistaPendientes(gRecolectado)).toBe("por_recibir");
    expect(clasificarVistaPendientes(gRevision)).toBe("en_revision");
    expect(clasificarVistaPendientes(gProveedor)).toBe("proveedor_y_taller");
    expect(clasificarVistaPendientes(gTaller)).toBe("proveedor_y_taller");
    expect(clasificarVistaPendientes(gEntregar)).toBe("por_entregar");
    expect(clasificarVistaPendientes(gCerrar)).toBe("por_cerrar");
    expect(clasificarVistaPendientes(gCerrado)).toBeNull();
    expect(clasificarVistaPendientes(gCancelado)).toBeNull();

    expect(perteneceAVistaPendientes(gCerrado, "todas")).toBe(true);
    expect(perteneceAVistaPendientes(gTaller, "proveedor_y_taller")).toBe(true);
    expect(perteneceAVistaPendientes(gTaller, "por_recibir")).toBe(false);
  });

  it("usa los contadores del API cuando existen y si no calcula desde la bandeja", () => {
    const items = [
      makeFakeGarantia({ id: "1", estado: "abierto" }),
      makeFakeGarantia({
        id: "2",
        estado: "en_proceso",
        articulos: [makeFakeArticulo({ etapa: "en_revision" })],
      }),
      makeFakeGarantia({
        id: "3",
        estado: "en_proceso",
        articulos: [makeFakeArticulo({ etapa: "en_taller" })],
      }),
      makeFakeGarantia({ id: "4", estado: "listo_entrega" }),
      makeFakeGarantia({ id: "5", estado: "entregado" }),
      makeFakeGarantia({ id: "6", estado: "cerrado" }),
    ];

    expect(calcularContadoresVistas(items)).toEqual({
      todas: 6,
      por_recibir: 1,
      en_revision: 1,
      proveedor_y_taller: 1,
      por_entregar: 1,
      por_cerrar: 1,
    });

    const delApi = {
      todas: 21,
      por_recibir: 3,
      en_revision: 5,
      proveedor_y_taller: 7,
      por_entregar: 2,
      por_cerrar: 4,
    };
    expect(calcularContadoresVistas(items, delApi)).toEqual(delApi);
  });

  it("filtra por folio, cliente, teléfono, ciudad y artículo sin importar acentos", () => {
    const items = [
      makeFakeGarantia({
        id: "1",
        folio: "GA-002799",
        cliente_nombre: "José Luis Ramírez Ochoa",
        cliente_telefono: "4521002233",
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
    expect(filtrarGarantiasPorBusqueda(items, "452100").map((g) => g.id)).toEqual(["1"]);
    expect(filtrarGarantiasPorBusqueda(items, "lavadora").map((g) => g.id)).toEqual(["2"]);
    expect(filtrarGarantiasPorBusqueda(items, "GA-002781").map((g) => g.id)).toEqual(["2"]);
    expect(filtrarGarantiasPorBusqueda(items, "zamora").map((g) => g.id)).toEqual(["2"]);
    expect(filtrarGarantiasPorBusqueda(items, "   ")).toHaveLength(2);
  });

  it("resuelve siguiente paso desde el API o según etapa/estado y construye resumen de fila", () => {
    expect(
      obtenerSiguientePasoGarantia(
        makeFakeGarantia({ siguiente_paso: "Paso personalizado del servidor" }),
        catalogos,
      ),
    ).toBe("Paso personalizado del servidor");

    expect(
      obtenerSiguientePasoGarantia(
        makeFakeGarantia({ origen: "cliente", estado: "abierto" }),
        catalogos,
      ),
    ).toBe("Espera recolección");

    expect(
      obtenerSiguientePasoGarantia(
        makeFakeGarantia({
          estado: "en_proceso",
          articulos: [makeFakeArticulo({ etapa: "en_revision" })],
        }),
        catalogos,
      ),
    ).toBe("Registrar diagnóstico");

    expect(
      obtenerSiguientePasoGarantia(
        makeFakeGarantia({
          estado: "en_proceso",
          articulos: [makeFakeArticulo({ etapa: "dictamen_recibido" })],
        }),
        catalogos,
      ),
    ).toBe("Registrar dictamen");

    expect(
      obtenerSiguientePasoGarantia(
        makeFakeGarantia({ estado: "listo_entrega", origen: "cliente" }),
        catalogos,
      ),
    ).toBe("Entrega el cobrador");

    expect(
      obtenerSiguientePasoGarantia(
        makeFakeGarantia({ estado: "cerrado" }),
        catalogos,
      ),
    ).toBeNull();

    const resumen = construirResumenFilaBandeja(
      makeFakeGarantia({
        folio: "GA-002790",
        origen: "piso",
        localidad: "Sucursal Uruapan",
        ciudad: "Uruapan",
        estado: "en_proceso",
        created_at: "2026-12-05T10:12:00Z",
        fase_desde: "2026-12-05T10:12:00Z",
        articulos: [
          makeFakeArticulo({ description: "Refrigerador 11 pies", etapa: "en_revision" }),
          makeFakeArticulo({ id: "art-2", description: "Puerta extra", etapa: "en_revision" }),
        ],
      }),
      catalogos,
      new Date("2026-12-09T18:00:00Z"),
    );

    expect(resumen).toMatchObject({
      clienteEtiqueta: "Sucursal Uruapan",
      articuloPrincipal: "Refrigerador 11 pies",
      articulosExtra: 1,
      ciudad: "Uruapan",
      siguientePaso: "Registrar diagnóstico",
      vista: "en_revision",
      diasAbierto: 4,
    });
    expect(resumen.fase.nombre).toBe("En proceso");
  });
});

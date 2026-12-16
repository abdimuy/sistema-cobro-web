import { describe, expect, it } from "vitest";
import { makeFakeCatalogosGarantias } from "../../application/__tests__/fakeGarantiasPort";
import {
  ETIQUETA_DESCONOCIDA,
  obtenerDesenlacesRegistrables,
  obtenerEtiquetaCatalogo,
  obtenerUbicacionesManuales,
  type ClaveCatalogoEtiquetas,
} from "../catalogos";

describe("domain/catalogos", () => {
  it("resuelve etiquetas desde el catálogo para las 14 categorías sin exponer códigos", () => {
    const catalogos = makeFakeCatalogosGarantias();

    const casos: Array<[ClaveCatalogoEtiquetas, string, string]> = [
      ["etapa", "registrado", "Registrado"],
      ["ubicacion", "taller", "Taller"],
      ["estado", "cancelado", "Cancelado"],
      ["tipo_evento", "entrega_fallida", "No se pudo entregar"],
      ["ruta", "taller", "Taller"],
      ["dictamen", "aceptada", "Aceptada"],
      ["rol_decisor", "tecnica", "Técnica"],
      ["desenlace", "merma", "Merma"],
      ["origen", "piso", "Piso"],
      ["estado_cuenta", "saldo_pendiente", "Saldo pendiente"],
      ["rol_articulo", "reemplazo", "Reemplazo"],
      ["auditoria_gps", "sin_ubicacion", "Sin ubicación"],
      ["tipo_imagen", "firma", "Firma"],
      ["motivo_no_entrega", "no_habia_nadie", "No había nadie"],
    ];

    expect(casos).toHaveLength(14);
    for (const [categoria, codigo, esperada] of casos) {
      expect(obtenerEtiquetaCatalogo(catalogos, categoria, codigo)).toBe(
        esperada,
      );
    }
  });

  it("devuelve respaldo genérico en español ante códigos desconocidos, vacíos o catálogo nulo", () => {
    const catalogos = makeFakeCatalogosGarantias();
    const categorias = Object.keys(
      ETIQUETA_DESCONOCIDA,
    ) as ClaveCatalogoEtiquetas[];

    expect(categorias).toHaveLength(14);
    for (const categoria of categorias) {
      const codigoDesconocido = `codigo_desconocido_${categoria}`;
      expect(
        obtenerEtiquetaCatalogo(catalogos, categoria, codigoDesconocido),
      ).toBe(ETIQUETA_DESCONOCIDA[categoria]);
      expect(obtenerEtiquetaCatalogo(catalogos, categoria, "   ")).toBe(
        ETIQUETA_DESCONOCIDA[categoria],
      );
      expect(obtenerEtiquetaCatalogo(null, categoria, "cualquiera")).toBe(
        ETIQUETA_DESCONOCIDA[categoria],
      );
      expect(ETIQUETA_DESCONOCIDA[categoria]).not.toContain("_");
    }
  });

  it("filtra únicamente los desenlaces con registrable: true", () => {
    const catalogos = makeFakeCatalogosGarantias();

    expect(obtenerDesenlacesRegistrables(catalogos)).toEqual([
      { codigo: "segunda_mano", etiqueta: "Segunda mano", registrable: true },
      { codigo: "desarmado", etiqueta: "Desarmado", registrable: true },
      { codigo: "merma", etiqueta: "Merma", registrable: true },
    ]);
    expect(obtenerDesenlacesRegistrables(null)).toEqual([]);
  });

  it("filtra únicamente las 5 ubicaciones manuales válidas y excluye la ubicación actual", () => {
    const catalogos = makeFakeCatalogosGarantias();

    expect(obtenerUbicacionesManuales(catalogos).map((u) => u.codigo)).toEqual([
      "en_transito",
      "almacen_revision",
      "taller",
      "proveedor",
      "almacen_segunda_mano",
    ]);
    expect(
      obtenerUbicacionesManuales(catalogos, "taller").map((u) => u.codigo),
    ).toEqual([
      "en_transito",
      "almacen_revision",
      "proveedor",
      "almacen_segunda_mano",
    ]);
    expect(obtenerUbicacionesManuales(null)).toEqual([]);
  });
});

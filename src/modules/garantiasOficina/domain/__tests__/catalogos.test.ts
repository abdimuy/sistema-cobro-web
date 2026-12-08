import { describe, expect, it } from "vitest";
import { makeFakeCatalogosGarantias } from "../../application/__tests__/fakeGarantiasPort";
import {
  ETIQUETA_DESCONOCIDA,
  obtenerDesenlacesRegistrables,
  obtenerEtiquetaCatalogo,
  type ClaveCatalogoEtiquetas,
} from "../catalogos";

describe("domain/catalogos", () => {
  it("resuelve etiquetas desde el catálogo para las 13 categorías sin exponer códigos", () => {
    const catalogos = makeFakeCatalogosGarantias();

    const casos: Array<[ClaveCatalogoEtiquetas, string, string]> = [
      ["etapa", "registrado", "Registrado"],
      ["ubicacion", "taller", "Taller"],
      ["estado", "cancelado", "Cancelado"],
      ["tipo_evento", "folio_cerrado", "Folio cerrado"],
      ["ruta", "taller", "Taller"],
      ["dictamen", "aceptada", "Aceptada"],
      ["rol_decisor", "tecnica", "Área técnica"],
      ["desenlace", "merma", "Merma"],
      ["origen", "piso", "Piso de tienda"],
      ["estado_cuenta", "saldo_pendiente", "Saldo pendiente"],
      ["rol_articulo", "reemplazo", "Artículo de reemplazo"],
      ["auditoria_gps", "con_desvio", "Con desvío"],
      ["tipo_imagen", "firma", "Firma de conformidad"],
    ];

    expect(casos).toHaveLength(13);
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

    expect(categorias).toHaveLength(13);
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
});

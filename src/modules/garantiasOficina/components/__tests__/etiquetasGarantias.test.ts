import { describe, expect, it } from "vitest";
import {
  etiquetaAuditoriaGps,
  etiquetaComandoArticulo,
  etiquetaComandoFolio,
  etiquetaDesenlace,
  etiquetaDictamen,
  etiquetaEstado,
  etiquetaEstadoCuenta,
  etiquetaEtapa,
  etiquetaOrigen,
  etiquetaRolArticulo,
  etiquetaRolDecisor,
  etiquetaRuta,
  etiquetaTipoEvento,
  etiquetaUbicacion,
} from "../etiquetasGarantias";

describe("etiquetasGarantias", () => {
  it("traduce los 17 tipos de evento reales de msp-api", () => {
    const eventos = [
      "folio_abierto",
      "folio_en_proceso",
      "folio_listo_entrega",
      "articulo_agregado",
      "articulo_movido",
      "etapa_avanzada",
      "diagnostico_registrado",
      "dictamen_registrado",
      "cambio_autorizado",
      "desenlace_registrado",
      "devolucion_fallida",
      "folio_entregado",
      "folio_cerrado",
      "folio_cancelado",
      "evidencia_adjuntada",
      "correccion",
      "nota",
    ];

    expect(eventos).toHaveLength(17);
    for (const codigo of eventos) {
      const etiqueta = etiquetaTipoEvento(codigo);
      expect(etiqueta).not.toBe(codigo);
      expect(etiqueta).not.toBe("Evento registrado");
    }
  });

  it("traduce las 19 etapas reales sin incluir diagnostico como etapa", () => {
    const etapas = [
      "registrado",
      "pendiente_recoleccion",
      "recolectado",
      "en_revision",
      "orden_generada",
      "enviado_proveedor",
      "dictamen_recibido",
      "reparado_proveedor",
      "espera_respuesta_cliente",
      "en_taller",
      "reparado_taller",
      "cambio_autorizado",
      "listo_entrega",
      "entregado",
      "reingresado_inventario",
      "standby",
      "segunda_mano",
      "desarmado",
      "merma",
    ];

    expect(etapas).toHaveLength(19);
    for (const codigo of etapas) {
      const etiqueta = etiquetaEtapa(codigo);
      expect(etiqueta).not.toBe(codigo);
      expect(etiqueta).not.toBe("Otra etapa");
    }
    expect(etiquetaEtapa("diagnostico")).toBe("Otra etapa");
  });

  it("traduce las 8 ubicaciones, 6 estados, 3 auditorías GPS y 2 estados de cuenta", () => {
    const ubicaciones = [
      "domicilio_cliente",
      "en_transito",
      "almacen_revision",
      "taller",
      "proveedor",
      "almacen_segunda_mano",
      "entregado",
      "baja",
    ];
    for (const codigo of ubicaciones) {
      expect(etiquetaUbicacion(codigo)).not.toBe("Ubicación no especificada");
    }

    const estados = [
      "abierto",
      "en_proceso",
      "listo_entrega",
      "entregado",
      "cerrado",
      "cancelado",
    ];
    for (const codigo of estados) {
      expect(etiquetaEstado(codigo)).not.toBe("Estado no disponible");
    }
    expect(etiquetaEstado("cancelado")).toBe("Cancelado");

    expect(etiquetaAuditoriaGps("sin_desvio")).toBe("Sin desvío");
    expect(etiquetaAuditoriaGps("con_desvio")).toBe("Con desvío");
    expect(etiquetaAuditoriaGps("no_aplica")).toBe("No aplica");

    expect(etiquetaEstadoCuenta("liquidada")).toBe("Liquidada");
    expect(etiquetaEstadoCuenta("saldo_pendiente")).toBe("Saldo pendiente");
  });

  it("devuelve textos genéricos y nunca el código crudo ante valores desconocidos", () => {
    const desconocido = "codigo_desconocido_xyz";

    expect(etiquetaEstado(desconocido)).toBe("Estado no disponible");
    expect(etiquetaOrigen(desconocido)).toBe("Origen no especificado");
    expect(etiquetaEtapa(desconocido)).toBe("Otra etapa");
    expect(etiquetaUbicacion(desconocido)).toBe("Ubicación no especificada");
    expect(etiquetaRuta(desconocido)).toBe("Ruta no especificada");
    expect(etiquetaDictamen(desconocido)).toBe("Dictamen no especificado");
    expect(etiquetaDesenlace(desconocido)).toBe("Desenlace no especificado");
    expect(etiquetaRolDecisor(desconocido)).toBe("Rol no especificado");
    expect(etiquetaComandoArticulo(desconocido)).toBe("Operación de artículo");
    expect(etiquetaComandoFolio(desconocido)).toBe("Operación de folio");
    expect(etiquetaRolArticulo(desconocido)).toBe("Rol no especificado");
    expect(etiquetaTipoEvento(desconocido)).toBe("Evento registrado");
    expect(etiquetaAuditoriaGps(desconocido)).toBe("Auditoría no especificada");
    expect(etiquetaEstadoCuenta(desconocido)).toBe(
      "Estado de cuenta no especificado",
    );
  });
});

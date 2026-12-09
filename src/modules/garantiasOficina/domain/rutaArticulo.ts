import {
  obtenerEtiquetaCatalogo,
  type CatalogosGarantias,
} from "./catalogos";
import type {
  ArticuloGarantia,
  EventoGarantia,
  Garantia,
  PasoRutaArticulo,
} from "./garantia";

export interface RutaArticulo {
  readonly pasos: readonly PasoRutaArticulo[];
  readonly resumen: string;
}

const ETAPAS_CAMBIO_FISICO = new Set([
  "cambio_autorizado",
  "standby",
  "segunda_mano",
  "desarmado",
  "merma",
]);

const DESENLACES_STANDBY = ["segunda_mano", "desarmado", "merma"] as const;

function eventosDeArticulo(
  articulo: ArticuloGarantia,
  eventos: readonly EventoGarantia[],
): readonly EventoGarantia[] {
  return eventos.filter(
    (e) =>
      e.articulo_ref === articulo.id || e.articulo_ref === articulo.clave,
  );
}

function fechaDeEtapa(
  articulo: ArticuloGarantia,
  etapa: string,
  eventosArt: readonly EventoGarantia[],
  todosEventos: readonly EventoGarantia[],
): string | null {
  for (const e of eventosArt) {
    if (e.etapa_hasta === etapa) return e.created_at;
    if (etapa === "cambio_autorizado" && e.tipo === "cambio_autorizado") {
      return e.created_at;
    }
  }
  if (etapa === "entregado") {
    const entregaFolio = todosEventos.find((e) => e.tipo === "folio_entregado");
    if (entregaFolio) return entregaFolio.created_at;
  }
  if (etapa === "registrado") {
    return articulo.created_at;
  }
  if (etapa === articulo.etapa) {
    return articulo.cerrado_en ?? articulo.updated_at;
  }
  return null;
}

function construirResumenRuta(
  articulo: ArticuloGarantia,
  eventosArt: readonly EventoGarantia[],
  catalogos: CatalogosGarantias | null,
): string {
  if (articulo.rol === "reemplazo") {
    return "Reemplazo · se entrega al cliente";
  }

  const esCambioFisico =
    ETAPAS_CAMBIO_FISICO.has(articulo.etapa) ||
    eventosArt.some((e) => e.tipo === "cambio_autorizado");
  if (esCambioFisico) {
    return "Cambio físico · se entrega el reemplazo";
  }

  if (articulo.etapa === "reingresado_inventario" && !articulo.ruta) {
    return obtenerEtiquetaCatalogo(catalogos, "etapa", "reingresado_inventario");
  }

  if (articulo.ruta) {
    const rutaEtiqueta = obtenerEtiquetaCatalogo(
      catalogos,
      "ruta",
      articulo.ruta,
    );
    const eventoDecision = eventosArt.find(
      (e) => e.tipo === "diagnostico_registrado" && Boolean(e.rol_decisor),
    );
    if (eventoDecision?.rol_decisor) {
      const rolEtiqueta = obtenerEtiquetaCatalogo(
        catalogos,
        "rol_decisor",
        eventoDecision.rol_decisor,
      );
      return `${rutaEtiqueta} · ${rolEtiqueta} decidió`;
    }
    return rutaEtiqueta;
  }

  return "Se completa al registrar el diagnóstico";
}

function pasosBaseTronco(
  garantia: Garantia,
  eventosArt: readonly EventoGarantia[],
): string[] {
  const etapas = ["registrado"];
  if (
    garantia.origen === "cliente" &&
    (eventosArt.some((e) => e.etapa_hasta === "pendiente_recoleccion") ||
      eventosArt.some((e) => e.etapa_hasta === "recolectado"))
  ) {
    if (eventosArt.some((e) => e.etapa_hasta === "pendiente_recoleccion")) {
      etapas.push("pendiente_recoleccion");
    }
    if (eventosArt.some((e) => e.etapa_hasta === "recolectado")) {
      etapas.push("recolectado");
    }
  }
  etapas.push("en_revision");
  return etapas;
}

const ETAPAS_TERMINALES = new Set([
  "entregado",
  "reingresado_inventario",
  "segunda_mano",
  "desarmado",
  "merma",
]);

function asignarEstados(
  etapas: readonly string[],
  etapaActual: string,
  articulo: ArticuloGarantia,
  eventosArt: readonly EventoGarantia[],
  todosEventos: readonly EventoGarantia[],
  catalogos: CatalogosGarantias | null,
): PasoRutaArticulo[] {
  const indiceActual = etapas.indexOf(etapaActual);
  const terminal =
    Boolean(articulo.cerrado_en) || ETAPAS_TERMINALES.has(articulo.etapa);

  return etapas.map((codigo, index) => {
    const fecha = fechaDeEtapa(articulo, codigo, eventosArt, todosEventos);
    let estado: PasoRutaArticulo["estado"] = "pendiente";

    if (codigo === etapaActual) {
      estado = terminal ? "completado" : "actual";
    } else if (indiceActual >= 0 && index < indiceActual) {
      estado = "completado";
    } else if (fecha !== null) {
      estado = "completado";
    }

    return {
      codigo,
      etiqueta: obtenerEtiquetaCatalogo(catalogos, "etapa", codigo),
      fecha,
      estado,
    };
  });
}

/**
 * Construye la "Ruta del artículo" para el detalle del folio.
 * Usa `articulo.ruta_pasos` cuando viene del API; si no, arma la secuencia
 * exacta correspondiente a su ruta (proveedor, taller, cambio físico o pre-diagnóstico).
 */
export function construirRutaArticulo(
  garantia: Garantia,
  articulo: ArticuloGarantia,
  eventos: readonly EventoGarantia[] = [],
  catalogos: CatalogosGarantias | null = null,
): RutaArticulo {
  const eventosArt = eventosDeArticulo(articulo, eventos);
  const resumen = construirResumenRuta(articulo, eventosArt, catalogos);

  if (articulo.ruta_pasos && articulo.ruta_pasos.length > 0) {
    return {
      pasos: articulo.ruta_pasos,
      resumen,
    };
  }

  const etapaTerminalOrigen =
    garantia.origen === "piso" ? "reingresado_inventario" : "entregado";

  if (articulo.rol === "reemplazo") {
    return {
      pasos: asignarEstados(
        ["listo_entrega", etapaTerminalOrigen],
        articulo.etapa,
        articulo,
        eventosArt,
        eventos,
        catalogos,
      ),
      resumen,
    };
  }

  const tronco = pasosBaseTronco(garantia, eventosArt);

  const esCambioFisico =
    ETAPAS_CAMBIO_FISICO.has(articulo.etapa) ||
    eventosArt.some((e) => e.tipo === "cambio_autorizado");
  if (esCambioFisico) {
    const yaTieneDesenlace = (DESENLACES_STANDBY as readonly string[]).includes(
      articulo.etapa,
    );
    const baseCambio = [...tronco, "cambio_autorizado"];
    if (
      yaTieneDesenlace ||
      articulo.etapa === "standby" ||
      eventosArt.some((e) => e.etapa_hasta === "standby")
    ) {
      baseCambio.push("standby");
    }

    const etapasCompletas = yaTieneDesenlace
      ? [...baseCambio, articulo.etapa]
      : baseCambio;

    const pasos = asignarEstados(
      etapasCompletas,
      articulo.etapa,
      articulo,
      eventosArt,
      eventos,
      catalogos,
    );

    if (!yaTieneDesenlace) {
      pasos.push({
        codigo: "destino_pendiente",
        etiqueta: "Segunda mano, desarmado o merma",
        fecha: null,
        estado: "por_definir",
      });
    }

    return { pasos, resumen };
  }

  if (articulo.etapa === "reingresado_inventario" && !articulo.ruta) {
    return {
      pasos: asignarEstados(
        [...tronco, "reingresado_inventario"],
        articulo.etapa,
        articulo,
        eventosArt,
        eventos,
        catalogos,
      ),
      resumen,
    };
  }

  if (articulo.ruta === "proveedor") {
    const pasoFinalProveedor =
      articulo.etapa === "espera_respuesta_cliente" ||
      eventosArt.some((e) => e.etapa_hasta === "espera_respuesta_cliente")
        ? "espera_respuesta_cliente"
        : "reparado_proveedor";
    const etapasProveedor = [
      ...tronco,
      "orden_generada",
      "enviado_proveedor",
      "dictamen_recibido",
      pasoFinalProveedor,
      "listo_entrega",
      etapaTerminalOrigen,
    ];
    return {
      pasos: asignarEstados(
        etapasProveedor,
        articulo.etapa,
        articulo,
        eventosArt,
        eventos,
        catalogos,
      ),
      resumen,
    };
  }

  if (articulo.ruta === "taller") {
    const etapasTaller = [
      ...tronco,
      "en_taller",
      "reparado_taller",
      "listo_entrega",
      etapaTerminalOrigen,
    ];
    return {
      pasos: asignarEstados(
        etapasTaller,
        articulo.etapa,
        articulo,
        eventosArt,
        eventos,
        catalogos,
      ),
      resumen,
    };
  }

  // Pre-diagnóstico: aún no se elige proveedor o taller.
  const pasosPrevios = asignarEstados(
    tronco,
    articulo.etapa,
    articulo,
    eventosArt,
    eventos,
    catalogos,
  );
  pasosPrevios.push(
    {
      codigo: "segun_diagnostico",
      etiqueta: "Según el diagnóstico",
      fecha: null,
      estado: "por_definir",
    },
    {
      codigo: "listo_entrega",
      etiqueta: obtenerEtiquetaCatalogo(catalogos, "etapa", "listo_entrega"),
      fecha: fechaDeEtapa(articulo, "listo_entrega", eventosArt, eventos),
      estado:
        articulo.etapa === "listo_entrega" ? "actual" : "pendiente",
    },
    {
      codigo: etapaTerminalOrigen,
      etiqueta: obtenerEtiquetaCatalogo(
        catalogos,
        "etapa",
        etapaTerminalOrigen,
      ),
      fecha: fechaDeEtapa(articulo, etapaTerminalOrigen, eventosArt, eventos),
      estado:
        articulo.etapa === etapaTerminalOrigen ? "completado" : "pendiente",
    },
  );

  return { pasos: pasosPrevios, resumen };
}

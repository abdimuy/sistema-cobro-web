import {
  obtenerEtiquetaCatalogo,
  type CatalogosGarantias,
} from "./catalogos";
import {
  derivarFaseGarantia,
  textoRelativoGarantia,
  type FaseGarantiaNumero,
} from "./fase";
import type {
  ArticuloGarantia,
  EstadoHitoBitacora,
  EventoGarantia,
  Garantia,
  HitoBitacoraGarantia,
} from "./garantia";

function ordenarCronologicamente(
  eventos: readonly EventoGarantia[],
): readonly EventoGarantia[] {
  return [...eventos].sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at),
  );
}

function secuenciaPendienteEsperada(
  origen: string,
  articulo: ArticuloGarantia | undefined,
): readonly string[] {
  const baseCliente = [
    "pendiente_recoleccion",
    "recolectado",
    "en_revision",
  ];
  const basePiso = ["en_revision"];
  const tronco = origen === "piso" ? basePiso : baseCliente;
  const terminal = origen === "piso" ? "reingresado_inventario" : "entregado";

  if (!articulo) {
    return [...tronco, "listo_entrega", terminal];
  }

  if (articulo.ruta === "proveedor" || articulo.etapa.includes("proveedor")) {
    return [
      ...tronco,
      "orden_generada",
      "enviado_proveedor",
      "dictamen_recibido",
      "reparado_proveedor",
      "listo_entrega",
      terminal,
    ];
  }

  if (articulo.ruta === "taller" || articulo.etapa.includes("taller")) {
    return [...tronco, "en_taller", "reparado_taller", "listo_entrega", terminal];
  }

  if (
    articulo.etapa === "cambio_autorizado" ||
    articulo.etapa === "standby"
  ) {
    return [...tronco, "cambio_autorizado", "standby"];
  }

  return [...tronco, "listo_entrega", terminal];
}

function etiquetaDeEventoBitacora(
  evento: EventoGarantia,
  catalogos: CatalogosGarantias | null,
): { codigo: string; etiqueta: string } {
  if (evento.etapa_hasta) {
    return {
      codigo: evento.etapa_hasta,
      etiqueta: obtenerEtiquetaCatalogo(catalogos, "etapa", evento.etapa_hasta),
    };
  }
  return {
    codigo: evento.tipo,
    etiqueta: obtenerEtiquetaCatalogo(catalogos, "tipo_evento", evento.tipo),
  };
}

/**
 * Construye la bitácora del folio para el popover al pasar el cursor sobre la
 * columna Fase. Usa `garantia.bitacora` cuando el API la incluye; de lo
 * contrario la arma con las fechas reales de `eventos` y los pasos pendientes.
 */
export function construirBitacoraFolio(
  garantia: Garantia,
  eventos: readonly EventoGarantia[] = [],
  catalogos: CatalogosGarantias | null = null,
  ahora: Date = new Date(),
): readonly HitoBitacoraGarantia[] {
  if (garantia.bitacora && garantia.bitacora.length > 0) {
    return garantia.bitacora;
  }

  const fase = derivarFaseGarantia(garantia, catalogos, ahora);
  const ordenados = ordenarCronologicamente(eventos);
  const hitosRealizados: HitoBitacoraGarantia[] = [];
  const codigosVistos = new Set<string>();

  for (const evento of ordenados) {
    const { codigo, etiqueta } = etiquetaDeEventoBitacora(evento, catalogos);
    if (codigosVistos.has(codigo) && codigo !== "folio_cancelado") {
      continue;
    }
    codigosVistos.add(codigo);

    const esCancelacion =
      evento.tipo === "folio_cancelado" || garantia.estado === "cancelado";
    hitosRealizados.push({
      codigo,
      etiqueta,
      fecha: evento.created_at,
      estado:
        evento.tipo === "folio_cancelado" && esCancelacion
          ? "cancelado"
          : "completado",
    });
  }

  if (hitosRealizados.length === 0) {
    hitosRealizados.push({
      codigo: "folio_abierto",
      etiqueta: obtenerEtiquetaCatalogo(
        catalogos,
        "tipo_evento",
        "folio_abierto",
      ),
      fecha: garantia.created_at,
      estado: "completado",
    });
    codigosVistos.add("folio_abierto");
  }

  if (garantia.estado === "cancelado") {
    if (!codigosVistos.has("folio_cancelado")) {
      hitosRealizados.push({
        codigo: "folio_cancelado",
        etiqueta: obtenerEtiquetaCatalogo(
          catalogos,
          "tipo_evento",
          "folio_cancelado",
        ),
        fecha: garantia.cerrado_en ?? garantia.updated_at,
        estado: "cancelado",
      });
    }
    return hitosRealizados;
  }

  const ultimoIndex = hitosRealizados.length - 1;
  if (garantia.estado !== "cerrado" && ultimoIndex >= 0) {
    const ultimo = hitosRealizados[ultimoIndex];
    hitosRealizados[ultimoIndex] = {
      ...ultimo,
      estado: "actual",
      ...(fase.diasEnFase !== null ? { dias_en_paso: fase.diasEnFase } : {}),
      ...(fase.detenido ? { detenido: true } : {}),
    };
  }

  if (garantia.estado === "cerrado") {
    return hitosRealizados;
  }

  const principal =
    garantia.articulos.find((a) => a.rol === "original") ??
    garantia.articulos[0];
  const secuencia = secuenciaPendienteEsperada(garantia.origen, principal);
  const etapaActual = principal?.etapa;
  const indiceActual = etapaActual ? secuencia.indexOf(etapaActual) : -1;

  const pendientes: HitoBitacoraGarantia[] = [];
  for (let i = 0; i < secuencia.length; i += 1) {
    const codigo = secuencia[i];
    if (i <= indiceActual || codigosVistos.has(codigo)) continue;
    pendientes.push({
      codigo,
      etiqueta: obtenerEtiquetaCatalogo(catalogos, "etapa", codigo),
      fecha: null,
      estado: "pendiente",
    });
  }

  return [...hitosRealizados, ...pendientes];
}

export interface PasoFolioDetalle {
  readonly numero: FaseGarantiaNumero;
  readonly codigo: string;
  readonly etiqueta: string;
  readonly fecha: string | null;
  readonly estado: EstadoHitoBitacora;
  readonly meta: string | null;
}

const CARRILES_FOLIO: ReadonlyArray<{
  numero: FaseGarantiaNumero;
  codigo: string;
  evento: string;
}> = [
  { numero: 1, codigo: "abierto", evento: "folio_abierto" },
  { numero: 2, codigo: "en_proceso", evento: "folio_en_proceso" },
  { numero: 3, codigo: "listo_entrega", evento: "folio_listo_entrega" },
  { numero: 4, codigo: "entregado", evento: "folio_entregado" },
  { numero: 5, codigo: "cerrado", evento: "folio_cerrado" },
];

function ultimaFechaEventoPorTipo(
  eventos: readonly EventoGarantia[],
  tipo: string,
): string | null {
  let ultima: string | null = null;
  let maxMs = Number.NEGATIVE_INFINITY;
  for (const e of eventos) {
    if (e.tipo !== tipo) continue;
    const ms = Date.parse(e.created_at);
    if (Number.isNaN(ms) || ms >= maxMs) {
      maxMs = Number.isNaN(ms) ? maxMs : ms;
      ultima = e.created_at;
    }
  }
  return ultima;
}

/**
 * Construye la línea de 5 pasos del folio para el encabezado del detalle
 * (Abierto → En proceso → Listo para entrega → Entregado → Cerrado) y un texto
 * descriptivo del paso actual.
 */
export function construirPasosFolioDetalle(
  garantia: Garantia,
  eventos: readonly EventoGarantia[],
  catalogos: CatalogosGarantias | null = null,
  ahora: Date = new Date(),
): {
  readonly pasos: readonly PasoFolioDetalle[];
  readonly pasoActualResumen: string;
} {
  const fase = derivarFaseGarantia(garantia, catalogos, ahora);

  const pasos: PasoFolioDetalle[] = CARRILES_FOLIO.map((hito) => {
    const fechaEvento =
      ultimaFechaEventoPorTipo(eventos, hito.evento) ??
      (hito.numero === 1 ? garantia.created_at : null) ??
      (hito.numero === 5 && garantia.estado === "cerrado"
        ? (garantia.cerrado_en ?? null)
        : null);

    let estado: EstadoHitoBitacora = "pendiente";
    if (!fase.enCarril) {
      estado =
        hito.numero <= fase.arcos
          ? hito.numero === fase.arcos
            ? "cancelado"
            : "completado"
          : "pendiente";
    } else if (fase.numero === 5) {
      estado = "completado";
    } else if (fase.numero !== null) {
      if (hito.numero < fase.numero) estado = "completado";
      else if (hito.numero === fase.numero) estado = "actual";
    }

    let meta: string | null = null;
    if (fechaEvento) {
      const ms = Date.parse(fechaEvento);
      meta = Number.isNaN(ms)
        ? null
        : textoRelativoGarantia(ahora.getTime() - ms);
    } else if (estado === "actual" && fase.meta) {
      meta = fase.meta;
    }

    return {
      numero: hito.numero,
      codigo: hito.codigo,
      etiqueta: obtenerEtiquetaCatalogo(catalogos, "estado", hito.codigo),
      fecha: fechaEvento,
      estado,
      meta,
    };
  });

  const pasoActualResumen =
    garantia.estado === "cancelado"
      ? `${fase.nombre} · ${fase.meta ?? "Folio cancelado"}`
      : garantia.estado === "cerrado"
        ? `${fase.nombre} · Garantía concluida`
        : `${fase.nombre}${fase.meta ? ` · ${fase.meta}` : ""}`;

  return { pasos, pasoActualResumen };
}

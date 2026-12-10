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
  EstadoHitoBitacora,
  EventoGarantia,
  Garantia,
} from "./garantia";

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
  hitoCodigo: string;
}> = [
  { numero: 1, codigo: "abierto", hitoCodigo: "folio_abierto" },
  { numero: 2, codigo: "en_proceso", hitoCodigo: "folio_en_proceso" },
  { numero: 3, codigo: "listo_entrega", hitoCodigo: "listo_entrega" },
  { numero: 4, codigo: "entregado", hitoCodigo: "entregado" },
  { numero: 5, codigo: "cerrado", hitoCodigo: "folio_cerrado" },
];

/**
 * Proyecta los 5 pasos de progreso del folio en el detalle usando `garantia.seguimiento`
 * enviado por el API.
 *
 * @deprecated Se eliminará cuando `GarantiaWorkflowTimeline` consuma `seguimiento` directo.
 */
export function construirPasosFolioDetalle(
  garantia: Garantia,
  _eventos: readonly EventoGarantia[],
  catalogos: CatalogosGarantias | null = null,
  ahora: Date = new Date(),
): {
  readonly pasos: readonly PasoFolioDetalle[];
  readonly pasoActualResumen: string;
} {
  const fase = derivarFaseGarantia(garantia, catalogos, ahora);
  const hitos = garantia.seguimiento?.hitos ?? [];

  const pasos: PasoFolioDetalle[] = CARRILES_FOLIO.map((carril) => {
    const hitoApi = hitos.find(
      (h) => h.codigo === carril.hitoCodigo || h.codigo === carril.codigo,
    );
    const fechaPaso =
      hitoApi?.fecha ??
      (carril.numero === 1 ? garantia.created_at : null) ??
      (carril.numero === 5 && garantia.estado === "cerrado"
        ? (garantia.cerrado_en ?? null)
        : null);

    let estado: EstadoHitoBitacora = "pendiente";
    if (!fase.enCarril) {
      estado =
        carril.numero <= fase.arcos
          ? carril.numero === fase.arcos
            ? "cancelado"
            : "completado"
          : "pendiente";
    } else if (fase.numero === 5) {
      estado = "completado";
    } else if (fase.numero !== null) {
      if (carril.numero < fase.numero) estado = "completado";
      else if (carril.numero === fase.numero) estado = "actual";
    }

    let meta: string | null = null;
    if (fechaPaso) {
      const ms = Date.parse(fechaPaso);
      meta = Number.isNaN(ms)
        ? null
        : textoRelativoGarantia(ahora.getTime() - ms);
    } else if (estado === "actual" && fase.meta) {
      meta = fase.meta;
    }

    return {
      numero: carril.numero,
      codigo: carril.codigo,
      etiqueta: obtenerEtiquetaCatalogo(catalogos, "estado", carril.codigo),
      fecha: fechaPaso,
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

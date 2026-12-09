import { ZONA_DE_NEGOCIO } from "@/utils/tiempoDeNegocio";
import {
  obtenerEtiquetaCatalogo,
  type CatalogosGarantias,
} from "./catalogos";
import type { ArticuloGarantia, Garantia } from "./garantia";

export type FaseGarantiaKind =
  | "abierto"
  | "en_proceso"
  | "listo_entrega"
  | "entregado"
  | "cerrado"
  | "cancelado";

export type FaseGarantiaNumero = 1 | 2 | 3 | 4 | 5;

/**
 * Propuesta de días máximos por fase antes de señalar un folio como detenido.
 * El API es dueño del cálculo final; si ya envía `detenido`, ese valor manda.
 */
export const DIAS_PARA_DETENIDO_GARANTIA: Record<
  FaseGarantiaNumero,
  number | null
> = {
  1: 2,
  2: 10,
  3: 3,
  4: null,
  5: null,
};

const MS_POR_DIA = 86_400_000;

export interface FaseGarantia {
  readonly kind: FaseGarantiaKind;
  readonly numero: FaseGarantiaNumero | null;
  readonly nombre: string;
  readonly arcos: FaseGarantiaNumero;
  readonly enCarril: boolean;
  readonly detenido: boolean;
  readonly diasEnFase: number | null;
  readonly meta: string | null;
  readonly metaCompacta: string | null;
}

const NOMBRES_RESPALDO: Record<FaseGarantiaKind, string> = {
  abierto: "Abierto",
  en_proceso: "En proceso",
  listo_entrega: "Listo para entrega",
  entregado: "Entregado",
  cerrado: "Cerrado",
  cancelado: "Cancelado",
};

const HASTA_DONDE: Record<FaseGarantiaNumero, string> = {
  1: "llegó a abierto",
  2: "llegó a en proceso",
  3: "llegó a listo para entrega",
  4: "llegó a entregado",
  5: "llegó a cerrado",
};

const NUMERO_POR_FASE: Record<
  Exclude<FaseGarantiaKind, "cancelado">,
  FaseGarantiaNumero
> = {
  abierto: 1,
  en_proceso: 2,
  listo_entrega: 3,
  entregado: 4,
  cerrado: 5,
};

const PARTES_FECHA_CORTA = new Intl.DateTimeFormat("en-GB", {
  timeZone: ZONA_DE_NEGOCIO,
  hourCycle: "h23",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function extraerPartesFecha(iso: string): Record<string, string> | null {
  const instante = new Date(iso);
  if (Number.isNaN(instante.getTime())) return null;
  const mapa: Record<string, string> = {};
  for (const parte of PARTES_FECHA_CORTA.formatToParts(instante)) {
    mapa[parte.type] = parte.value;
  }
  return mapa;
}

/** Formatea una fecha ISO/RFC3339 en zona fija de negocio como `DD/MM HH:mm`. */
export function formatearFechaCortaGarantia(iso: string): string {
  const partes = extraerPartesFecha(iso);
  if (!partes?.day || !partes?.month || !partes?.hour || !partes?.minute) {
    return iso;
  }
  return `${partes.day}/${partes.month} ${partes.hour}:${partes.minute}`;
}

/** Formatea una fecha ISO/RFC3339 en zona fija de negocio como `DD/MM`. */
export function formatearDiaCortoGarantia(iso: string): string {
  const partes = extraerPartesFecha(iso);
  if (!partes?.day || !partes?.month) {
    return iso;
  }
  return `${partes.day}/${partes.month}`;
}

/** Formatea un lapso transcurrido en texto corto ("hace 20 min", "hace 5 h", "hace 12 d"). */
export function textoRelativoGarantia(transcurridoMs: number): string {
  const ms = Math.max(0, transcurridoMs);

  const minutos = Math.floor(ms / 60_000);
  if (minutos < 60) return `hace ${Math.max(1, minutos)} min`;

  const horas = Math.floor(ms / 3_600_000);
  if (horas < 24) return `hace ${horas} h`;

  return `hace ${Math.floor(ms / MS_POR_DIA)} d`;
}

function faseAlcanzadaValida(
  valor: number | undefined,
): FaseGarantiaNumero | null {
  if (
    valor === 1 ||
    valor === 2 ||
    valor === 3 ||
    valor === 4 ||
    valor === 5
  ) {
    return valor;
  }
  return null;
}

function articuloAvanzoDeApertura(articulo: ArticuloGarantia): boolean {
  return (
    articulo.etapa !== "registrado" ||
    Boolean(articulo.ruta) ||
    Boolean(articulo.dictamen) ||
    Boolean(articulo.desenlace)
  );
}

/**
 * Arcos alcanzados (1..5) por un folio. Si el API envía `fase_alcanzada`, ese
 * dato manda; de lo contrario se infiere del estado y del avance de sus artículos.
 */
export function arcosAlcanzadosGarantia(
  garantia: Garantia,
): FaseGarantiaNumero {
  const declarada = faseAlcanzadaValida(garantia.fase_alcanzada);
  if (declarada !== null) return declarada;

  switch (garantia.estado) {
    case "cerrado":
      return 5;
    case "entregado":
      return 4;
    case "listo_entrega":
      return 3;
    case "en_proceso":
      return 2;
    case "cancelado":
      return garantia.articulos.some(articuloAvanzoDeApertura) ? 2 : 1;
    case "abierto":
    default:
      return 1;
  }
}

/** Días completos que el folio lleva abierto (o estuvo abierto hasta cerrarse/cancelarse). */
export function diasAbiertoGarantia(
  garantia: Garantia,
  ahora: Date = new Date(),
): number {
  const inicioMs = Date.parse(garantia.created_at);
  if (Number.isNaN(inicioMs)) return 0;

  const esTerminal =
    garantia.estado === "cerrado" || garantia.estado === "cancelado";
  const finMsRaw =
    esTerminal && garantia.cerrado_en
      ? Date.parse(garantia.cerrado_en)
      : ahora.getTime();
  const finMs = Number.isNaN(finMsRaw) ? ahora.getTime() : finMsRaw;

  return Math.max(0, Math.floor((finMs - inicioMs) / MS_POR_DIA));
}

function resolverNombreFase(
  kind: FaseGarantiaKind,
  estadoOriginal: string,
  catalogos: CatalogosGarantias | null,
): string {
  if (catalogos) {
    return obtenerEtiquetaCatalogo(catalogos, "estado", estadoOriginal);
  }
  return NOMBRES_RESPALDO[kind];
}

function normalizarKind(estado: string): FaseGarantiaKind {
  switch (estado) {
    case "abierto":
    case "en_proceso":
    case "listo_entrega":
    case "entregado":
    case "cerrado":
    case "cancelado":
      return estado;
    default:
      return "abierto";
  }
}

/**
 * Deriva la fase de 5 pasos, tiempo en fase y bandera `detenido` de una garantía.
 * Respeta siempre los valores calculados por el API cuando estén presentes.
 */
export function derivarFaseGarantia(
  garantia: Garantia,
  catalogos: CatalogosGarantias | null = null,
  ahora: Date = new Date(),
): FaseGarantia {
  const kind = normalizarKind(garantia.estado);
  const nombre = resolverNombreFase(kind, garantia.estado, catalogos);
  const arcos = arcosAlcanzadosGarantia(garantia);

  if (kind === "cancelado") {
    return {
      kind,
      numero: null,
      nombre,
      arcos,
      enCarril: false,
      detenido: false,
      diasEnFase: null,
      meta: HASTA_DONDE[arcos],
      metaCompacta: null,
    };
  }

  if (kind === "cerrado") {
    const fecha = garantia.cerrado_en ?? garantia.fase_desde;
    const meta =
      fecha && !Number.isNaN(Date.parse(fecha))
        ? formatearFechaCortaGarantia(fecha)
        : null;
    return {
      kind,
      numero: 5,
      nombre,
      arcos: 5,
      enCarril: true,
      detenido: false,
      diasEnFase: null,
      meta,
      metaCompacta: null,
    };
  }

  if (kind === "entregado") {
    const fecha = garantia.fase_desde;
    const meta =
      fecha && !Number.isNaN(Date.parse(fecha))
        ? formatearFechaCortaGarantia(fecha)
        : null;
    return {
      kind,
      numero: 4,
      nombre,
      arcos: 4,
      enCarril: true,
      detenido: false,
      diasEnFase: null,
      meta,
      metaCompacta: null,
    };
  }

  const numero = NUMERO_POR_FASE[kind];
  const umbral = DIAS_PARA_DETENIDO_GARANTIA[numero];
  const faseDesde =
    garantia.fase_desde ??
    (kind === "abierto" ? garantia.created_at : undefined);
  const desdeMs = faseDesde ? Date.parse(faseDesde) : NaN;

  if (!Number.isNaN(desdeMs)) {
    const transcurridoMs = Math.max(0, ahora.getTime() - desdeMs);
    const diasCalculados = Math.floor(transcurridoMs / MS_POR_DIA);
    const diasEnFase =
      garantia.dias_en_fase !== undefined
        ? Math.max(0, garantia.dias_en_fase)
        : diasCalculados;
    const detenido =
      garantia.detenido ??
      (umbral !== null && transcurridoMs > umbral * MS_POR_DIA);

    return {
      kind,
      numero,
      nombre,
      arcos: numero,
      enCarril: true,
      detenido,
      diasEnFase,
      meta: textoRelativoGarantia(transcurridoMs),
      metaCompacta: detenido ? `${diasEnFase} d` : null,
    };
  }

  if (garantia.dias_en_fase !== undefined) {
    const diasEnFase = Math.max(0, garantia.dias_en_fase);
    const detenido =
      garantia.detenido ?? (umbral !== null && diasEnFase > umbral);

    return {
      kind,
      numero,
      nombre,
      arcos: numero,
      enCarril: true,
      detenido,
      diasEnFase,
      meta: `hace ${diasEnFase} d`,
      metaCompacta: detenido ? `${diasEnFase} d` : null,
    };
  }

  return {
    kind,
    numero,
    nombre,
    arcos: numero,
    enCarril: true,
    detenido: garantia.detenido ?? false,
    diasEnFase: null,
    meta: null,
    metaCompacta: null,
  };
}

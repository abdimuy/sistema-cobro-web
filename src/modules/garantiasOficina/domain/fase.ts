import { ZONA_DE_NEGOCIO } from "@/utils/tiempoDeNegocio";
import {
  obtenerEtiquetaCatalogo,
  type CatalogosGarantias,
} from "./catalogos";
import type { Garantia } from "./garantia";

export type FaseGarantiaKind =
  | "abierto"
  | "en_proceso"
  | "listo_entrega"
  | "entregado"
  | "cerrado"
  | "cancelado";

export type FaseGarantiaNumero = 1 | 2 | 3 | 4 | 5;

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

function faseValida(valor: number | undefined): FaseGarantiaNumero | null {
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
 * Proyecta la fase de 5 pasos, tiempo en fase y bandera `detenido` desde
 * `garantia.seguimiento` enviado por el API. No calcula umbrales ni reglas en el cliente.
 */
export function derivarFaseGarantia(
  garantia: Garantia,
  catalogos: CatalogosGarantias | null = null,
  ahora: Date = new Date(),
): FaseGarantia {
  const kind = normalizarKind(garantia.estado);
  const seg = garantia.seguimiento;
  const nombre =
    seg?.fase_etiqueta.trim() ||
    obtenerEtiquetaCatalogo(catalogos, "estado", garantia.estado);

  if (kind === "cancelado") {
    const arcos = faseValida(seg?.fase) ?? 1;
    const fecha = garantia.cerrado_en ?? seg?.en_fase_desde;
    const meta =
      fecha && !Number.isNaN(Date.parse(fecha))
        ? formatearFechaCortaGarantia(fecha)
        : null;

    return {
      kind,
      numero: null,
      nombre,
      arcos,
      enCarril: false,
      detenido: false,
      diasEnFase: null,
      meta,
      metaCompacta: null,
    };
  }

  if (kind === "cerrado") {
    const fecha = garantia.cerrado_en ?? seg?.en_fase_desde;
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
    const fecha = seg?.en_fase_desde;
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

  const numero = faseValida(seg?.fase) ?? NUMERO_POR_FASE[kind];
  if (!seg) {
    return {
      kind,
      numero,
      nombre,
      arcos: numero,
      enCarril: true,
      detenido: false,
      diasEnFase: null,
      meta: null,
      metaCompacta: null,
    };
  }

  const diasEnFase = Math.max(0, seg.dias_en_fase);
  const detenido = seg.detenido;
  const desdeMs = Date.parse(seg.en_fase_desde);
  const meta = !Number.isNaN(desdeMs)
    ? textoRelativoGarantia(ahora.getTime() - desdeMs)
    : `hace ${diasEnFase} d`;

  return {
    kind,
    numero,
    nombre,
    arcos: numero,
    enCarril: true,
    detenido,
    diasEnFase,
    meta,
    metaCompacta: detenido ? `${diasEnFase} d` : null,
  };
}

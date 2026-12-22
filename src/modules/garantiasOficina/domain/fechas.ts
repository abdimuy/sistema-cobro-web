import {
  ZONA_DE_NEGOCIO,
  inicioDelDiaDeNegocio,
  rangoDeDiasDeNegocio,
} from "@/utils/tiempoDeNegocio";
import type { FiltrosGarantias } from "./garantia";

/**
 * Construye los parámetros `desde` y `hasta` en RFC3339 UTC anclados a
 * `ZONA_DE_NEGOCIO` (`America/Mexico_City`) para `GET /v2/garantias`.
 *
 * `hasta` representa el inicio exclusivo del día siguiente, igual que el
 * filtro del backend (`g.CREATED_AT >= desde AND g.CREATED_AT < hasta`).
 */
export function rangoFiltroGarantias(
  desdeDia?: string,
  hastaDia?: string,
): Pick<FiltrosGarantias, "desde" | "hasta"> {
  const desde = desdeDia?.trim() ?? "";
  const hasta = hastaDia?.trim() ?? "";

  if (desde && hasta) {
    return rangoDeDiasDeNegocio(desde, hasta);
  }
  if (desde) {
    return { desde: rangoDeDiasDeNegocio(desde, desde).desde };
  }
  if (hasta) {
    return { hasta: rangoDeDiasDeNegocio(hasta, hasta).hasta };
  }
  return {};
}

/** Indica si los días `desde`/`hasta` forman un rango válido (o están vacíos). */
export function esRangoFechasValido(
  desdeDia?: string,
  hastaDia?: string,
): boolean {
  try {
    rangoFiltroGarantias(desdeDia, hastaDia);
    return true;
  } catch {
    return false;
  }
}

const FORMATO_FECHA_HORA = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: ZONA_DE_NEGOCIO,
});

const FORMATO_FECHA_DIA = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeZone: ZONA_DE_NEGOCIO,
});

const PARTES_FECHA_ANIO = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: ZONA_DE_NEGOCIO,
});

/** Formatea una fecha ISO/RFC3339 en zona fija de negocio como `DD/MM/AAAA`. */
export function formatearFechaConAnioGarantia(valor: string): string {
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return valor;
  const mapa: Record<string, string> = {};
  for (const parte of PARTES_FECHA_ANIO.formatToParts(d)) {
    mapa[parte.type] = parte.value;
  }
  if (!mapa.day || !mapa.month || !mapa.year) return valor;
  return `${mapa.day}/${mapa.month}/${mapa.year}`;
}

/**
 * Formatea un instante ISO/RFC3339 en la zona fija del negocio (`ZONA_DE_NEGOCIO`).
 * Lista para usarse en `GarantiasOficinaScreen.tsx` en lugar del helper local.
 */
export function formatearFechaHoraGarantia(valor: string): string {
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? valor : FORMATO_FECHA_HORA.format(d);
}

/**
 * Formatea un día de calendario `yyyy-MM-dd` (p. ej. `vigencia_hasta`) anclado
 * a `ZONA_DE_NEGOCIO`, evitando el desfase de un día al leerlo como medianoche UTC.
 */
export function formatearFechaDiaGarantia(dia: string): string {
  try {
    return FORMATO_FECHA_DIA.format(inicioDelDiaDeNegocio(dia));
  } catch {
    return dia;
  }
}

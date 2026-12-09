/**
 * Paleta de las cinco fases de una garantía (compartida por el anillo de la
 * columna Fase y la línea de pasos del detalle).
 */

export type FaseGarantiaPaletaKey =
  | "abierto"
  | "en_proceso"
  | "listo_entrega"
  | "entregado"
  | "cerrado";

export interface FaseGarantiaPaleta {
  /** Círculo relleno (paso ya recorrido). */
  readonly bg: string;
  /** Contorno + ícono + etiqueta del paso en curso. */
  readonly fg: string;
  /** Borde del contorno del paso en curso. */
  readonly border: string;
  /** Halo del paso en curso. */
  readonly halo: string;
  /** Conector hacia este paso cuando ya se alcanzó. */
  readonly rail: string;
  /** Rótulo en versalitas del panel de detalle. */
  readonly caption: string;
  /** Color de texto aplicado al SVG del anillo y a la cifra. */
  readonly trazo: string;
}

export const FASE_GARANTIA_PALETA: Record<
  FaseGarantiaPaletaKey,
  FaseGarantiaPaleta
> = {
  abierto: {
    bg: "bg-muted-foreground",
    fg: "text-foreground",
    border: "border-muted-foreground",
    halo: "ring-muted-foreground/15",
    rail: "bg-muted-foreground/70",
    caption: "text-foreground",
    trazo: "text-muted-foreground",
  },
  en_proceso: {
    bg: "bg-amber-500",
    fg: "text-amber-600 dark:text-amber-400",
    border: "border-amber-500 dark:border-amber-400",
    halo: "ring-amber-500/15",
    rail: "bg-amber-500/70",
    caption: "text-amber-700 dark:text-amber-400",
    trazo: "text-amber-500",
  },
  listo_entrega: {
    bg: "bg-sky-500",
    fg: "text-sky-600 dark:text-sky-400",
    border: "border-sky-500 dark:border-sky-400",
    halo: "ring-sky-500/15",
    rail: "bg-sky-500/70",
    caption: "text-sky-700 dark:text-sky-400",
    trazo: "text-sky-500",
  },
  entregado: {
    bg: "bg-emerald-500",
    fg: "text-emerald-600 dark:text-emerald-400",
    border: "border-emerald-500 dark:border-emerald-400",
    halo: "ring-emerald-500/15",
    rail: "bg-emerald-500/70",
    caption: "text-emerald-700 dark:text-emerald-400",
    trazo: "text-emerald-500",
  },
  cerrado: {
    bg: "bg-emerald-500",
    fg: "text-emerald-600 dark:text-emerald-400",
    border: "border-emerald-500 dark:border-emerald-400",
    halo: "ring-emerald-500/15",
    rail: "bg-emerald-500/70",
    caption: "text-emerald-700 dark:text-emerald-400",
    trazo: "text-emerald-500",
  },
};

export const TRAZO_FUERA_DEL_CARRIL = "text-muted-foreground";

export function esFaseGarantiaDelCarril(
  kind: string,
): kind is FaseGarantiaPaletaKey {
  return kind in FASE_GARANTIA_PALETA;
}

export function trazoDeFaseGarantia(fase: {
  kind: string;
  enCarril: boolean;
}): string {
  if (!fase.enCarril) return TRAZO_FUERA_DEL_CARRIL;
  if (esFaseGarantiaDelCarril(fase.kind)) {
    return FASE_GARANTIA_PALETA[fase.kind].trazo;
  }
  return TRAZO_FUERA_DEL_CARRIL;
}

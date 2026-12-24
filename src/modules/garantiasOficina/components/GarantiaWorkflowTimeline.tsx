import {
  Check,
  CheckCircle2,
  FileText,
  PackageCheck,
  Truck,
  Wrench,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  obtenerEtiquetaCatalogo,
  type CatalogosGarantias,
} from "../domain/catalogos";
import {
  derivarFaseGarantia,
  formatearDiaCortoGarantia,
  textoRelativoGarantia,
  type FaseGarantiaNumero,
} from "../domain/fase";
import type { Garantia, PasoGarantia } from "../domain/garantia";
import {
  FASE_GARANTIA_PALETA,
  type FaseGarantiaPaletaKey,
} from "./faseGarantiaPaleta";

interface Props {
  garantia: Garantia;
  catalogos: CatalogosGarantias | null;
}

type EstadoPasoLinea = "hecho" | "actual" | "pendiente" | "cancelado";

interface PasoLineaFolio {
  readonly numero: FaseGarantiaNumero;
  readonly codigo: FaseGarantiaPaletaKey;
  readonly etiqueta: string;
  readonly fecha: string | null;
  readonly estado: EstadoPasoLinea;
  readonly meta: string | null;
}

const CARRILES_FOLIO: ReadonlyArray<{
  numero: FaseGarantiaNumero;
  codigo: FaseGarantiaPaletaKey;
  hitoCodigos: readonly string[];
}> = [
  { numero: 1, codigo: "abierto", hitoCodigos: ["folio_abierto", "abierto"] },
  {
    numero: 2,
    codigo: "en_proceso",
    hitoCodigos: ["folio_en_proceso", "en_proceso"],
  },
  {
    numero: 3,
    codigo: "listo_entrega",
    hitoCodigos: ["folio_listo_entrega", "listo_entrega"],
  },
  {
    numero: 4,
    codigo: "entregado",
    hitoCodigos: ["folio_entregado", "entregado"],
  },
  { numero: 5, codigo: "cerrado", hitoCodigos: ["folio_cerrado", "cerrado"] },
];

const ICONOS_PASO: Record<FaseGarantiaPaletaKey, typeof FileText> = {
  abierto: FileText,
  en_proceso: Wrench,
  listo_entrega: PackageCheck,
  entregado: Truck,
  cerrado: CheckCircle2,
};

function fechaHitoPorCodigos(
  hitos: readonly PasoGarantia[],
  codigos: readonly string[],
): string | null {
  let ultima: string | null = null;
  let maxMs = Number.NEGATIVE_INFINITY;
  for (const hito of hitos) {
    if (!codigos.includes(hito.codigo) || !hito.fecha) continue;
    const ms = Date.parse(hito.fecha);
    if (Number.isNaN(ms) || ms >= maxMs) {
      maxMs = Number.isNaN(ms) ? maxMs : ms;
      ultima = hito.fecha;
    }
  }
  return ultima;
}

function construirPasosLineaFolio(
  garantia: Garantia,
  catalogos: CatalogosGarantias | null,
  ahora: Date = new Date(),
): {
  readonly pasos: readonly PasoLineaFolio[];
  readonly pasoActualResumen: string;
} {
  const fase = derivarFaseGarantia(garantia, catalogos, ahora);
  const hitos = garantia.seguimiento?.hitos ?? [];

  const pasos: PasoLineaFolio[] = CARRILES_FOLIO.map((carril) => {
    const fechaPaso =
      fechaHitoPorCodigos(hitos, carril.hitoCodigos) ??
      (carril.numero === 1 ? garantia.created_at : null) ??
      (carril.numero === 5 && garantia.estado === "cerrado"
        ? (garantia.cerrado_en ?? null)
        : null);

    let estado: EstadoPasoLinea = "pendiente";
    if (!fase.enCarril) {
      estado =
        carril.numero <= fase.arcos
          ? carril.numero === fase.arcos
            ? "cancelado"
            : "hecho"
          : "pendiente";
    } else if (fase.numero === 5) {
      estado = "hecho";
    } else if (fase.numero !== null) {
      if (carril.numero < fase.numero) estado = "hecho";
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
      ? `${fase.nombre} · ${fase.meta ?? "Garantía cancelada"}`
      : garantia.estado === "cerrado"
        ? `${fase.nombre} · Garantía concluida`
        : `${fase.nombre}${fase.meta ? ` · ${fase.meta}` : ""}`;

  return { pasos, pasoActualResumen };
}

export function GarantiaWorkflowTimeline({
  garantia,
  catalogos,
}: Props) {
  const { pasos, pasoActualResumen } = construirPasosLineaFolio(
    garantia,
    catalogos,
  );
  const cancelada = garantia.estado === "cancelado";
  const cerrada = garantia.estado === "cerrado";
  const pasoActual = pasos.find((p) => p.estado === "actual") ?? pasos[0];
  const paletaActual = FASE_GARANTIA_PALETA[pasoActual.codigo];

  return (
    <section aria-label="Flujo de la garantía" className="px-8 pb-2">
      <div
        className={cn(
          "rounded-lg border border-border/60 bg-card/40 px-6 pb-5 pt-6 transition-opacity",
          cancelada && "opacity-75",
        )}
      >
        <div className="flex items-start overflow-x-auto pb-1">
          {pasos.map((paso, i) => {
            const siguiente = pasos[i + 1];
            const conectar =
              siguiente &&
              (siguiente.estado === "hecho" ||
                siguiente.estado === "actual" ||
                siguiente.estado === "cancelado");
            const colorConector = siguiente
              ? siguiente.estado === "cancelado"
                ? "bg-muted-foreground/40"
                : FASE_GARANTIA_PALETA[siguiente.codigo].rail
              : null;

            return (
              <div key={paso.codigo} className="contents">
                <PasoColumna paso={paso} />
                {i < pasos.length - 1 && (
                  <div className="mx-1 mt-[13px] h-px min-w-[24px] flex-1">
                    {conectar && colorConector ? (
                      <div className={cn("h-full w-full", colorConector)} />
                    ) : (
                      <div className="h-full w-full border-t border-dashed border-muted-foreground/30" />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-5 border-t border-border/50 pt-3.5">
          <p
            className={cn(
              "text-[10px] font-medium uppercase tracking-[0.16em]",
              cancelada ? "text-destructive" : paletaActual.caption,
            )}
          >
            {cancelada
              ? "Cancelada"
              : cerrada
                ? "Completada"
                : "Paso actual"}
          </p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {pasoActualResumen}
          </p>
        </div>
      </div>
    </section>
  );
}

function PasoColumna({ paso }: { paso: PasoLineaFolio }) {
  const esHecho = paso.estado === "hecho";
  const esActual = paso.estado === "actual";
  const esCancelado = paso.estado === "cancelado";
  const esPendiente = paso.estado === "pendiente";

  const Icono = ICONOS_PASO[paso.codigo];
  const p = FASE_GARANTIA_PALETA[paso.codigo];

  return (
    <div className="flex w-[104px] shrink-0 flex-col items-center">
      <div
        className={cn(
          "relative flex h-7 w-7 items-center justify-center rounded-full transition-colors",
          esHecho && cn(p.bg, "text-white"),
          esActual && cn("border bg-background ring-4", p.border, p.fg, p.halo),
          esCancelado &&
            "border border-destructive/60 bg-destructive/10 text-destructive",
          esPendiente &&
            "border border-dashed border-muted-foreground/40 bg-background text-muted-foreground/50",
        )}
      >
        {esActual && (
          <span
            aria-hidden="true"
            className={cn(
              "timeline-halo pointer-events-none absolute inset-0 rounded-full border-2",
              p.border,
            )}
          />
        )}
        {esHecho ? (
          <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
        ) : esCancelado ? (
          <X className="h-3.5 w-3.5" strokeWidth={2.5} />
        ) : (
          <Icono className="h-3.5 w-3.5" strokeWidth={2} />
        )}
      </div>

      <p
        className={cn(
          "mt-2.5 text-center text-[11.5px] leading-tight",
          esActual && cn("font-semibold", p.fg),
          esHecho && "font-medium text-foreground/85",
          esCancelado && "font-medium text-destructive",
          esPendiente && "text-muted-foreground/60",
        )}
      >
        {paso.etiqueta}
      </p>

      <p className="mt-1 h-3 font-mono text-[10px] leading-none text-muted-foreground/75">
        {paso.fecha ? (
          formatearDiaCortoGarantia(paso.fecha)
        ) : paso.meta ? (
          paso.meta
        ) : (
          <span className="opacity-50">—</span>
        )}
      </p>
    </div>
  );
}

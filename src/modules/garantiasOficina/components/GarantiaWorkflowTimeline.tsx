import { Check, CheckCircle2, FileText, PackageCheck, Truck, Wrench, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  construirPasosFolioDetalle,
  type PasoFolioDetalle,
} from "../domain/bitacora";
import type { CatalogosGarantias } from "../domain/catalogos";
import { formatearDiaCortoGarantia } from "../domain/fase";
import type { EventoGarantia, Garantia } from "../domain/garantia";
import {
  FASE_GARANTIA_PALETA,
  type FaseGarantiaPaletaKey,
} from "./faseGarantiaPaleta";

interface Props {
  garantia: Garantia;
  eventos: readonly EventoGarantia[];
  catalogos: CatalogosGarantias | null;
}

const ICONOS_PASO: Record<FaseGarantiaPaletaKey, typeof FileText> = {
  abierto: FileText,
  en_proceso: Wrench,
  listo_entrega: PackageCheck,
  entregado: Truck,
  cerrado: CheckCircle2,
};

function paletaDePaso(codigo: string) {
  if (codigo in FASE_GARANTIA_PALETA) {
    return FASE_GARANTIA_PALETA[codigo as FaseGarantiaPaletaKey];
  }
  return FASE_GARANTIA_PALETA.abierto;
}

export function GarantiaWorkflowTimeline({
  garantia,
  eventos,
  catalogos,
}: Props) {
  const { pasos, pasoActualResumen } = construirPasosFolioDetalle(
    garantia,
    eventos,
    catalogos,
  );
  const cancelada = garantia.estado === "cancelado";
  const cerrada = garantia.estado === "cerrado";
  const pasoActual = pasos.find((p) => p.estado === "actual") ?? pasos[0];
  const paletaActual = paletaDePaso(pasoActual?.codigo ?? "abierto");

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
              (siguiente.estado === "completado" ||
                siguiente.estado === "actual" ||
                siguiente.estado === "cancelado");
            const colorConector = siguiente
              ? siguiente.estado === "cancelado"
                ? "bg-muted-foreground/40"
                : paletaDePaso(siguiente.codigo).rail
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

function PasoColumna({ paso }: { paso: PasoFolioDetalle }) {
  const esCompletado = paso.estado === "completado";
  const esActual = paso.estado === "actual";
  const esCancelado = paso.estado === "cancelado";
  const esPendiente = paso.estado === "pendiente";

  const clavePaleta = (
    paso.codigo in FASE_GARANTIA_PALETA ? paso.codigo : "abierto"
  ) as FaseGarantiaPaletaKey;
  const Icono = ICONOS_PASO[clavePaleta];
  const p = FASE_GARANTIA_PALETA[clavePaleta];

  return (
    <div className="flex w-[104px] shrink-0 flex-col items-center">
      <div
        className={cn(
          "relative flex h-7 w-7 items-center justify-center rounded-full transition-colors",
          esCompletado && cn(p.bg, "text-white"),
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
        {esCompletado ? (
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
          esCompletado && "font-medium text-foreground/85",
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

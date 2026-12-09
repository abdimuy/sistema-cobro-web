import { Check, CircleDot, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CatalogosGarantias } from "../domain/catalogos";
import { formatearDiaCortoGarantia } from "../domain/fase";
import type {
  ArticuloGarantia,
  EventoGarantia,
  Garantia,
} from "../domain/garantia";
import { construirRutaArticulo } from "../domain/rutaArticulo";

interface Props {
  garantia: Garantia;
  articulo: ArticuloGarantia;
  eventos: readonly EventoGarantia[];
  catalogos: CatalogosGarantias | null;
}

export function RutaArticuloTimeline({
  garantia,
  articulo,
  eventos,
  catalogos,
}: Props) {
  const { pasos, resumen } = construirRutaArticulo(
    garantia,
    articulo,
    eventos,
    catalogos,
  );

  return (
    <div className="mt-3 rounded-md border border-border/50 bg-muted/20 p-3">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Ruta del artículo
        </span>
        <span className="text-xs font-medium text-foreground/85">
          {resumen}
        </span>
      </div>

      <ol
        aria-label={`Ruta del artículo ${articulo.clave}`}
        className="flex flex-wrap items-center gap-y-2"
      >
        {pasos.map((paso, index) => {
          const esCompletado = paso.estado === "completado";
          const esActual = paso.estado === "actual";
          const esPorDefinir = paso.estado === "por_definir";

          return (
            <li
              key={`${paso.codigo}-${index}`}
              className="flex items-center"
            >
              <div
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] leading-tight",
                  esCompletado &&
                    "bg-emerald-500/10 font-medium text-emerald-700 dark:text-emerald-300",
                  esActual &&
                    "border border-amber-500/60 bg-amber-500/10 font-semibold text-amber-700 dark:text-amber-300",
                  esPorDefinir &&
                    "border border-dashed border-muted-foreground/50 bg-background text-muted-foreground",
                  paso.estado === "pendiente" &&
                    "border border-border/60 bg-background text-muted-foreground",
                )}
              >
                {esCompletado ? (
                  <Check className="h-3 w-3 shrink-0" />
                ) : esActual ? (
                  <CircleDot className="h-3 w-3 shrink-0" />
                ) : esPorDefinir ? (
                  <HelpCircle className="h-3 w-3 shrink-0" />
                ) : null}
                <span>{paso.etiqueta}</span>
                {paso.fecha && (
                  <span className="font-mono text-[10px] opacity-80">
                    · {formatearDiaCortoGarantia(paso.fecha)}
                  </span>
                )}
              </div>
              {index < pasos.length - 1 && (
                <span
                  aria-hidden="true"
                  className="mx-1.5 h-px w-3 bg-border"
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

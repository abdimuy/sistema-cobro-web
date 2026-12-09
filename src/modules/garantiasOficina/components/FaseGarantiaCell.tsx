import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import {
  formatearDiaCortoGarantia,
  type FaseGarantia,
} from "../domain/fase";
import type { Garantia, HitoBitacoraGarantia } from "../domain/garantia";
import { useBitacoraGarantia } from "../presentation/hooks/useBitacoraGarantia";
import { FaseGarantiaAnillo } from "./FaseGarantiaAnillo";
import { trazoDeFaseGarantia } from "./faseGarantiaPaleta";

/** El cursor tiene que detenerse: pasar por encima no dispara la petición. */
const RETARDO_HOVER_MS = 180;

interface Props {
  garantia: Garantia;
  fase: FaseGarantia;
  compact?: boolean;
}

export function FaseGarantiaCell({
  garantia,
  fase,
  compact = false,
}: Props) {
  const [abierto, setAbierto] = useState(false);
  const [ancla, setAncla] = useState<{ left: number; top: number } | null>(
    null,
  );
  const disparadorRef = useRef<HTMLDivElement>(null);
  const temporizadorRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelId = useId();

  const cancelarRetardo = () => {
    if (temporizadorRef.current !== null) {
      clearTimeout(temporizadorRef.current);
      temporizadorRef.current = null;
    }
  };

  const abrir = useCallback(() => {
    const rect = disparadorRef.current?.getBoundingClientRect();
    setAncla(
      rect
        ? {
            left: Math.min(rect.left, Math.max(12, window.innerWidth - 296)),
            top: rect.bottom + 6,
          }
        : { left: 0, top: 0 },
    );
    setAbierto(true);
  }, []);

  const cerrar = useCallback(() => {
    cancelarRetardo();
    setAbierto(false);
  }, []);

  useEffect(() => cancelarRetardo, []);

  const alEntrar = () => {
    cancelarRetardo();
    temporizadorRef.current = setTimeout(abrir, RETARDO_HOVER_MS);
  };

  const alTeclear = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && abierto) {
      e.stopPropagation();
      cerrar();
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      if (abierto) cerrar();
      else abrir();
    }
  };

  const etiquetaAria = [
    `Fase: ${fase.nombre}`,
    fase.meta,
    fase.detenido ? "detenido" : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <>
      <div
        ref={disparadorRef}
        role="button"
        tabIndex={0}
        aria-label={etiquetaAria}
        aria-expanded={abierto}
        aria-controls={abierto ? panelId : undefined}
        onMouseEnter={alEntrar}
        onMouseLeave={cerrar}
        onFocus={abrir}
        onBlur={cerrar}
        onKeyDown={alTeclear}
        onClick={(e) => e.stopPropagation()}
        className="flex min-w-0 items-center gap-2 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
      >
        <FaseGarantiaAnillo fase={fase} size={compact ? 18 : 26} />
        <FaseGarantiaCifra fase={fase} />
        <div className="flex min-w-0 flex-col gap-px">
          <span
            className={cn(
              "truncate text-[12.5px] leading-tight",
              fase.enCarril
                ? "font-medium text-foreground"
                : "font-normal text-muted-foreground",
              fase.kind === "cancelado" && "line-through",
            )}
          >
            {fase.nombre}
            {compact && fase.metaCompacta && (
              <span
                data-testid="fase-meta-compacta"
                className="ml-1.5 text-[10px] font-medium tabular-nums text-foreground"
              >
                {fase.metaCompacta}
              </span>
            )}
          </span>
          {!compact && fase.meta && (
            <span
              data-testid="fase-meta"
              className={cn(
                "truncate font-mono text-[10.5px] leading-tight tabular-nums",
                fase.detenido
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {fase.meta}
            </span>
          )}
        </div>
      </div>

      {abierto &&
        createPortal(
          <div
            id={panelId}
            role="tooltip"
            style={{
              position: "fixed",
              left: ancla?.left ?? 0,
              top: ancla?.top ?? 0,
            }}
            className="z-50 w-[280px] rounded-lg border border-border bg-popover p-4 shadow-lg animate-in fade-in-0 zoom-in-95 motion-reduce:animate-none"
          >
            <FaseGarantiaPanel garantia={garantia} fase={fase} />
          </div>,
          document.body,
        )}
    </>
  );
}

function FaseGarantiaCifra({ fase }: { fase: FaseGarantia }) {
  return (
    <span
      data-testid="fase-cifra"
      aria-hidden="true"
      className={cn(
        "w-2.5 flex-none text-right font-mono text-[12px] font-semibold leading-none tabular-nums",
        trazoDeFaseGarantia(fase),
      )}
    >
      {fase.numero ?? "—"}
    </span>
  );
}

function FaseGarantiaPanel({
  garantia,
  fase,
}: {
  garantia: Garantia;
  fase: FaseGarantia;
}) {
  const { hitos, cargando, error } = useBitacoraGarantia(garantia, true);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-[10.5px] uppercase tracking-[0.11em] text-muted-foreground">
          Bitácora · {garantia.folio}
        </p>
        {fase.detenido && fase.diasEnFase !== null && (
          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
            Detenido · {fase.diasEnFase} d
          </span>
        )}
      </div>

      {cargando ? (
        <div className="space-y-2" aria-busy="true">
          <p className="text-[11.5px] text-muted-foreground">
            Cargando bitácora...
          </p>
          <div className="h-2 w-3/4 rounded bg-muted animate-pulse motion-reduce:animate-none" />
          <div className="h-2 w-1/2 rounded bg-muted animate-pulse motion-reduce:animate-none" />
        </div>
      ) : error ? (
        <div className="space-y-1">
          <p className="text-[11.5px] text-foreground">
            No se pudo leer la bitácora
          </p>
          <p className="text-[11px] text-muted-foreground">{error}</p>
        </div>
      ) : hitos.length === 0 ? (
        <p className="text-[11.5px] text-muted-foreground">
          Sin eventos registrados
        </p>
      ) : (
        <FaseGarantiaHitosLista hitos={hitos} fase={fase} />
      )}
    </div>
  );
}

function FaseGarantiaHitosLista({
  hitos,
  fase,
}: {
  hitos: readonly HitoBitacoraGarantia[];
  fase: FaseGarantia;
}) {
  return (
    <ol
      className="grid grid-cols-[11px_1fr_auto] gap-x-3"
      aria-label="Bitácora de la garantía"
    >
      {hitos.map((hito, i) => {
        const esUltimo = i === hitos.length - 1;
        const alcanzado =
          hito.estado === "completado" ||
          hito.estado === "actual" ||
          hito.estado === "cancelado";
        const detenidaAqui = Boolean(
          hito.detenido || (hito.estado === "actual" && fase.detenido),
        );
        const diasPaso = hito.dias_en_paso ?? fase.diasEnFase;

        return (
          <li key={`${hito.codigo}-${i}`} className="contents">
            <span className="relative flex justify-center" aria-hidden="true">
              <span
                className={cn(
                  "mt-[5px] h-[7px] w-[7px] flex-none rounded-full",
                  hito.estado === "cancelado"
                    ? "bg-destructive"
                    : alcanzado
                      ? "bg-foreground"
                      : "bg-transparent shadow-[inset_0_0_0_1.5px_hsl(var(--border))]",
                )}
              />
              {!esUltimo && (
                <span
                  className={cn(
                    "absolute bottom-[-6px] top-3 w-px",
                    detenidaAqui
                      ? "bg-[linear-gradient(hsl(var(--border))_50%,transparent_0)] bg-[length:1px_4px]"
                      : "bg-border",
                  )}
                />
              )}
            </span>
            <span
              className={cn(
                "pb-3 text-[12.5px] leading-tight",
                alcanzado ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {hito.etiqueta}
            </span>
            <span
              className={cn(
                "pt-px font-mono text-[11px] tabular-nums",
                detenidaAqui
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {hito.fecha ? formatearDiaCortoGarantia(hito.fecha) : "—"}
              {detenidaAqui && diasPaso !== null && ` · ${diasPaso} d`}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

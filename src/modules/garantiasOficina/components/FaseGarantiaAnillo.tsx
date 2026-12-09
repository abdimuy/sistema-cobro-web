import { cn } from "@/lib/utils";
import type { FaseGarantia } from "../domain/fase";
import { trazoDeFaseGarantia } from "./faseGarantiaPaleta";

const RADIO = 11;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO;
const GROSOR_ARCO = "2.6";

const PISTA = "hsl(var(--fase-pista))";

const SEGMENTOS_PISTA = 14;
const PASO_PISTA = CIRCUNFERENCIA / SEGMENTOS_PISTA;
const PISTA_PUNTEADA = `${(PASO_PISTA * 0.42).toFixed(2)} ${(PASO_PISTA * 0.58).toFixed(2)}`;

interface Props {
  fase: FaseGarantia;
  /** 26 px en densidad cómoda/normal, 18 px en compacta. */
  size?: number;
}

export function FaseGarantiaAnillo({ fase, size = 26 }: Props) {
  const cerrada = fase.kind === "cerrado";
  const avance = (CIRCUNFERENCIA * fase.arcos) / 5;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      aria-hidden="true"
      focusable="false"
      className={cn("block flex-none", trazoDeFaseGarantia(fase))}
      data-testid="fase-anillo"
      data-arcos={fase.arcos}
      data-tono={
        fase.enCarril ? (fase.detenido ? "detenido" : fase.kind) : "fuera"
      }
    >
      {cerrada ? (
        <circle
          cx="14"
          cy="14"
          r={RADIO}
          fill="none"
          stroke="currentColor"
          strokeWidth={GROSOR_ARCO}
        />
      ) : (
        <>
          <circle
            cx="14"
            cy="14"
            r={RADIO}
            fill="none"
            stroke={PISTA}
            strokeWidth={GROSOR_ARCO}
            strokeDasharray={fase.detenido ? PISTA_PUNTEADA : undefined}
            data-pista={fase.detenido ? "punteada" : "continua"}
          />
          <g transform="rotate(-90 14 14)">
            <circle
              cx="14"
              cy="14"
              r={RADIO}
              fill="none"
              stroke="currentColor"
              strokeOpacity={fase.enCarril ? 1 : 0.9}
              strokeWidth={GROSOR_ARCO}
              strokeLinecap="round"
              strokeDasharray={`${avance} ${CIRCUNFERENCIA}`}
            />
          </g>
        </>
      )}

      {cerrada && (
        <path
          d="M9.3 14.2 L12.6 17.5 L18.8 10.7"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {fase.kind === "cancelado" && (
        <path
          d="M10.4 10.4 L17.6 17.6 M17.6 10.4 L10.4 17.6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

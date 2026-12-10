import type {
  Garantia,
  HitoBitacoraGarantia,
  PasoGarantia,
} from "../../domain/garantia";

function mapEstadoHito(paso: PasoGarantia): HitoBitacoraGarantia["estado"] {
  if (paso.codigo === "folio_cancelado") return "cancelado";
  if (paso.estado === "hecho") return "completado";
  if (paso.estado === "actual") return "actual";
  return "pendiente";
}

/**
 * Proyecta los hitos de bitácora directamente desde `garantia.seguimiento.hitos`
 * sin realizar peticiones adicionales ni cálculos de secuencia en el cliente.
 *
 * @deprecated Se eliminará cuando `FaseGarantiaCell` lea `garantia.seguimiento.hitos` directo.
 */
export function useBitacoraGarantia(
  garantia: Garantia | null,
  activo: boolean,
): {
  readonly hitos: readonly HitoBitacoraGarantia[];
  readonly cargando: boolean;
  readonly error: string | null;
} {
  void activo;
  const seguimiento = garantia?.seguimiento;
  if (!garantia || !seguimiento) {
    return { hitos: [], cargando: false, error: null };
  }

  const hitos: HitoBitacoraGarantia[] = seguimiento.hitos.map((paso) => {
    const estado = mapEstadoHito(paso);
    return {
      codigo: paso.codigo,
      etiqueta: paso.etiqueta,
      fecha: paso.fecha ?? null,
      estado,
      ...(estado === "actual"
        ? {
            dias_en_paso: seguimiento.dias_sin_movimiento,
            detenido: seguimiento.detenido,
          }
        : {}),
    };
  });

  return { hitos, cargando: false, error: null };
}

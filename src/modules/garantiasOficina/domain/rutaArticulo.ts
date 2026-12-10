import type { CatalogosGarantias } from "./catalogos";
import type {
  ArticuloGarantia,
  EstadoPasoRutaArticulo,
  EventoGarantia,
  Garantia,
  PasoGarantia,
  PasoRutaArticulo,
} from "./garantia";

export interface RutaArticulo {
  readonly pasos: readonly PasoRutaArticulo[];
  readonly resumen: string;
}

const CODIGOS_POR_DEFINIR = new Set(["segun_diagnostico", "segun_destino"]);

function mapEstadoPasoRuta(paso: PasoGarantia): EstadoPasoRutaArticulo {
  if (paso.estado === "hecho") return "completado";
  if (paso.estado === "actual") return "actual";
  if (CODIGOS_POR_DEFINIR.has(paso.codigo)) return "por_definir";
  return "pendiente";
}

/**
 * Proyecta la ruta del artículo directamente desde `articulo.ruta_articulo`
 * calculado por el API.
 *
 * @deprecated Se eliminará cuando `RutaArticuloTimeline` consuma `articulo.ruta_articulo` directo.
 */
export function construirRutaArticulo(
  _garantia: Garantia,
  articulo: ArticuloGarantia,
  eventos: readonly EventoGarantia[] = [],
  catalogos: CatalogosGarantias | null = null,
): RutaArticulo {
  void eventos;
  void catalogos;
  const ruta = articulo.ruta_articulo;
  if (!ruta) {
    return { pasos: [], resumen: "" };
  }

  return {
    resumen: ruta.tipo_etiqueta,
    pasos: ruta.pasos.map((paso) => ({
      codigo: paso.codigo,
      etiqueta: paso.etiqueta,
      fecha: paso.fecha ?? null,
      estado: mapEstadoPasoRuta(paso),
    })),
  };
}

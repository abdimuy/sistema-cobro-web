import {
  obtenerEtiquetaCatalogo,
  type CatalogosGarantias,
} from "./catalogos";
import {
  derivarFaseGarantia,
  diasAbiertoGarantia,
  type FaseGarantia,
} from "./fase";
import type { Garantia } from "./garantia";
import { etiquetaOrigenGarantia } from "./etiquetaOrigen";

export interface ResumenFilaBandeja {
  readonly fase: FaseGarantia;
  readonly siguientePaso: string | null;
  readonly clienteEtiqueta: string;
  readonly articuloPrincipal: string;
  readonly articulosExtra: number;
  readonly ciudad: string | null;
  readonly vista: string | null;
  readonly diasAbierto: number;
}

/** Resume en una sola lectura los campos proyectados para una fila de bandeja. */
export function construirResumenFilaBandeja(
  garantia: Garantia,
  catalogos: CatalogosGarantias | null = null,
  ahora: Date = new Date(),
): ResumenFilaBandeja {
  const fase = derivarFaseGarantia(garantia, catalogos, ahora);
  const siguientePaso =
    garantia.seguimiento?.siguiente_paso?.etiqueta.trim() || null;
  const clienteEtiqueta =
    garantia.cliente_nombre?.trim() ||
    (garantia.cliente_id !== undefined
      ? `Cliente #${garantia.cliente_id}`
      : etiquetaOrigenGarantia(
          garantia.origen,
          obtenerEtiquetaCatalogo(catalogos, "origen", garantia.origen),
        ));
  const articuloPrimero = garantia.articulos[0];
  const articuloPrincipal =
    garantia.seguimiento?.articulo_principal?.trim() ||
    articuloPrimero?.description ||
    garantia.description;
  const articulosExtra = Math.max(0, garantia.articulos.length - 1);
  const ciudad = garantia.ciudad?.trim() || garantia.localidad?.trim() || null;

  return {
    fase,
    siguientePaso,
    clienteEtiqueta,
    articuloPrincipal,
    articulosExtra,
    ciudad,
    vista: garantia.seguimiento?.vista?.codigo.trim() || null,
    diasAbierto: diasAbiertoGarantia(garantia, ahora),
  };
}

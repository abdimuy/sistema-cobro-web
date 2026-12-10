import {
  obtenerEtiquetaCatalogo,
  type CatalogosGarantias,
} from "./catalogos";
import {
  derivarFaseGarantia,
  diasAbiertoGarantia,
  type FaseGarantia,
} from "./fase";
import type {
  ContadoresVistasGarantias,
  Garantia,
  VistaPendientesGarantia,
} from "./garantia";

/** @deprecated Leer las vistas directamente desde `GET /v2/garantias/contadores`. */
export interface DefinicionVistaPendientes {
  readonly codigo: VistaPendientesGarantia;
  readonly etiqueta: string;
}

/** @deprecated Leer las vistas directamente desde `GET /v2/garantias/contadores`. */
export const VISTAS_PENDIENTES_GARANTIA: readonly DefinicionVistaPendientes[] =
  [
    { codigo: "todas", etiqueta: "Todas" },
    { codigo: "por_recibir", etiqueta: "Por recibir" },
    { codigo: "en_revision", etiqueta: "En revisión" },
    { codigo: "proveedor_taller", etiqueta: "Proveedor y taller" },
    { codigo: "por_entregar", etiqueta: "Por entregar" },
    { codigo: "por_cerrar", etiqueta: "Por cerrar" },
  ];

/** @deprecated Usar el código de `seguimiento.vista.codigo`. */
export type VistaColaPendientes = Exclude<VistaPendientesGarantia, "todas">;

const VISTAS_COLA = new Set<string>([
  "por_recibir",
  "en_revision",
  "proveedor_taller",
  "por_entregar",
  "por_cerrar",
]);

function normalizarVistaCola(
  codigo: string | undefined,
): VistaColaPendientes | null {
  if (!codigo || !VISTAS_COLA.has(codigo)) return null;
  return codigo as VistaColaPendientes;
}

/**
 * @deprecated La vista se filtra en el servidor vía `GET /v2/garantias?vista=...`.
 */
export function perteneceAVistaPendientes(
  garantia: Garantia,
  vista: VistaPendientesGarantia,
): boolean {
  if (vista === "todas") return true;
  return garantia.seguimiento?.vista?.codigo === vista;
}

/**
 * @deprecated Los contadores vienen de `GET /v2/garantias/contadores` (`useContadoresGarantias`).
 */
export function calcularContadoresVistas(
  items: readonly Garantia[],
  contadoresApi?: ContadoresVistasGarantias,
): ContadoresVistasGarantias {
  if (contadoresApi) return contadoresApi;

  let por_recibir = 0;
  let en_revision = 0;
  let proveedor_taller = 0;
  let por_entregar = 0;
  let por_cerrar = 0;

  for (const item of items) {
    switch (item.seguimiento?.vista?.codigo) {
      case "por_recibir":
        por_recibir += 1;
        break;
      case "en_revision":
        en_revision += 1;
        break;
      case "proveedor_taller":
        proveedor_taller += 1;
        break;
      case "por_entregar":
        por_entregar += 1;
        break;
      case "por_cerrar":
        por_cerrar += 1;
        break;
    }
  }

  return {
    todas: items.length,
    por_recibir,
    en_revision,
    proveedor_taller,
    por_entregar,
    por_cerrar,
  };
}

function normalizarTextoBusqueda(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/** @deprecated La búsqueda `q` se ejecuta en el servidor (`GET /v2/garantias?q=...`). */
export function filtrarGarantiasPorBusqueda(
  items: readonly Garantia[],
  q?: string,
): readonly Garantia[] {
  const termino = q ? normalizarTextoBusqueda(q) : "";
  if (!termino) return items;

  return items.filter((garantia) => {
    const campos = [
      garantia.folio,
      garantia.cliente_nombre,
      garantia.description,
      ...garantia.articulos.flatMap((a) => [a.clave, a.description]),
    ];

    return campos.some(
      (campo) =>
        typeof campo === "string" &&
        normalizarTextoBusqueda(campo).includes(termino),
    );
  });
}

export interface ResumenFilaBandeja {
  readonly fase: FaseGarantia;
  readonly siguientePaso: string | null;
  readonly clienteEtiqueta: string;
  readonly articuloPrincipal: string;
  readonly articulosExtra: number;
  readonly ciudad: string | null;
  readonly vista: VistaColaPendientes | null;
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
      : obtenerEtiquetaCatalogo(catalogos, "origen", garantia.origen));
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
    vista: normalizarVistaCola(garantia.seguimiento?.vista?.codigo),
    diasAbierto: diasAbiertoGarantia(garantia, ahora),
  };
}

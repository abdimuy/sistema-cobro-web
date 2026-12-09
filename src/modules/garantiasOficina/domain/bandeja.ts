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
  ArticuloGarantia,
  ContadoresVistasGarantias,
  Garantia,
  VistaPendientesGarantia,
} from "./garantia";

export interface DefinicionVistaPendientes {
  readonly codigo: VistaPendientesGarantia;
  readonly etiqueta: string;
}

export const VISTAS_PENDIENTES_GARANTIA: readonly DefinicionVistaPendientes[] =
  [
    { codigo: "todas", etiqueta: "Todas" },
    { codigo: "por_recibir", etiqueta: "Por recibir" },
    { codigo: "en_revision", etiqueta: "En revisión" },
    { codigo: "proveedor_y_taller", etiqueta: "Proveedor y taller" },
    { codigo: "por_entregar", etiqueta: "Por entregar" },
    { codigo: "por_cerrar", etiqueta: "Por cerrar" },
  ];

export type VistaColaPendientes = Exclude<VistaPendientesGarantia, "todas">;

const ETAPAS_POR_RECIBIR = new Set([
  "registrado",
  "pendiente_recoleccion",
  "recolectado",
]);

const ETAPAS_PROVEEDOR_TALLER = new Set([
  "orden_generada",
  "enviado_proveedor",
  "dictamen_recibido",
  "reparado_proveedor",
  "espera_respuesta_cliente",
  "en_taller",
  "reparado_taller",
]);

function articuloPrincipalActivo(
  articulos: readonly ArticuloGarantia[],
): ArticuloGarantia | undefined {
  return (
    articulos.find((a) => !a.cerrado_en && a.etapa !== "standby") ??
    articulos.find((a) => !a.cerrado_en) ??
    articulos[0]
  );
}

/**
 * Clasifica un folio en una de las cinco vistas de pendientes de la bandeja,
 * o `null` cuando ya es terminal (`cerrado` / `cancelado`).
 */
export function clasificarVistaPendientes(
  garantia: Garantia,
): VistaColaPendientes | null {
  switch (garantia.estado) {
    case "cerrado":
    case "cancelado":
      return null;
    case "entregado":
      return "por_cerrar";
    case "listo_entrega":
      return "por_entregar";
    case "abierto":
      return "por_recibir";
    case "en_proceso": {
      const articulo = articuloPrincipalActivo(garantia.articulos);
      if (!articulo) return "en_revision";
      if (ETAPAS_POR_RECIBIR.has(articulo.etapa)) return "por_recibir";
      if (ETAPAS_PROVEEDOR_TALLER.has(articulo.etapa)) {
        return "proveedor_y_taller";
      }
      if (articulo.etapa === "listo_entrega") return "por_entregar";
      return "en_revision";
    }
    default:
      return "en_revision";
  }
}

export function perteneceAVistaPendientes(
  garantia: Garantia,
  vista: VistaPendientesGarantia,
): boolean {
  if (vista === "todas") return true;
  return clasificarVistaPendientes(garantia) === vista;
}

/**
 * Devuelve los contadores por vista: usa `contadoresApi` si el servidor ya los
 * envía; de lo contrario los calcula a partir de la lista disponible.
 */
export function calcularContadoresVistas(
  items: readonly Garantia[],
  contadoresApi?: ContadoresVistasGarantias,
): ContadoresVistasGarantias {
  if (contadoresApi) return contadoresApi;

  let por_recibir = 0;
  let en_revision = 0;
  let proveedor_y_taller = 0;
  let por_entregar = 0;
  let por_cerrar = 0;

  for (const item of items) {
    const vista = clasificarVistaPendientes(item);
    switch (vista) {
      case "por_recibir":
        por_recibir += 1;
        break;
      case "en_revision":
        en_revision += 1;
        break;
      case "proveedor_y_taller":
        proveedor_y_taller += 1;
        break;
      case "por_entregar":
        por_entregar += 1;
        break;
      case "por_cerrar":
        por_cerrar += 1;
        break;
      case null:
        break;
    }
  }

  return {
    todas: items.length,
    por_recibir,
    en_revision,
    proveedor_y_taller,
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

/** Filtra garantías por folio, cliente, teléfono, ciudad o artículos. */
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
      garantia.cliente_telefono,
      garantia.description,
      garantia.ciudad,
      garantia.localidad,
      ...garantia.articulos.flatMap((a) => [a.clave, a.description]),
    ];

    return campos.some(
      (campo) =>
        typeof campo === "string" &&
        normalizarTextoBusqueda(campo).includes(termino),
    );
  });
}

function siguientePasoPorEtapa(
  garantia: Garantia,
  articulo: ArticuloGarantia,
  catalogos: CatalogosGarantias | null,
): string | null {
  switch (articulo.etapa) {
    case "registrado":
      if (garantia.estado === "abierto") {
        return garantia.origen === "piso"
          ? "Iniciar proceso"
          : "Espera recolección";
      }
      return garantia.origen === "piso"
        ? "Recibir en revisión"
        : "Enviar a recolección";
    case "pendiente_recoleccion":
      return "Espera recolección";
    case "recolectado":
      return "Recibir en revisión";
    case "en_revision":
      return "Registrar diagnóstico";
    case "orden_generada":
      return "Enviar a proveedor";
    case "enviado_proveedor":
      return "Recibir dictamen";
    case "dictamen_recibido":
      return "Registrar dictamen";
    case "reparado_proveedor":
    case "reparado_taller":
      return "Marcar listo para entrega";
    case "espera_respuesta_cliente":
      return "Confirmar respuesta del cliente";
    case "en_taller":
      return "Marcar reparado";
    case "cambio_autorizado":
      return "Preparar entrega de reemplazo";
    case "standby":
      return "Registrar destino";
    case "listo_entrega":
      return garantia.origen === "piso"
        ? "Reingresar a inventario"
        : "Entrega el cobrador";
    case "entregado":
      return "Cerrar garantía";
    case "reingresado_inventario":
    case "segunda_mano":
    case "desarmado":
    case "merma":
      return null;
    default: {
      const transicion = catalogos?.transiciones.find(
        (t) => t.origen === garantia.origen && t.etapa === articulo.etapa,
      );
      const siguiente = transicion?.siguientes[0];
      if (!siguiente) return null;
      const etiqueta = obtenerEtiquetaCatalogo(catalogos, "etapa", siguiente);
      return `Avanzar a ${etiqueta}`;
    }
  }
}

/**
 * Devuelve la etiqueta del siguiente paso para la columna "Siguiente paso".
 * Usa `garantia.siguiente_paso` del API si está presente, o deriva un texto en
 * español consistente con las transiciones y el diseño de bandeja.
 */
export function obtenerSiguientePasoGarantia(
  garantia: Garantia,
  catalogos: CatalogosGarantias | null = null,
): string | null {
  if (garantia.siguiente_paso !== undefined) {
    const limpio = garantia.siguiente_paso.trim();
    return limpio.length > 0 ? limpio : null;
  }

  if (garantia.estado === "cerrado" || garantia.estado === "cancelado") {
    const standbyPendiente = garantia.articulos.some(
      (a) => a.etapa === "standby",
    );
    return standbyPendiente ? "Registrar destino" : null;
  }

  if (garantia.estado === "entregado") {
    return "Cerrar garantía";
  }

  if (garantia.estado === "listo_entrega") {
    return garantia.origen === "piso"
      ? "Reingresar a inventario"
      : "Entrega el cobrador";
  }

  const articulo = articuloPrincipalActivo(garantia.articulos);
  if (!articulo) {
    if (garantia.estado === "abierto") {
      return garantia.origen === "piso"
        ? "Iniciar proceso"
        : "Espera recolección";
    }
    return garantia.estado === "en_proceso" ? "Agregar artículo" : null;
  }

  return siguientePasoPorEtapa(garantia, articulo, catalogos);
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

/** Resume en una sola lectura los campos calculados de una fila de bandeja. */
export function construirResumenFilaBandeja(
  garantia: Garantia,
  catalogos: CatalogosGarantias | null = null,
  ahora: Date = new Date(),
): ResumenFilaBandeja {
  const fase = derivarFaseGarantia(garantia, catalogos, ahora);
  const siguientePaso = obtenerSiguientePasoGarantia(garantia, catalogos);
  const clienteEtiqueta =
    garantia.cliente_nombre?.trim() ||
    garantia.localidad?.trim() ||
    garantia.ciudad?.trim() ||
    (garantia.cliente_id !== undefined
      ? `Cliente #${garantia.cliente_id}`
      : obtenerEtiquetaCatalogo(catalogos, "origen", garantia.origen));
  const articuloPrimero = garantia.articulos[0];
  const articuloPrincipal =
    articuloPrimero?.description || garantia.description;
  const articulosExtra = Math.max(0, garantia.articulos.length - 1);
  const ciudad = garantia.ciudad?.trim() || garantia.localidad?.trim() || null;

  return {
    fase,
    siguientePaso,
    clienteEtiqueta,
    articuloPrincipal,
    articulosExtra,
    ciudad,
    vista: clasificarVistaPendientes(garantia),
    diasAbierto: diasAbiertoGarantia(garantia, ahora),
  };
}

import { UBICACIONES_MANUALES_GARANTIA } from "./comandos";

export interface TransicionGarantia {
  readonly origen: string;
  readonly etapa: string;
  readonly siguientes: readonly string[];
}

export interface OpcionCatalogo {
  readonly codigo: string;
  readonly etiqueta: string;
}

export interface OpcionDesenlace extends OpcionCatalogo {
  readonly registrable: boolean;
}

export interface CatalogosGarantias {
  readonly etapas: readonly string[];
  readonly ubicaciones: readonly string[];
  readonly estados: readonly string[];
  readonly tipos_evento: readonly string[];
  readonly transiciones: readonly TransicionGarantia[];
  readonly rutas: readonly OpcionCatalogo[];
  readonly dictamenes: readonly OpcionCatalogo[];
  readonly roles_decisor: readonly OpcionCatalogo[];
  readonly desenlaces: readonly OpcionDesenlace[];
  readonly etapas_detalle: readonly OpcionCatalogo[];
  readonly ubicaciones_detalle: readonly OpcionCatalogo[];
  readonly estados_detalle: readonly OpcionCatalogo[];
  readonly tipos_evento_detalle: readonly OpcionCatalogo[];
  readonly origenes: readonly OpcionCatalogo[];
  readonly estados_cuenta: readonly OpcionCatalogo[];
  readonly roles_articulo: readonly OpcionCatalogo[];
  readonly auditorias_gps: readonly OpcionCatalogo[];
  readonly tipos_imagen: readonly OpcionCatalogo[];
  readonly motivos_no_entrega: readonly OpcionCatalogo[];
}

export type ClaveCatalogoEtiquetas =
  | "etapa"
  | "ubicacion"
  | "estado"
  | "tipo_evento"
  | "ruta"
  | "dictamen"
  | "rol_decisor"
  | "desenlace"
  | "origen"
  | "estado_cuenta"
  | "rol_articulo"
  | "auditoria_gps"
  | "tipo_imagen"
  | "motivo_no_entrega";

export const ETIQUETA_DESCONOCIDA: Record<ClaveCatalogoEtiquetas, string> = {
  etapa: "Otra etapa",
  ubicacion: "Otra ubicación",
  estado: "Otro estado",
  tipo_evento: "Otro evento",
  ruta: "Otra ruta",
  dictamen: "Otro dictamen",
  rol_decisor: "Otro rol",
  desenlace: "Otro desenlace",
  origen: "Otro origen",
  estado_cuenta: "Otro estado de cuenta",
  rol_articulo: "Otro rol de artículo",
  auditoria_gps: "Sin información de auditoría",
  tipo_imagen: "Otra imagen",
  motivo_no_entrega: "Otro motivo",
};

function listaOpcionesDeCategoria(
  catalogos: CatalogosGarantias,
  categoria: ClaveCatalogoEtiquetas,
): readonly OpcionCatalogo[] {
  switch (categoria) {
    case "etapa":
      return catalogos.etapas_detalle;
    case "ubicacion":
      return catalogos.ubicaciones_detalle;
    case "estado":
      return catalogos.estados_detalle;
    case "tipo_evento":
      return catalogos.tipos_evento_detalle;
    case "ruta":
      return catalogos.rutas;
    case "dictamen":
      return catalogos.dictamenes;
    case "rol_decisor":
      return catalogos.roles_decisor;
    case "desenlace":
      return catalogos.desenlaces;
    case "origen":
      return catalogos.origenes;
    case "estado_cuenta":
      return catalogos.estados_cuenta;
    case "rol_articulo":
      return catalogos.roles_articulo;
    case "auditoria_gps":
      return catalogos.auditorias_gps;
    case "tipo_imagen":
      return catalogos.tipos_imagen;
    case "motivo_no_entrega":
      return catalogos.motivos_no_entrega;
  }
}

export function obtenerEtiquetaCatalogo(
  catalogos: CatalogosGarantias | null,
  categoria: ClaveCatalogoEtiquetas,
  codigo: string,
): string {
  const limpio = codigo.trim();
  if (!catalogos || !limpio) {
    return ETIQUETA_DESCONOCIDA[categoria];
  }

  const encontrada = listaOpcionesDeCategoria(catalogos, categoria).find(
    (item) => item.codigo === limpio,
  );
  const etiqueta = encontrada?.etiqueta.trim();
  return etiqueta && etiqueta.length > 0
    ? etiqueta
    : ETIQUETA_DESCONOCIDA[categoria];
}

export function obtenerDesenlacesRegistrables(
  catalogos: CatalogosGarantias | null,
): readonly OpcionDesenlace[] {
  return (catalogos?.desenlaces ?? []).filter((d) => d.registrable);
}

const CONJUNTO_UBICACIONES_MANUALES = new Set<string>(
  UBICACIONES_MANUALES_GARANTIA,
);

export function obtenerUbicacionesManuales(
  catalogos: CatalogosGarantias | null,
  ubicacionActual?: string,
): readonly OpcionCatalogo[] {
  const actual = ubicacionActual?.trim();
  return (catalogos?.ubicaciones_detalle ?? []).filter(
    (u) =>
      CONJUNTO_UBICACIONES_MANUALES.has(u.codigo) &&
      (!actual || u.codigo !== actual),
  );
}

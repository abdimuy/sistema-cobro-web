export type VistaPendientesGarantia =
  | "todas"
  | "por_recibir"
  | "en_revision"
  | "proveedor_y_taller"
  | "por_entregar"
  | "por_cerrar";

export interface ContadoresVistasGarantias {
  readonly todas: number;
  readonly por_recibir: number;
  readonly en_revision: number;
  readonly proveedor_y_taller: number;
  readonly por_entregar: number;
  readonly por_cerrar: number;
}

export type EstadoHitoBitacora =
  | "completado"
  | "actual"
  | "pendiente"
  | "cancelado";

export interface HitoBitacoraGarantia {
  readonly codigo: string;
  readonly etiqueta: string;
  readonly fecha: string | null;
  readonly estado: EstadoHitoBitacora;
  readonly dias_en_paso?: number;
  readonly detenido?: boolean;
}

export type EstadoPasoRutaArticulo =
  | "completado"
  | "actual"
  | "por_definir"
  | "pendiente";

export interface PasoRutaArticulo {
  readonly codigo: string;
  readonly etiqueta: string;
  readonly fecha: string | null;
  readonly estado: EstadoPasoRutaArticulo;
}

export interface ArticuloGarantia {
  readonly id: string;
  readonly garantia_id: string;
  readonly rol: string;
  readonly reemplaza_a?: string;
  readonly articulo_id?: number;
  readonly clave: string;
  readonly description: string;
  readonly ruta?: string;
  readonly etapa: string;
  readonly ubicacion: string;
  readonly dictamen?: string;
  readonly desenlace?: string;
  readonly cerrado_en?: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly ruta_pasos?: readonly PasoRutaArticulo[];
}

export interface Garantia {
  readonly id: string;
  readonly folio: string;
  readonly origen: string;
  readonly cliente_id?: number;
  readonly cliente_nombre?: string;
  readonly cliente_telefono?: string;
  readonly venta_id?: number;
  readonly estado_cuenta?: string;
  readonly estado: string;
  readonly description: string;
  readonly vigencia_hasta?: string;
  readonly calle?: string;
  readonly numero_exterior?: string;
  readonly colonia?: string;
  readonly localidad?: string;
  readonly ciudad?: string;
  readonly codigo_postal?: string;
  readonly gps_lat?: number;
  readonly gps_lon?: number;
  readonly abierto_por: string;
  readonly cerrado_en?: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly fase_desde?: string;
  readonly fase_alcanzada?: number;
  readonly dias_en_fase?: number;
  readonly detenido?: boolean;
  readonly siguiente_paso?: string;
  readonly bitacora?: readonly HitoBitacoraGarantia[];
  readonly articulos: readonly ArticuloGarantia[];
}

export interface ImagenGarantia {
  readonly id: string;
  readonly tipo: string;
  readonly descripcion: string;
  readonly subida_por: string;
  readonly created_at: string;
  readonly url: string;
}

export interface EventoGarantia {
  readonly id: string;
  readonly garantia_id: string;
  readonly articulo_ref?: string;
  readonly tipo: string;
  readonly description: string;
  readonly etapa_desde?: string;
  readonly etapa_hasta?: string;
  readonly usuario: string;
  readonly rol_decisor?: string;
  readonly gps_lat?: number;
  readonly gps_lon?: number;
  readonly created_at: string;
  readonly device_created_at: string;
  readonly clave_idempotencia: string;
  readonly distancia_entrega_m?: number;
  readonly auditoria_gps?: string;
  readonly imagenes: readonly ImagenGarantia[];
}

export interface PaginaGarantias {
  readonly items: readonly Garantia[];
  readonly next_cursor: string;
  readonly has_more: boolean;
  readonly contadores_vistas?: ContadoresVistasGarantias;
}

export interface DetalleGarantia {
  readonly garantia: Garantia;
  readonly eventos: readonly EventoGarantia[];
}

export interface FiltrosGarantias {
  readonly vista?: VistaPendientesGarantia;
  readonly q?: string;
  readonly estado?: string;
  readonly origen?: string;
  readonly cliente_id?: number;
  readonly etapa?: string;
  readonly ubicacion?: string;
  readonly desde?: string;
  readonly hasta?: string;
}

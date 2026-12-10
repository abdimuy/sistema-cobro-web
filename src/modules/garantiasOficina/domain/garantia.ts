export interface CodigoEtiquetaGarantia {
  readonly codigo: string;
  readonly etiqueta: string;
}

export interface PasoAppGarantia {
  readonly numero: number;
  readonly etiqueta: string;
}

export interface SiguientePasoGarantia {
  readonly accion: string;
  readonly etiqueta: string;
  readonly articulo_id?: string;
  readonly etapa_destino?: string;
}

export type EstadoPasoGarantia = "hecho" | "actual" | "pendiente";

export interface PasoGarantia {
  readonly codigo: string;
  readonly etiqueta: string;
  readonly fecha?: string;
  readonly estado: EstadoPasoGarantia;
}

export interface RutaArticuloGarantia {
  readonly tipo: string;
  readonly tipo_etiqueta: string;
  readonly pasos: readonly PasoGarantia[];
}

export interface SeguimientoGarantia {
  readonly fase?: number;
  readonly fase_etiqueta: string;
  readonly en_fase_desde: string;
  readonly dias_en_fase: number;
  readonly detenido: boolean;
  readonly umbral_dias?: number;
  readonly ultimo_movimiento: string;
  readonly dias_sin_movimiento: number;
  readonly siguiente_paso?: SiguientePasoGarantia;
  readonly vista?: CodigoEtiquetaGarantia;
  readonly grupo_app: CodigoEtiquetaGarantia;
  readonly paso_app?: PasoAppGarantia;
  readonly articulo_principal?: string;
  readonly hitos: readonly PasoGarantia[];
}

export interface AuditoriaEntregaGarantia {
  readonly resultado: string;
  readonly resultado_etiqueta: string;
  readonly distancia_m?: number;
  readonly entregado_en?: string;
  readonly requiere_justificacion: boolean;
}

export interface ContadorVistaGarantia {
  readonly codigo: string;
  readonly etiqueta: string;
  readonly total: number;
}

export interface ContadoresGarantias {
  readonly todas: number;
  readonly vistas: readonly ContadorVistaGarantia[];
}

export interface FiltrosContadoresGarantias {
  readonly q?: string;
  readonly origen?: string;
  readonly cliente_id?: number;
  readonly mios?: boolean;
}

/** @deprecated Usar códigos dinámicos de `ContadoresGarantias.vistas` en su lugar. */
export type VistaPendientesGarantia =
  | "todas"
  | "por_recibir"
  | "en_revision"
  | "proveedor_taller"
  | "por_entregar"
  | "por_cerrar";

/** @deprecated Usar `ContadoresGarantias` (`GET /v2/garantias/contadores`). */
export interface ContadoresVistasGarantias {
  readonly todas: number;
  readonly por_recibir: number;
  readonly en_revision: number;
  readonly proveedor_taller: number;
  readonly por_entregar: number;
  readonly por_cerrar: number;
}

/** @deprecated Usar `EstadoPasoGarantia` (`"hecho" | "actual" | "pendiente"`). */
export type EstadoHitoBitacora =
  | "completado"
  | "actual"
  | "pendiente"
  | "cancelado";

/** @deprecated Usar `PasoGarantia` de `seguimiento.hitos`. */
export interface HitoBitacoraGarantia {
  readonly codigo: string;
  readonly etiqueta: string;
  readonly fecha: string | null;
  readonly estado: EstadoHitoBitacora;
  readonly dias_en_paso?: number;
  readonly detenido?: boolean;
}

/** @deprecated Usar `EstadoPasoGarantia` de `articulo.ruta_articulo.pasos`. */
export type EstadoPasoRutaArticulo =
  | "completado"
  | "actual"
  | "por_definir"
  | "pendiente";

/** @deprecated Usar `PasoGarantia` de `articulo.ruta_articulo.pasos`. */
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
  readonly ruta_articulo?: RutaArticuloGarantia;
  readonly siguiente_paso?: SiguientePasoGarantia;
}

export interface Garantia {
  readonly id: string;
  readonly folio: string;
  readonly origen: string;
  readonly cliente_id?: number;
  readonly cliente_nombre?: string;
  /** @deprecated Eliminar cuando Ruben quite cliente_telefono de GarantiasTabla.tsx. */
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
  readonly seguimiento?: SeguimientoGarantia;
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
  readonly motivo?: string;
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
  /** @deprecated Eliminar cuando Ruben migre a useContadoresGarantias. */
  readonly contadores_vistas?: ContadoresVistasGarantias;
}

export interface DetalleGarantia {
  readonly garantia: Garantia;
  readonly eventos: readonly EventoGarantia[];
  readonly auditoria_entrega?: AuditoriaEntregaGarantia;
}

export interface FiltrosGarantias {
  readonly vista?: string;
  readonly q?: string;
  readonly estado?: string;
  readonly origen?: string;
  readonly cliente_id?: number;
  readonly etapa?: string;
  readonly ubicacion?: string;
  readonly desde?: string;
  readonly hasta?: string;
  readonly mios?: boolean;
}

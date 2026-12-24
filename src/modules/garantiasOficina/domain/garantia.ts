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

export type FiltrosContadoresGarantias = Omit<FiltrosGarantias, "vista">;

export interface AccionDisponibleGarantia {
  readonly accion: string;
  readonly etiqueta: string;
  readonly etapa_destino?: string;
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
  readonly acciones_disponibles: readonly AccionDisponibleGarantia[];
}

export interface Garantia {
  readonly id: string;
  readonly folio: string;
  readonly origen: string;
  readonly cliente_id?: number;
  readonly cliente_nombre?: string;
  readonly venta_id?: number;
  /** Folio abierto sin venta enlazada (creado sin señal); la oficina la vincula. */
  readonly venta_por_vincular: boolean;
  /** Folio de venta que el teléfono capturó y no pudo resolverse. */
  readonly venta_folio_capturado?: string;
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
  readonly acciones_disponibles: readonly AccionDisponibleGarantia[];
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

export interface ArticuloVendidoGarantia {
  readonly articulo_id: number;
  readonly clave?: string;
  readonly nombre: string;
  readonly unidades: string;
}

export interface FolioRefGarantia {
  readonly id: string;
  readonly folio: string;
}

export interface VentaParaGarantia {
  readonly venta_id: number;
  readonly folio: string;
  readonly fecha: string;
  readonly estado_cuenta: CodigoEtiquetaGarantia;
  readonly vigencia_hasta: string;
  readonly garantia_vigente: boolean;
  readonly articulos: readonly ArticuloVendidoGarantia[];
  readonly garantia_abierta?: FolioRefGarantia;
}

export interface VentasDeClienteGarantia {
  readonly cliente_id: number;
  readonly cliente_nombre: string;
  /** El cliente no tiene calle en Microsip: hay que capturarla al abrir. */
  readonly requiere_calle?: boolean;
  readonly ventas: readonly VentaParaGarantia[];
}

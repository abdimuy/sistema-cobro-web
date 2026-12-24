// DTOs HTTP del módulo de garantías (/v2/garantias*).
// Reflejan exactamente los structs JSON de msp-api:
// internal/garantias/infra/garhttp/dto.go, dto_catalogos.go y dto_imagenes.go.

export interface ImagenDTO {
  readonly id: string;
  readonly tipo: string;
  readonly descripcion: string;
  readonly subida_por: string;
  readonly created_at: string;
  readonly url: string;
}

export interface CodigoEtiquetaDTO {
  readonly codigo: string;
  readonly etiqueta: string;
}

export interface PasoAppDTO {
  readonly numero: number;
  readonly etiqueta: string;
}

export interface SiguientePasoDTO {
  readonly accion: string;
  readonly etiqueta: string;
  readonly articulo_id?: string | null;
  readonly etapa_destino?: string | null;
}

export interface PasoDTO {
  readonly codigo: string;
  readonly etiqueta: string;
  readonly fecha?: string | null;
  readonly estado: string;
}

export interface RutaArticuloDTO {
  readonly tipo: string;
  readonly tipo_etiqueta: string;
  readonly pasos: readonly PasoDTO[];
}

export interface SeguimientoDTO {
  readonly fase?: number | null;
  readonly fase_etiqueta: string;
  readonly en_fase_desde: string;
  readonly dias_en_fase: number;
  readonly detenido: boolean;
  readonly umbral_dias?: number | null;
  readonly ultimo_movimiento: string;
  readonly dias_sin_movimiento: number;
  readonly siguiente_paso?: SiguientePasoDTO | null;
  readonly vista?: CodigoEtiquetaDTO | null;
  readonly grupo_app: CodigoEtiquetaDTO;
  readonly paso_app?: PasoAppDTO | null;
  readonly articulo_principal?: string | null;
  readonly hitos: readonly PasoDTO[];
}

export interface AuditoriaEntregaDTO {
  readonly resultado: string;
  readonly resultado_etiqueta: string;
  readonly distancia_m?: number | null;
  readonly entregado_en?: string | null;
  readonly requiere_justificacion: boolean;
}

export interface ContadorVistaDTO {
  readonly codigo: string;
  readonly etiqueta: string;
  readonly total: number;
}

export interface ContadoresGarantiasResponseDTO {
  readonly todas: number;
  readonly vistas: readonly ContadorVistaDTO[];
}

export interface AccionDisponibleDTO {
  readonly accion: string;
  readonly etiqueta: string;
  readonly etapa_destino?: string | null;
}

export interface ArticuloDTO {
  readonly id: string;
  readonly garantia_id: string;
  readonly rol: string;
  readonly reemplaza_a?: string | null;
  readonly articulo_id?: number | null;
  readonly clave: string;
  readonly description: string;
  readonly ruta?: string | null;
  readonly etapa: string;
  readonly ubicacion: string;
  readonly dictamen?: string | null;
  readonly desenlace?: string | null;
  readonly cerrado_en?: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly ruta_articulo?: RutaArticuloDTO | null;
  readonly siguiente_paso?: SiguientePasoDTO | null;
  readonly acciones_disponibles: readonly AccionDisponibleDTO[];
}

export interface GarantiaDTO {
  readonly id: string;
  readonly folio: string;
  readonly origen: string;
  readonly cliente_id?: number | null;
  readonly cliente_nombre?: string | null;
  readonly venta_id?: number | null;
  readonly venta_por_vincular?: boolean | null;
  readonly venta_folio_capturado?: string | null;
  readonly estado_cuenta?: string | null;
  readonly estado: string;
  readonly description: string;
  readonly vigencia_hasta?: string | null;
  readonly calle?: string | null;
  readonly numero_exterior?: string | null;
  readonly colonia?: string | null;
  readonly localidad?: string | null;
  readonly ciudad?: string | null;
  readonly codigo_postal?: string | null;
  readonly gps_lat?: number | null;
  readonly gps_lon?: number | null;
  readonly abierto_por: string;
  readonly cerrado_en?: string | null;
  readonly created_at: string;
  readonly updated_at: string;
  readonly seguimiento?: SeguimientoDTO | null;
  readonly articulos: readonly ArticuloDTO[];
  readonly acciones_disponibles: readonly AccionDisponibleDTO[];
}

export interface EventoDTO {
  readonly id: string;
  readonly garantia_id: string;
  readonly articulo_ref?: string | null;
  readonly tipo: string;
  readonly description: string;
  readonly motivo?: string | null;
  readonly etapa_desde?: string | null;
  readonly etapa_hasta?: string | null;
  readonly usuario: string;
  readonly rol_decisor?: string | null;
  readonly gps_lat?: number | null;
  readonly gps_lon?: number | null;
  readonly created_at: string;
  readonly device_created_at: string;
  readonly clave_idempotencia: string;
  readonly distancia_entrega_m?: number | null;
  readonly auditoria_gps?: string | null;
  readonly imagenes: readonly ImagenDTO[];
}

export interface ListarGarantiasResponseDTO {
  readonly items: readonly GarantiaDTO[];
  readonly next_cursor: string;
  readonly has_more: boolean;
}

export interface ObtenerGarantiaResponseDTO {
  readonly garantia: GarantiaDTO;
  readonly eventos: readonly EventoDTO[];
  readonly auditoria_entrega?: AuditoriaEntregaDTO | null;
}

export interface TransicionGarantiaDTO {
  readonly origen: string;
  readonly etapa: string;
  readonly siguientes: readonly string[];
}

export interface OpcionCatalogoDTO {
  readonly codigo: string;
  readonly etiqueta: string;
}

export interface OpcionDesenlaceDTO extends OpcionCatalogoDTO {
  readonly registrable: boolean;
}

export interface CatalogosGarantiasDTO {
  readonly etapas: readonly string[];
  readonly ubicaciones: readonly string[];
  readonly estados: readonly string[];
  readonly tipos_evento: readonly string[];
  readonly transiciones: readonly TransicionGarantiaDTO[];
  readonly rutas: readonly OpcionCatalogoDTO[];
  readonly dictamenes: readonly OpcionCatalogoDTO[];
  readonly roles_decisor: readonly OpcionCatalogoDTO[];
  readonly desenlaces: readonly OpcionDesenlaceDTO[];
  readonly etapas_detalle: readonly OpcionCatalogoDTO[];
  readonly ubicaciones_detalle: readonly OpcionCatalogoDTO[];
  readonly estados_detalle: readonly OpcionCatalogoDTO[];
  readonly tipos_evento_detalle: readonly OpcionCatalogoDTO[];
  readonly origenes: readonly OpcionCatalogoDTO[];
  readonly estados_cuenta: readonly OpcionCatalogoDTO[];
  readonly roles_articulo: readonly OpcionCatalogoDTO[];
  readonly auditorias_gps: readonly OpcionCatalogoDTO[];
  readonly tipos_imagen: readonly OpcionCatalogoDTO[];
  readonly motivos_no_entrega: readonly OpcionCatalogoDTO[];
}

export interface UsuarioActualDTO {
  readonly permisos: readonly string[];
}

export interface VentasDeClienteResponseDTO {
  readonly cliente: {
    readonly cliente_id: number;
    readonly nombre: string;
    readonly domicilio?: { readonly calle?: string | null } | null;
  };
  readonly ventas: readonly {
    readonly venta_id: number;
    readonly folio: string;
    readonly fecha: string;
    readonly estado_cuenta: CodigoEtiquetaDTO;
    readonly vigencia_hasta: string;
    readonly garantia_vigente: boolean;
    readonly articulos: readonly {
      readonly articulo_id: number;
      readonly clave?: string | null;
      readonly nombre: string;
      readonly unidades: string;
    }[];
    readonly garantia_abierta?: { readonly id: string; readonly folio: string } | null;
  }[];
}

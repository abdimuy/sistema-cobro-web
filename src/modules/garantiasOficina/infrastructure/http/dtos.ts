// DTOs HTTP del módulo de garantías (/v2/garantias*).
// Reflejan exactamente los structs JSON de msp-api:
// internal/garantias/infra/garhttp/dto.go, dto_imagenes.go y catálogos.

export interface ImagenDTO {
  readonly id: string;
  readonly tipo: string;
  readonly descripcion: string;
  readonly subida_por: string;
  readonly created_at: string;
  readonly url: string;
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
}

export interface GarantiaDTO {
  readonly id: string;
  readonly folio: string;
  readonly origen: string;
  readonly cliente_id?: number | null;
  readonly venta_id?: number | null;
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
  readonly articulos: readonly ArticuloDTO[] | null;
}

export interface EventoDTO {
  readonly id: string;
  readonly garantia_id: string;
  readonly articulo_ref?: string | null;
  readonly tipo: string;
  readonly description: string;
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
  readonly imagenes: readonly ImagenDTO[] | null;
}

export interface ListarGarantiasResponseDTO {
  readonly items: readonly GarantiaDTO[] | null;
  readonly next_cursor: string;
  readonly has_more: boolean;
}

export interface ObtenerGarantiaResponseDTO {
  readonly garantia: GarantiaDTO;
  readonly eventos: readonly EventoDTO[] | null;
}

export interface TransicionGarantiaDTO {
  readonly origen: string;
  readonly etapa: string;
  readonly siguientes: readonly string[];
}

export interface CatalogosGarantiasDTO {
  readonly etapas: readonly string[];
  readonly ubicaciones: readonly string[];
  readonly estados: readonly string[];
  readonly tipos_evento: readonly string[];
  readonly transiciones: readonly TransicionGarantiaDTO[];
}

export interface UsuarioActualDTO {
  readonly permisos: readonly string[];
}

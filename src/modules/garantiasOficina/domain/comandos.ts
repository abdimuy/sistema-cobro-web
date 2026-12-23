import { v4 as uuidv4 } from "uuid";

export interface IdentidadComando {
  readonly claveIdempotencia: string;
  readonly deviceCreatedAt: string;
}

export function nuevaIdentidadComando(): IdentidadComando {
  return {
    claveIdempotencia: uuidv4(),
    deviceCreatedAt: new Date().toISOString(),
  };
}

export interface ComandoBase {
  readonly device_created_at: string;
  readonly gps_lat?: number;
  readonly gps_lon?: number;
}

export interface SolicitudAgregarArticulo {
  readonly articulo_id?: number;
  readonly clave: string;
  readonly description?: string;
}

export interface SolicitudAvanzarArticulo {
  readonly etapa_destino: string;
}

export const UBICACIONES_MANUALES_GARANTIA = [
  "en_transito",
  "almacen_revision",
  "taller",
  "proveedor",
  "almacen_segunda_mano",
] as const;

export type UbicacionManualGarantia =
  (typeof UBICACIONES_MANUALES_GARANTIA)[number];

export type TipoComandoArticulo =
  | "diagnostico"
  | "dictamen"
  | "cambio-fisico"
  | "desenlace"
  | "mover"
  | "no-devuelto";

export interface DatosComandoArticulo {
  readonly ruta?: "proveedor" | "taller";
  readonly dictamen?: "aceptada" | "rechazada" | "sin_falla";
  readonly rol_decisor?: "carpinteria" | "oficina" | "tecnica";
  readonly ubicacion?: UbicacionManualGarantia;
  readonly desenlace?:
    | "reparado"
    | "reemplazado"
    | "devuelto"
    | "segunda_mano"
    | "desarmado"
    | "merma";
}

export type SolicitudComandoArticulo =
  | {
      readonly tipo: "diagnostico";
      readonly ruta: "proveedor" | "taller";
      readonly rol_decisor?: "carpinteria" | "oficina" | "tecnica";
    }
  | {
      readonly tipo: "dictamen";
      readonly dictamen: "aceptada" | "rechazada" | "sin_falla";
    }
  | {
      readonly tipo: "cambio-fisico";
      readonly rol_decisor?: "carpinteria" | "oficina" | "tecnica";
    }
  | {
      readonly tipo: "mover";
      readonly ubicacion: UbicacionManualGarantia;
    }
  | {
      readonly tipo: "no-devuelto";
      readonly rol_decisor: "carpinteria" | "oficina" | "tecnica";
    }
  | {
      readonly tipo: "desenlace";
      readonly desenlace:
        | "reparado"
        | "reemplazado"
        | "devuelto"
        | "segunda_mano"
        | "desarmado"
        | "merma";
      readonly rol_decisor?: "carpinteria" | "oficina" | "tecnica";
    };

export type SolicitudComandoFolio =
  | {
      readonly tipo: "iniciar-proceso";
    }
  | {
      readonly tipo: "listo-entrega";
    }
  | {
      readonly tipo: "cancelar";
      readonly motivo: string;
    }
  | {
      readonly tipo: "cerrar";
      readonly justificacion_desvio?: string;
    }
  | {
      readonly tipo: "vincular-venta";
      readonly venta_id: number;
    };

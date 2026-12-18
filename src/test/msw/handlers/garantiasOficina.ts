import { http, HttpResponse, type DefaultBodyType } from "msw";
import type {
  CatalogosGarantiasDTO,
  ContadoresGarantiasResponseDTO,
  ListarGarantiasResponseDTO,
  ObtenerGarantiaResponseDTO,
} from "../../../modules/garantiasOficina/infrastructure/http/dtos";

export const GARANTIAS_BASE = "*/v2/garantias";
export const ME_BASE = "*/v2/me";

type ErrorConfig = {
  status: number;
  body: unknown;
  contentType?: string;
};

export type GarantiasOficinaHandlerOptions = {
  permisos?: {
    permisos?: string[];
    error?: ErrorConfig;
  };
  catalogos?: {
    response?: CatalogosGarantiasDTO;
    error?: ErrorConfig;
  };
  listar?: {
    response?: ListarGarantiasResponseDTO;
    assertParams?: (url: URL) => void;
    error?: ErrorConfig;
  };
  contadores?: {
    response?: ContadoresGarantiasResponseDTO;
    assertParams?: (url: URL) => void;
    error?: ErrorConfig;
  };
  obtener?: {
    response?: ObtenerGarantiaResponseDTO;
    assertCall?: (id: string) => void;
    error?: ErrorConfig;
  };
  imagen?: {
    blob?: Blob;
    error?: ErrorConfig;
  };
  comandoFolio?: {
    handler?: (args: {
      id: string;
      comando: string;
      body: Record<string, unknown>;
      idempotencyKey: string | null;
    }) => HttpResponse<DefaultBodyType> | Promise<HttpResponse<DefaultBodyType>>;
  };
  comandoArticulo?: {
    handler?: (args: {
      id: string;
      articuloId: string;
      comando: string;
      body: Record<string, unknown>;
      idempotencyKey: string | null;
    }) => HttpResponse<DefaultBodyType> | Promise<HttpResponse<DefaultBodyType>>;
  };
};

const ETAPAS_DETALLE_DEFAULT = [
  { codigo: "registrado", etiqueta: "Registrado" },
  { codigo: "pendiente_recoleccion", etiqueta: "Pendiente de recolección" },
  { codigo: "recolectado", etiqueta: "Recolectado" },
  { codigo: "en_revision", etiqueta: "En revisión" },
  { codigo: "orden_generada", etiqueta: "Orden a proveedor generada" },
  { codigo: "enviado_proveedor", etiqueta: "Enviado a proveedor" },
  { codigo: "dictamen_recibido", etiqueta: "Dictamen recibido" },
  { codigo: "reparado_proveedor", etiqueta: "Reparado por proveedor" },
  {
    codigo: "espera_respuesta_cliente",
    etiqueta: "Esperando respuesta del cliente",
  },
  { codigo: "en_taller", etiqueta: "En taller" },
  { codigo: "reparado_taller", etiqueta: "Reparado en taller" },
  { codigo: "cambio_autorizado", etiqueta: "Cambio autorizado" },
  { codigo: "listo_entrega", etiqueta: "Listo para entrega" },
  { codigo: "entregado", etiqueta: "Entregado" },
  { codigo: "reingresado_inventario", etiqueta: "Reingresado a inventario" },
  { codigo: "standby", etiqueta: "En espera de destino" },
  { codigo: "segunda_mano", etiqueta: "Segunda mano" },
  { codigo: "desarmado", etiqueta: "Desarmado" },
  { codigo: "merma", etiqueta: "Merma" },
] as const;

const UBICACIONES_DETALLE_DEFAULT = [
  { codigo: "domicilio_cliente", etiqueta: "Domicilio del cliente" },
  { codigo: "en_transito", etiqueta: "En tránsito" },
  { codigo: "almacen_revision", etiqueta: "Almacén de revisión" },
  { codigo: "taller", etiqueta: "Taller" },
  { codigo: "proveedor", etiqueta: "Proveedor" },
  { codigo: "almacen_segunda_mano", etiqueta: "Almacén de segunda mano" },
  { codigo: "entregado", etiqueta: "Entregado al cliente" },
  { codigo: "baja", etiqueta: "Dado de baja" },
] as const;

const ESTADOS_DETALLE_DEFAULT = [
  { codigo: "abierto", etiqueta: "Abierto" },
  { codigo: "en_proceso", etiqueta: "En proceso" },
  { codigo: "listo_entrega", etiqueta: "Listo para entrega" },
  { codigo: "entregado", etiqueta: "Entregado" },
  { codigo: "cerrado", etiqueta: "Cerrado" },
  { codigo: "cancelado", etiqueta: "Cancelado" },
] as const;

const TIPOS_EVENTO_DETALLE_DEFAULT = [
  { codigo: "folio_abierto", etiqueta: "Folio abierto" },
  { codigo: "folio_en_proceso", etiqueta: "Folio en proceso" },
  { codigo: "folio_listo_entrega", etiqueta: "Folio listo para entrega" },
  { codigo: "articulo_agregado", etiqueta: "Artículo agregado" },
  { codigo: "articulo_movido", etiqueta: "Artículo movido" },
  { codigo: "etapa_avanzada", etiqueta: "Etapa avanzada" },
  { codigo: "diagnostico_registrado", etiqueta: "Diagnóstico registrado" },
  { codigo: "dictamen_registrado", etiqueta: "Dictamen registrado" },
  { codigo: "cambio_autorizado", etiqueta: "Cambio autorizado" },
  { codigo: "desenlace_registrado", etiqueta: "Desenlace registrado" },
  { codigo: "devolucion_fallida", etiqueta: "No se pudo devolver" },
  { codigo: "entrega_fallida", etiqueta: "No se pudo entregar" },
  { codigo: "folio_entregado", etiqueta: "Folio entregado" },
  { codigo: "folio_cerrado", etiqueta: "Folio cerrado" },
  { codigo: "folio_cancelado", etiqueta: "Folio cancelado" },
  { codigo: "evidencia_adjuntada", etiqueta: "Evidencia adjuntada" },
  { codigo: "correccion", etiqueta: "Corrección" },
  { codigo: "nota", etiqueta: "Nota" },
] as const;

export const CATALOGOS_GARANTIAS_REAL_DTO: CatalogosGarantiasDTO = {
  etapas: ETAPAS_DETALLE_DEFAULT.map((e) => e.codigo),
  ubicaciones: UBICACIONES_DETALLE_DEFAULT.map((u) => u.codigo),
  estados: ESTADOS_DETALLE_DEFAULT.map((e) => e.codigo),
  tipos_evento: TIPOS_EVENTO_DETALLE_DEFAULT.map((t) => t.codigo),
  transiciones: [],
  rutas: [
    { codigo: "proveedor", etiqueta: "Proveedor" },
    { codigo: "taller", etiqueta: "Taller" },
  ],
  dictamenes: [
    { codigo: "aceptada", etiqueta: "Aceptada" },
    { codigo: "rechazada", etiqueta: "Rechazada" },
    { codigo: "sin_falla", etiqueta: "Sin falla" },
  ],
  roles_decisor: [
    { codigo: "oficina", etiqueta: "Oficina" },
    { codigo: "tecnica", etiqueta: "Técnica" },
    { codigo: "carpinteria", etiqueta: "Carpintería" },
  ],
  desenlaces: [
    { codigo: "reparado", etiqueta: "Reparado", registrable: false },
    { codigo: "reemplazado", etiqueta: "Reemplazado", registrable: false },
    { codigo: "devuelto", etiqueta: "Devuelto", registrable: false },
    { codigo: "segunda_mano", etiqueta: "Segunda mano", registrable: true },
    { codigo: "desarmado", etiqueta: "Desarmado", registrable: true },
    { codigo: "merma", etiqueta: "Merma", registrable: true },
  ],
  etapas_detalle: [...ETAPAS_DETALLE_DEFAULT],
  ubicaciones_detalle: [...UBICACIONES_DETALLE_DEFAULT],
  estados_detalle: [...ESTADOS_DETALLE_DEFAULT],
  tipos_evento_detalle: [...TIPOS_EVENTO_DETALLE_DEFAULT],
  origenes: [
    { codigo: "cliente", etiqueta: "Cliente" },
    { codigo: "piso", etiqueta: "Piso" },
  ],
  estados_cuenta: [
    { codigo: "liquidada", etiqueta: "Liquidada" },
    { codigo: "saldo_pendiente", etiqueta: "Saldo pendiente" },
  ],
  roles_articulo: [
    { codigo: "original", etiqueta: "Original" },
    { codigo: "reemplazo", etiqueta: "Reemplazo" },
  ],
  auditorias_gps: [
    { codigo: "sin_desvio", etiqueta: "Sin desvío" },
    { codigo: "con_desvio", etiqueta: "Con desvío" },
    { codigo: "no_aplica", etiqueta: "No aplica" },
    { codigo: "sin_ubicacion", etiqueta: "Sin ubicación" },
  ],
  tipos_imagen: [
    { codigo: "evidencia", etiqueta: "Evidencia" },
    { codigo: "firma", etiqueta: "Firma" },
  ],
  motivos_no_entrega: [
    { codigo: "no_habia_nadie", etiqueta: "No había nadie" },
    { codigo: "no_lo_quiso_recibir", etiqueta: "No lo quiso recibir" },
    { codigo: "direccion_no_encontrada", etiqueta: "No encontré la dirección" },
    { codigo: "otro", etiqueta: "Otro motivo" },
  ],
};

export const CONTADORES_GARANTIAS_DEFAULT: ContadoresGarantiasResponseDTO = {
  todas: 0,
  vistas: [
    { codigo: "por_recibir", etiqueta: "Por recibir", total: 0 },
    { codigo: "en_revision", etiqueta: "En revisión", total: 0 },
    { codigo: "proveedor_taller", etiqueta: "Proveedor y taller", total: 0 },
    { codigo: "por_entregar", etiqueta: "Por entregar", total: 0 },
    { codigo: "por_cerrar", etiqueta: "Por cerrar", total: 0 },
  ],
};

function responderError(err: ErrorConfig) {
  if (typeof err.body === "string") {
    return new HttpResponse(err.body, {
      status: err.status,
      headers: {
        "Content-Type": err.contentType ?? "text/html; charset=utf-8",
      },
    });
  }
  return HttpResponse.json(err.body as Record<string, unknown>, {
    status: err.status,
  });
}

function errorBusquedaDemasiadoLarga(url: URL) {
  const q = url.searchParams.get("q");
  if (!q || q.trim().length <= 60) return null;
  return HttpResponse.json(
    {
      title: "Unprocessable Entity",
      status: 422,
      detail: "La búsqueda no puede tener más de 60 caracteres.",
      errors: [{ message: "code=warranty_search_too_long" }],
    },
    { status: 422 },
  );
}

function errorRolDecisorFaltante(
  comando: string,
  body: Record<string, unknown>,
) {
  if (comando !== "no-devuelto") return null;
  const rol = typeof body.rol_decisor === "string" ? body.rol_decisor.trim() : "";
  if (rol) return null;
  return HttpResponse.json(
    {
      title: "Unprocessable Entity",
      status: 422,
      detail: "El rol decisor es obligatorio.",
      code: "warranty_decision_role_required",
      errors: [{ message: "code=warranty_decision_role_required" }],
    },
    { status: 422 },
  );
}

export function garantiasOficinaHandlers(
  opts: GarantiasOficinaHandlerOptions = {},
) {
  const o = opts;
  return [
    http.get(ME_BASE, () => {
      if (o.permisos?.error) {
        return responderError(o.permisos.error);
      }
      return HttpResponse.json({
        permisos: o.permisos?.permisos ?? ["garantias:leer"],
      });
    }),

    // Debe ir antes de /garantias/:id para no interpretarse como id="catalogos" o id="contadores".
    http.get(`${GARANTIAS_BASE}/catalogos`, () => {
      if (o.catalogos?.error) {
        return responderError(o.catalogos.error);
      }
      return HttpResponse.json(
        o.catalogos?.response ?? CATALOGOS_GARANTIAS_REAL_DTO,
      );
    }),

    http.get(`${GARANTIAS_BASE}/contadores`, ({ request }) => {
      const url = new URL(request.url);
      o.contadores?.assertParams?.(url);
      if (o.contadores?.error) {
        return responderError(o.contadores.error);
      }
      const errorQ = errorBusquedaDemasiadoLarga(url);
      if (errorQ) return errorQ;
      return HttpResponse.json(
        o.contadores?.response ?? CONTADORES_GARANTIAS_DEFAULT,
      );
    }),

    http.get(GARANTIAS_BASE, ({ request }) => {
      const url = new URL(request.url);
      o.listar?.assertParams?.(url);
      if (o.listar?.error) {
        return responderError(o.listar.error);
      }
      const errorQ = errorBusquedaDemasiadoLarga(url);
      if (errorQ) return errorQ;
      return HttpResponse.json(
        o.listar?.response ?? {
          items: [],
          next_cursor: "",
          has_more: false,
        },
      );
    }),

    http.get(`${GARANTIAS_BASE}/:id`, ({ params }) => {
      const id = String(params.id);
      o.obtener?.assertCall?.(id);
      if (o.obtener?.error) {
        return responderError(o.obtener.error);
      }
      if (!o.obtener?.response) {
        return HttpResponse.json(
          {
            title: "Not Found",
            status: 404,
            detail: "Garantía no encontrada.",
            errors: [{ message: "code=warranty_not_found" }],
          },
          { status: 404 },
        );
      }
      return HttpResponse.json(o.obtener.response);
    }),

    http.get(`${GARANTIAS_BASE}/:id/eventos/:eid/imagenes/:iid`, async () => {
      if (o.imagen?.error) {
        return responderError(o.imagen.error);
      }
      const blob = o.imagen?.blob ?? new Blob(["png"], { type: "image/png" });
      const buffer = await blob.arrayBuffer();
      return new HttpResponse(buffer, {
        status: 200,
        headers: { "Content-Type": blob.type || "image/png" },
      });
    }),

    http.post(
      `${GARANTIAS_BASE}/:id/articulos/:aid/:comando`,
      async ({ params, request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        const idempotencyKey = request.headers.get("Idempotency-Key");
        const comando = String(params.comando);
        const errorRol = errorRolDecisorFaltante(comando, body);
        if (errorRol) return errorRol;
        if (o.comandoArticulo?.handler) {
          return o.comandoArticulo.handler({
            id: String(params.id),
            articuloId: String(params.aid),
            comando,
            body,
            idempotencyKey,
          });
        }
        return HttpResponse.json({ ok: true });
      },
    ),

    http.post(`${GARANTIAS_BASE}/:id/:comando`, async ({ params, request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      const idempotencyKey = request.headers.get("Idempotency-Key");
      if (o.comandoFolio?.handler) {
        return o.comandoFolio.handler({
          id: String(params.id),
          comando: String(params.comando),
          body,
          idempotencyKey,
        });
      }
      return HttpResponse.json({ ok: true });
    }),
  ];
}

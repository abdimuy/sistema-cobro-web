import { http, HttpResponse, type DefaultBodyType } from "msw";
import type {
  CatalogosGarantiasDTO,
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

    // Debe ir antes de /garantias/:id para no interpretarse como id="catalogos".
    http.get(`${GARANTIAS_BASE}/catalogos`, () => {
      if (o.catalogos?.error) {
        return responderError(o.catalogos.error);
      }
      return HttpResponse.json(
        o.catalogos?.response ?? {
          etapas: ["registrado"],
          ubicaciones: ["taller"],
          estados: ["abierto"],
          tipos_evento: ["folio_abierto"],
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
            { codigo: "tecnica", etiqueta: "Área técnica" },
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
          etapas_detalle: [{ codigo: "registrado", etiqueta: "Registrado" }],
          ubicaciones_detalle: [{ codigo: "taller", etiqueta: "Taller" }],
          estados_detalle: [{ codigo: "abierto", etiqueta: "Abierto" }],
          tipos_evento_detalle: [
            { codigo: "folio_abierto", etiqueta: "Folio abierto" },
          ],
          origenes: [
            { codigo: "cliente", etiqueta: "Cliente" },
            { codigo: "piso", etiqueta: "Piso de tienda" },
          ],
          estados_cuenta: [{ codigo: "liquidada", etiqueta: "Liquidada" }],
          roles_articulo: [{ codigo: "original", etiqueta: "Original" }],
          auditorias_gps: [
            { codigo: "sin_desvio", etiqueta: "Sin desvío" },
            { codigo: "con_desvio", etiqueta: "Con desvío" },
            { codigo: "no_aplica", etiqueta: "No aplica" },
          ],
          tipos_imagen: [
            { codigo: "evidencia", etiqueta: "Evidencia" },
            { codigo: "firma", etiqueta: "Firma de conformidad" },
          ],
        },
      );
    }),

    http.get(GARANTIAS_BASE, ({ request }) => {
      const url = new URL(request.url);
      o.listar?.assertParams?.(url);
      if (o.listar?.error) {
        return responderError(o.listar.error);
      }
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
        if (o.comandoArticulo?.handler) {
          return o.comandoArticulo.handler({
            id: String(params.id),
            articuloId: String(params.aid),
            comando: String(params.comando),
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

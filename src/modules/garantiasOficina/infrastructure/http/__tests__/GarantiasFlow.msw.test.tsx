import type { ReactNode } from "react";
import axios from "axios";
import { HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { server } from "../../../../../test/msw/server";
import { garantiasOficinaHandlers } from "../../../../../test/msw/handlers/garantiasOficina";
import { DomainError } from "../../../domain/errors";
import {
  nuevaIdentidadComando,
  type SolicitudComandoArticulo,
} from "../../../domain/comandos";
import { GarantiasProvider } from "../../../presentation/context/GarantiasProvider";
import { useCatalogosGarantias } from "../../../presentation/hooks/useCatalogosGarantias";
import { useContadoresGarantias } from "../../../presentation/hooks/useContadoresGarantias";
import {
  useBandejaGarantias,
  useDetalleGarantia,
} from "../../../presentation/hooks/useGarantias";
import { HttpGarantiasAdapter } from "../HttpGarantiasAdapter";

const TEST_BASE = "http://api.test/v2";

function crearAdapter() {
  return new HttpGarantiasAdapter(axios.create({ baseURL: TEST_BASE }));
}

function wrapperConAdapter() {
  const port = crearAdapter();
  return ({ children }: { children: ReactNode }) => (
    <GarantiasProvider port={port}>{children}</GarantiasProvider>
  );
}

describe("Garantías Oficina — flujo HTTP real con MSW", () => {
  it("acepta un catálogo completamente inventado sin reglas escritas a mano", async () => {
    const catalogoInventado = {
      etapas: ["etapa_inventada_a", "etapa_inventada_b"],
      ubicaciones: ["bodega_inventada"],
      estados: ["estado_inventado"],
      tipos_evento: ["evento_inventado"],
      transiciones: [
        {
          origen: "origen_inventado",
          etapa: "etapa_inventada_a",
          siguientes: ["etapa_inventada_b"],
        },
      ],
      rutas: [{ codigo: "ruta_inv", etiqueta: "Ruta inventada" }],
      dictamenes: [{ codigo: "dict_inv", etiqueta: "Dictamen inventado" }],
      roles_decisor: [{ codigo: "rol_inv", etiqueta: "Rol inventado" }],
      desenlaces: [
        { codigo: "des_inv_si", etiqueta: "Desenlace permitido", registrable: true },
        { codigo: "des_inv_no", etiqueta: "Desenlace bloqueado", registrable: false },
      ],
      etapas_detalle: [
        { codigo: "etapa_inventada_a", etiqueta: "Etapa inventada A" },
        { codigo: "etapa_inventada_b", etiqueta: "Etapa inventada B" },
      ],
      ubicaciones_detalle: [
        { codigo: "bodega_inventada", etiqueta: "Bodega inventada" },
      ],
      estados_detalle: [{ codigo: "estado_inventado", etiqueta: "Estado inventado" }],
      tipos_evento_detalle: [
        { codigo: "evento_inventado", etiqueta: "Evento inventado" },
      ],
      origenes: [{ codigo: "origen_inventado", etiqueta: "Origen inventado" }],
      estados_cuenta: [{ codigo: "cta_inv", etiqueta: "Cuenta inventada" }],
      roles_articulo: [{ codigo: "rol_art_inv", etiqueta: "Artículo inventado" }],
      auditorias_gps: [{ codigo: "aud_inv", etiqueta: "Auditoría inventada" }],
      tipos_imagen: [{ codigo: "img_inv", etiqueta: "Imagen inventada" }],
      motivos_no_entrega: [{ codigo: "mot_inv", etiqueta: "Motivo inventado" }],
    };

    server.use(
      ...garantiasOficinaHandlers({
        catalogos: { response: catalogoInventado },
      }),
    );

    const { result } = renderHook(() => useCatalogosGarantias(), {
      wrapper: wrapperConAdapter(),
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.error).toBeNull();
    expect(result.current.catalogos).toEqual(catalogoInventado);
  });

  it("consume el catálogo completo real del API (19 etapas, 8 ubicaciones, 6 estados, 18 eventos, 4 motivos)", async () => {
    server.use(...garantiasOficinaHandlers());

    const { result } = renderHook(() => useCatalogosGarantias(), {
      wrapper: wrapperConAdapter(),
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.error).toBeNull();
    expect(result.current.catalogos?.etapas_detalle).toHaveLength(19);
    expect(result.current.catalogos?.ubicaciones_detalle).toHaveLength(8);
    expect(result.current.catalogos?.estados_detalle).toHaveLength(6);
    expect(result.current.catalogos?.tipos_evento_detalle).toHaveLength(18);
    expect(result.current.catalogos?.auditorias_gps).toHaveLength(4);
    expect(result.current.catalogos?.motivos_no_entrega).toHaveLength(4);
    expect(result.current.catalogos?.origenes).toEqual([
      { codigo: "cliente", etiqueta: "Cliente" },
      { codigo: "piso", etiqueta: "Piso" },
    ]);
  });

  it("consulta GET /garantias/contadores y bandeja con seguimiento, siguiente_paso y hitos reales", async () => {
    let urlListar: URL | undefined;
    let urlContadores: URL | undefined;
    server.use(
      ...garantiasOficinaHandlers({
        contadores: {
          assertParams: (url) => {
            urlContadores = url;
          },
          response: {
            todas: 21,
            vistas: [
              { codigo: "por_recibir", etiqueta: "Por recibir", total: 3 },
              { codigo: "en_revision", etiqueta: "En revisión", total: 5 },
              {
                codigo: "proveedor_taller",
                etiqueta: "Proveedor y taller",
                total: 7,
              },
              { codigo: "por_entregar", etiqueta: "Por entregar", total: 2 },
              { codigo: "por_cerrar", etiqueta: "Por cerrar", total: 4 },
            ],
          },
        },
        listar: {
          assertParams: (url) => {
            urlListar = url;
          },
          response: {
            items: [
              {
                id: "gar-bandeja",
                folio: "GA-002781",
                origen: "cliente",
                cliente_id: 24037,
                cliente_nombre: "Martha Elena Cisneros",
                ciudad: "Zamora",
                estado: "en_proceso",
                description: "Lavadora 19 kg",
                abierto_por: "uid-oficina",
                created_at: "2026-11-25T18:10:00Z",
                updated_at: "2026-11-29T16:00:00Z",
                seguimiento: {
                  fase: 2,
                  fase_etiqueta: "En proceso",
                  en_fase_desde: "2026-11-26T09:00:00Z",
                  dias_en_fase: 12,
                  detenido: true,
                  umbral_dias: 10,
                  ultimo_movimiento: "2026-11-29T10:00:00Z",
                  dias_sin_movimiento: 10,
                  siguiente_paso: {
                    accion: "avanzar_articulo",
                    etiqueta: "Recibir dictamen",
                    articulo_id: "art-1",
                    etapa_destino: "dictamen_recibido",
                  },
                  vista: {
                    codigo: "proveedor_taller",
                    etiqueta: "Proveedor y taller",
                  },
                  grupo_app: {
                    codigo: "en_oficina",
                    etiqueta: "En la oficina",
                  },
                  paso_app: { numero: 3, etiqueta: "En la oficina" },
                  articulo_principal: "Lavadora 19 kg",
                  hitos: [
                    {
                      codigo: "folio_abierto",
                      etiqueta: "Folio abierto",
                      fecha: "2026-11-25T18:10:00Z",
                      estado: "hecho",
                    },
                    {
                      codigo: "enviado_proveedor",
                      etiqueta: "Enviado a proveedor",
                      fecha: "2026-11-29T16:00:00Z",
                      estado: "actual",
                    },
                    {
                      codigo: "dictamen_recibido",
                      etiqueta: "Dictamen recibido",
                      estado: "pendiente",
                    },
                  ],
                },
                articulos: [
                  {
                    id: "art-1",
                    garantia_id: "gar-bandeja",
                    rol: "original",
                    clave: "LAV-19",
                    description: "Lavadora 19 kg",
                    ruta: "proveedor",
                    etapa: "enviado_proveedor",
                    ubicacion: "proveedor",
                    created_at: "2026-11-25T18:10:00Z",
                    updated_at: "2026-11-29T16:00:00Z",
                    acciones_disponibles: [
                      {
                        accion: "avanzar_articulo",
                        etiqueta: "Recibir dictamen",
                        etapa_destino: "dictamen_recibido",
                      },
                      {
                        accion: "mover_articulo",
                        etiqueta: "Mover de ubicación",
                      },
                    ],
                  },
                ],
                acciones_disponibles: [
                  { accion: "agregar_articulo", etiqueta: "Agregar artículo" },
                ],
              },
            ],
            next_cursor: "",
            has_more: false,
          },
        },
      }),
    );

    const { result } = renderHook(
      () => ({
        catalogos: useCatalogosGarantias(),
        contadores: useContadoresGarantias({ q: "Martha" }),
        bandeja: useBandejaGarantias({
          vista: "proveedor_taller",
          q: "Martha",
        }),
      }),
      { wrapper: wrapperConAdapter() },
    );

    await waitFor(() => {
      expect(result.current.catalogos.cargando).toBe(false);
      expect(result.current.contadores.cargando).toBe(false);
      expect(result.current.bandeja.cargando).toBe(false);
    });

    expect(urlContadores?.searchParams.get("q")).toBe("Martha");
    expect(urlListar?.searchParams.get("vista")).toBe("proveedor_taller");
    expect(urlListar?.searchParams.get("q")).toBe("Martha");
    expect(result.current.contadores.contadores).toMatchObject({
      todas: 21,
    });
    expect(result.current.contadores.contadores?.vistas[2]).toEqual({
      codigo: "proveedor_taller",
      etiqueta: "Proveedor y taller",
      total: 7,
    });
    expect(result.current.bandeja.pagina?.items[0].cliente_nombre).toBe(
      "Martha Elena Cisneros",
    );
    expect(result.current.bandeja.pagina?.items[0].seguimiento).toMatchObject({
      dias_en_fase: 12,
      detenido: true,
      articulo_principal: "Lavadora 19 kg",
      siguiente_paso: {
        accion: "avanzar_articulo",
        etiqueta: "Recibir dictamen",
      },
    });
    expect(result.current.bandeja.pagina?.items[0].seguimiento?.hitos).toHaveLength(
      3,
    );
    expect(
      result.current.bandeja.pagina?.items[0].acciones_disponibles,
    ).toEqual([
      { accion: "agregar_articulo", etiqueta: "Agregar artículo" },
    ]);
    expect(
      result.current.bandeja.pagina?.items[0].articulos[0].acciones_disponibles,
    ).toEqual([
      {
        accion: "avanzar_articulo",
        etiqueta: "Recibir dictamen",
        etapa_destino: "dictamen_recibido",
      },
      {
        accion: "mover_articulo",
        etiqueta: "Mover de ubicación",
      },
    ]);
  });

  it("maneja folio de piso con cliente_nombre null, combina q con filtros y traduce 422 warranty_search_too_long", async () => {
    let urlListar: URL | undefined;
    let urlContadores: URL | undefined;
    server.use(
      ...garantiasOficinaHandlers({
        contadores: {
          assertParams: (url) => {
            urlContadores = url;
          },
          response: {
            todas: 2,
            vistas: [
              { codigo: "por_recibir", etiqueta: "Por recibir", total: 1 },
              { codigo: "en_revision", etiqueta: "En revisión", total: 1 },
              {
                codigo: "proveedor_taller",
                etiqueta: "Proveedor y taller",
                total: 0,
              },
              { codigo: "por_entregar", etiqueta: "Por entregar", total: 0 },
              { codigo: "por_cerrar", etiqueta: "Por cerrar", total: 0 },
            ],
          },
        },
        listar: {
          assertParams: (url) => {
            urlListar = url;
          },
          response: {
            items: [
              {
                id: "gar-piso-1",
                folio: "GA-002810",
                origen: "piso",
                cliente_nombre: null,
                ciudad: "Uruapan",
                estado: "en_proceso",
                description: "Sillón Tuscany",
                abierto_por: "uid-oficina",
                created_at: "2026-12-01T10:00:00Z",
                updated_at: "2026-12-01T10:00:00Z",
                articulos: [],
                acciones_disponibles: [
                  { accion: "agregar_articulo", etiqueta: "Agregar artículo" },
                  { accion: "cancelar", etiqueta: "Cancelar garantía" },
                ],
              },
            ],
            next_cursor: "cursor-next",
            has_more: true,
          },
        },
      }),
    );

    const adapter = crearAdapter();
    const pagina = await adapter.listar(
      {
        q: "tuscany",
        vista: "en_revision",
        origen: "piso",
        estado: "en_proceso",
        mios: true,
      },
      { limit: 20, cursor: "cursor-1" },
    );
    const contadores = await adapter.obtenerContadores({
      q: "tuscany",
      estado: "en_proceso",
      origen: "piso",
      etapa: "en_revision",
      ubicacion: "almacen_revision",
      desde: "2026-12-01T06:00:00Z",
      hasta: "2026-12-05T06:00:00Z",
      mios: true,
    });

    expect(urlListar?.searchParams.get("q")).toBe("tuscany");
    expect(urlListar?.searchParams.get("vista")).toBe("en_revision");
    expect(urlListar?.searchParams.get("origen")).toBe("piso");
    expect(urlListar?.searchParams.get("estado")).toBe("en_proceso");
    expect(urlListar?.searchParams.get("mios")).toBe("true");
    expect(urlListar?.searchParams.get("cursor")).toBe("cursor-1");
    expect(urlContadores?.searchParams.get("q")).toBe("tuscany");
    expect(urlContadores?.searchParams.get("estado")).toBe("en_proceso");
    expect(urlContadores?.searchParams.get("origen")).toBe("piso");
    expect(urlContadores?.searchParams.get("etapa")).toBe("en_revision");
    expect(urlContadores?.searchParams.get("ubicacion")).toBe("almacen_revision");
    expect(urlContadores?.searchParams.get("desde")).toBe("2026-12-01T06:00:00Z");
    expect(urlContadores?.searchParams.get("hasta")).toBe("2026-12-05T06:00:00Z");
    expect(urlContadores?.searchParams.get("mios")).toBe("true");
    expect("cliente_nombre" in pagina.items[0]).toBe(false);
    expect(contadores.todas).toBe(2);

    const busquedaLarga = "a".repeat(61);
    await expect(
      adapter.listar({ q: busquedaLarga }, { limit: 20 }),
    ).rejects.toMatchObject({
      name: "DomainError",
      code: "warranty_search_too_long",
      message: "La búsqueda no puede tener más de 60 caracteres.",
    });
    await expect(
      adapter.obtenerContadores({ q: busquedaLarga }),
    ).rejects.toMatchObject({
      name: "DomainError",
      code: "warranty_search_too_long",
      message: "La búsqueda no puede tener más de 60 caracteres.",
    });
  });

  it("consulta el detalle completo con firma de conformidad y auditoría GPS", async () => {
    server.use(
      ...garantiasOficinaHandlers({
        obtener: {
          response: {
            garantia: {
              id: "gar-firma",
              folio: "GA-0420",
              origen: "cliente",
              cliente_id: 99,
              venta_id: 1234,
              estado_cuenta: "liquidada",
              estado: "entregado",
              description: "Comedor 6 sillas",
              vigencia_hasta: "2026-12-31",
              calle: "Av. Madero",
              numero_exterior: "450",
              colonia: "Centro",
              localidad: "Morelia",
              ciudad: "Morelia",
              codigo_postal: "58000",
              gps_lat: 19.702,
              gps_lon: -101.192,
              abierto_por: "uid-oficina",
              cerrado_en: "2026-11-20T18:00:00Z",
              created_at: "2026-11-10T10:00:00Z",
              updated_at: "2026-11-20T18:00:00Z",
              articulos: [
                {
                  id: "art-1",
                  garantia_id: "gar-firma",
                  rol: "reemplazo",
                  reemplaza_a: "art-0",
                  articulo_id: 501,
                  clave: "COM-01",
                  description: "Mesa principal",
                  ruta: "taller",
                  etapa: "entregado",
                  ubicacion: "entregado",
                  dictamen: "aceptada",
                  desenlace: "reemplazado",
                  cerrado_en: "2026-11-20T17:50:00Z",
                  created_at: "2026-11-10T10:00:00Z",
                  updated_at: "2026-11-20T17:50:00Z",
                  acciones_disponibles: [],
                },
              ],
              acciones_disponibles: [
                { accion: "cerrar", etiqueta: "Cerrar garantía" },
              ],
            },
            eventos: [
              {
                id: "evt-entrega",
                garantia_id: "gar-firma",
                articulo_ref: "art-1",
                tipo: "entrega",
                description: "Entrega al cliente",
                etapa_desde: "listo_entrega",
                etapa_hasta: "entregado",
                usuario: "uid-chofer",
                rol_decisor: "oficina",
                gps_lat: 19.705,
                gps_lon: -101.195,
                created_at: "2026-11-20T17:45:00Z",
                device_created_at: "2026-11-20T17:44:00Z",
                clave_idempotencia: "key-entrega",
                distancia_entrega_m: 342.8,
                auditoria_gps: "con_desvio",
                imagenes: [
                  {
                    id: "img-firma",
                    tipo: "firma",
                    descripcion: "Firma de conformidad",
                    subida_por: "uid-chofer",
                    created_at: "2026-11-20T17:45:00Z",
                    url: "/garantias/gar-firma/eventos/evt-entrega/imagenes/img-firma",
                  },
                ],
              },
            ],
          },
        },
      }),
    );

    const { result } = renderHook(() => useDetalleGarantia("gar-firma"), {
      wrapper: wrapperConAdapter(),
    });

    await waitFor(() => {
      expect(result.current.cargando).toBe(false);
    });

    expect(result.current.error).toBeNull();
    expect(result.current.detalle?.garantia.vigencia_hasta).toBe("2026-12-31");
    expect(result.current.detalle?.garantia.articulos[0]).toMatchObject({
      reemplaza_a: "art-0",
      articulo_id: 501,
      ruta: "taller",
      acciones_disponibles: [],
    });
    expect(result.current.detalle?.eventos[0]).toMatchObject({
      etapa_desde: "listo_entrega",
      etapa_hasta: "entregado",
      distancia_entrega_m: 342.8,
      auditoria_gps: "con_desvio",
    });
    expect(result.current.detalle?.eventos[0].imagenes[0]).toMatchObject({
      id: "img-firma",
      tipo: "firma",
      descripcion: "Firma de conformidad",
    });
  });

  it("409 no dispara reintento automático y traduce el conflicto", async () => {
    let llamadas = 0;

    server.use(
      ...garantiasOficinaHandlers({
        comandoFolio: {
          handler: () => {
            llamadas += 1;
            return HttpResponse.json(
              {
                title: "Conflict",
                status: 409,
                detail: "El folio ya fue cerrado.",
                errors: [{ message: "code=warranty_invalid_state" }],
              },
              { status: 409 },
            );
          },
        },
      }),
    );

    const adapter = crearAdapter();
    const identidad = nuevaIdentidadComando();

    await expect(
      adapter.ejecutarComandoFolio("gar-1", { tipo: "cerrar" }, identidad),
    ).rejects.toMatchObject({
      name: "DomainError",
      code: "warranty_invalid_state",
      message: "El folio ya fue cerrado.",
    });

    expect(llamadas).toBe(1);
  });

  it("422 warranty_deviation_justification_required permite reenviar con justificación usando una nueva clave", async () => {
    const llamadas: Array<{
      body: Record<string, unknown>;
      key: string | null;
    }> = [];

    server.use(
      ...garantiasOficinaHandlers({
        comandoFolio: {
          handler: ({ body, idempotencyKey }) => {
            llamadas.push({ body, key: idempotencyKey });
            if (!body.justificacion_desvio) {
              return HttpResponse.json(
                {
                  detail: "Se requiere justificación de desvío.",
                  errors: [
                    {
                      message:
                        "code=warranty_deviation_justification_required",
                    },
                  ],
                },
                { status: 422 },
              );
            }
            return HttpResponse.json({ ok: true });
          },
        },
      }),
    );

    const adapter = crearAdapter();
    const identidadInicial = nuevaIdentidadComando();

    await expect(
      adapter.ejecutarComandoFolio(
        "gar-1",
        { tipo: "cerrar" },
        identidadInicial,
      ),
    ).rejects.toMatchObject({
      name: "DomainError",
      code: "warranty_deviation_justification_required",
      message: "Se requiere justificación de desvío.",
    });

    const identidadConJustificacion = nuevaIdentidadComando();

    await expect(
      adapter.ejecutarComandoFolio(
        "gar-1",
        {
          tipo: "cerrar",
          justificacion_desvio: "Entrega en domicilio alterno",
        },
        identidadConJustificacion,
      ),
    ).resolves.toEqual({ ok: true });

    expect(llamadas).toHaveLength(2);
    expect(llamadas[0].key).toBe(identidadInicial.claveIdempotencia);
    expect(llamadas[1].key).toBe(identidadConJustificacion.claveIdempotencia);
    expect(llamadas[1].key).not.toBe(llamadas[0].key);
    expect(llamadas[1].body.justificacion_desvio).toBe(
      "Entrega en domicilio alterno",
    );
  });

  it("traduce errores Blob (404 JSON y 403 HTML) al descargar evidencia", async () => {
    server.use(
      ...garantiasOficinaHandlers({
        imagen: {
          error: {
            status: 404,
            body: {
              title: "Not Found",
              status: 404,
              detail: "La evidencia ya no existe.",
              errors: [{ message: "code=imagen_no_encontrada" }],
            },
          },
        },
      }),
    );

    const adapter = crearAdapter();

    const primerError = adapter.descargarImagen("gar-1", "evt-1", "img-1");
    await expect(primerError).rejects.toBeInstanceOf(DomainError);
    await expect(primerError).rejects.toMatchObject({
      code: "imagen_no_encontrada",
      message: "La evidencia ya no existe.",
    });

    server.use(
      ...garantiasOficinaHandlers({
        imagen: {
          error: {
            status: 403,
            body: "<html>Forbidden</html>",
            contentType: "text/html",
          },
        },
      }),
    );

    await expect(
      adapter.descargarImagen("gar-1", "evt-1", "img-1"),
    ).rejects.toMatchObject({
      code: "http_403",
      message: "No tienes permiso para realizar esta operación.",
    });
  });

  it("envía mover y no-devuelto al API con el cuerpo e Idempotency-Key exactos", async () => {
    const llamadas: Array<{
      id: string;
      articuloId: string;
      comando: string;
      body: Record<string, unknown>;
      key: string | null;
    }> = [];

    server.use(
      ...garantiasOficinaHandlers({
        comandoArticulo: {
          handler: ({ id, articuloId, comando, body, idempotencyKey }) => {
            llamadas.push({
              id,
              articuloId,
              comando,
              body,
              key: idempotencyKey,
            });
            return HttpResponse.json({ ok: true });
          },
        },
      }),
    );

    const adapter = crearAdapter();
    const idMover = nuevaIdentidadComando();
    const idNoDevueltoSinRol = nuevaIdentidadComando();
    const idNoDevueltoConRol = nuevaIdentidadComando();

    await adapter.ejecutarComandoArticulo(
      "gar-1",
      "art-1",
      { tipo: "mover", ubicacion: "almacen_revision" },
      idMover,
    );
    await expect(
      adapter.ejecutarComandoArticulo(
        "gar-1",
        "art-1",
        { tipo: "no-devuelto" } as unknown as SolicitudComandoArticulo,
        idNoDevueltoSinRol,
      ),
    ).rejects.toMatchObject({
      code: "warranty_decision_role_required",
    });
    await adapter.ejecutarComandoArticulo(
      "gar-1",
      "art-1",
      { tipo: "no-devuelto", rol_decisor: "oficina" },
      idNoDevueltoConRol,
    );

    expect(llamadas).toEqual([
      {
        id: "gar-1",
        articuloId: "art-1",
        comando: "mover",
        body: {
          ubicacion: "almacen_revision",
          device_created_at: idMover.deviceCreatedAt,
        },
        key: idMover.claveIdempotencia,
      },
      {
        id: "gar-1",
        articuloId: "art-1",
        comando: "no-devuelto",
        body: {
          rol_decisor: "oficina",
          device_created_at: idNoDevueltoConRol.deviceCreatedAt,
        },
        key: idNoDevueltoConRol.claveIdempotencia,
      },
    ]);
  });
});

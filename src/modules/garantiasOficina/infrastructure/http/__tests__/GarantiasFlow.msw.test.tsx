import type { ReactNode } from "react";
import axios from "axios";
import { HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { server } from "../../../../../test/msw/server";
import { garantiasOficinaHandlers } from "../../../../../test/msw/handlers/garantiasOficina";
import { DomainError } from "../../../domain/errors";
import { nuevaIdentidadComando } from "../../../domain/comandos";
import { GarantiasProvider } from "../../../presentation/context/GarantiasProvider";
import { useCatalogosGarantias } from "../../../presentation/hooks/useCatalogosGarantias";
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

  it("consume el catálogo completo real del API (19 etapas, 8 ubicaciones, 6 estados, 17 eventos)", async () => {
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
    expect(result.current.catalogos?.tipos_evento_detalle).toHaveLength(17);
    expect(result.current.catalogos?.origenes).toEqual([
      { codigo: "cliente", etiqueta: "Cliente" },
      { codigo: "piso", etiqueta: "Piso" },
    ]);
  });

  it("consulta la bandeja con contadores de vistas, siguiente paso, detenido, bitácora y ruta del artículo", async () => {
    let urlCapturada: URL | undefined;
    server.use(
      ...garantiasOficinaHandlers({
        listar: {
          assertParams: (url) => {
            urlCapturada = url;
          },
          response: {
            items: [
              {
                id: "gar-bandeja",
                folio: "GA-002781",
                origen: "cliente",
                cliente_id: 40,
                cliente_nombre: "Martha Elena Cisneros",
                cliente_telefono: "3515120099",
                ciudad: "Zamora",
                estado: "en_proceso",
                description: "Lavadora 19 kg",
                abierto_por: "uid-oficina",
                created_at: "2026-11-25T18:10:00Z",
                updated_at: "2026-11-29T16:00:00Z",
                fase_desde: "2026-11-27T12:00:00Z",
                fase_alcanzada: 2,
                dias_en_fase: 12,
                detenido: true,
                siguiente_paso: "Registrar dictamen",
                bitacora: [
                  {
                    codigo: "folio_abierto",
                    etiqueta: "Folio abierto",
                    fecha: "2026-11-25T18:10:00Z",
                    estado: "completado",
                  },
                  {
                    codigo: "enviado_proveedor",
                    etiqueta: "Enviado a proveedor",
                    fecha: "2026-11-29T16:00:00Z",
                    estado: "actual",
                    dias_en_paso: 10,
                    detenido: true,
                  },
                ],
                articulos: [
                  {
                    id: "art-1",
                    garantia_id: "gar-bandeja",
                    rol: "original",
                    clave: "LAV-19",
                    description: "Lavadora 19 kg",
                    ruta: "proveedor",
                    etapa: "dictamen_recibido",
                    ubicacion: "proveedor",
                    created_at: "2026-11-25T18:10:00Z",
                    updated_at: "2026-11-29T16:00:00Z",
                    ruta_pasos: [
                      {
                        codigo: "registrado",
                        etiqueta: "Registrado",
                        fecha: "2026-11-25T18:10:00Z",
                        estado: "completado",
                      },
                      {
                        codigo: "dictamen_recibido",
                        etiqueta: "Dictamen recibido",
                        fecha: "2026-11-29T16:00:00Z",
                        estado: "actual",
                      },
                    ],
                  },
                ],
              },
            ],
            next_cursor: "",
            has_more: false,
            contadores_vistas: {
              todas: 21,
              por_recibir: 3,
              en_revision: 5,
              proveedor_y_taller: 7,
              por_entregar: 2,
              por_cerrar: 4,
            },
          },
        },
      }),
    );

    const { result } = renderHook(
      () => ({
        catalogos: useCatalogosGarantias(),
        bandeja: useBandejaGarantias({
          vista: "proveedor_y_taller",
          q: "Martha",
        }),
      }),
      { wrapper: wrapperConAdapter() },
    );

    await waitFor(() => {
      expect(result.current.catalogos.cargando).toBe(false);
      expect(result.current.bandeja.cargando).toBe(false);
    });

    expect(urlCapturada?.searchParams.get("vista")).toBe("proveedor_y_taller");
    expect(urlCapturada?.searchParams.get("q")).toBe("Martha");
    expect(result.current.bandeja.pagina?.contadores_vistas).toEqual({
      todas: 21,
      por_recibir: 3,
      en_revision: 5,
      proveedor_y_taller: 7,
      por_entregar: 2,
      por_cerrar: 4,
    });
    expect(result.current.bandeja.pagina?.items[0]).toMatchObject({
      cliente_nombre: "Martha Elena Cisneros",
      dias_en_fase: 12,
      detenido: true,
      siguiente_paso: "Registrar dictamen",
    });
    expect(result.current.bandeja.pagina?.items[0].bitacora).toHaveLength(2);
    expect(
      result.current.bandeja.pagina?.items[0].articulos[0].ruta_pasos,
    ).toHaveLength(2);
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
                },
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

  it("422 warranty_deviation_justification_required permite reenviar con justificación y la misma clave", async () => {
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
    const identidad = nuevaIdentidadComando();

    await expect(
      adapter.ejecutarComandoFolio("gar-1", { tipo: "cerrar" }, identidad),
    ).rejects.toMatchObject({
      name: "DomainError",
      code: "warranty_deviation_justification_required",
      message: "Se requiere justificación de desvío.",
    });

    await expect(
      adapter.ejecutarComandoFolio(
        "gar-1",
        {
          tipo: "cerrar",
          justificacion_desvio: "Entrega en domicilio alterno",
        },
        identidad,
      ),
    ).resolves.toEqual({ ok: true });

    expect(llamadas).toHaveLength(2);
    expect(llamadas[0].key).toBe(identidad.claveIdempotencia);
    expect(llamadas[1].key).toBe(identidad.claveIdempotencia);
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
});

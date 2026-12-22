import { afterEach, describe, expect, it, vi } from "vitest";
import { AxiosError, type AxiosInstance, type AxiosResponse } from "axios";
import { makeFakeCatalogosGarantias } from "../../../application/__tests__/fakeGarantiasPort";
import { DomainError } from "../../../domain/errors";
import { rangoFiltroGarantias } from "../../../domain/fechas";
import { HttpGarantiasAdapter } from "../HttpGarantiasAdapter";

function crearAdapter() {
  const get = vi.fn();
  const client = { get } as unknown as AxiosInstance;
  return { adapter: new HttpGarantiasAdapter(client), get };
}

describe("HttpGarantiasAdapter", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("consulta la bandeja con filtros y límite del servidor", async () => {
    const { adapter, get } = crearAdapter();
    const pagina = {
      items: [],
      next_cursor: "",
      has_more: false,
    };
    get.mockResolvedValue({ data: pagina });

    const resultado = await adapter.listar(
      { estado: "abierta", origen: "cliente", cliente_id: 42 },
      { limit: 20 },
    );

    expect(resultado).toEqual(pagina);
    expect(get).toHaveBeenCalledWith(
      "/garantias",
      expect.objectContaining({
        params: {
          estado: "abierta",
          origen: "cliente",
          cliente_id: 42,
          limit: 20,
        },
      }),
    );
  });

  it("envía el cursor para obtener la página siguiente", async () => {
    const { adapter, get } = crearAdapter();
    get.mockResolvedValue({
      data: { items: [], next_cursor: "", has_more: false },
    });

    await adapter.listar(
      { etapa: "en_revision", ubicacion: "taller" },
      { limit: 10, cursor: "cursor-abc" },
    );

    expect(get).toHaveBeenCalledWith(
      "/garantias",
      expect.objectContaining({
        params: {
          etapa: "en_revision",
          ubicacion: "taller",
          limit: 10,
          cursor: "cursor-abc",
        },
      }),
    );
  });

  it("envía filtros desde/hasta en RFC3339 anclados a zona del negocio", async () => {
    const { adapter, get } = crearAdapter();
    get.mockResolvedValue({
      data: { items: [], next_cursor: "", has_more: false },
    });

    const filtros = rangoFiltroGarantias("2026-11-10", "2026-11-15");
    await adapter.listar(filtros, { limit: 20 });

    expect(get).toHaveBeenCalledWith(
      "/garantias",
      expect.objectContaining({
        params: {
          desde: "2026-11-10T06:00:00Z",
          hasta: "2026-11-16T06:00:00Z",
          limit: 20,
        },
      }),
    );
  });

  it("envía vista, búsqueda q limpia y mios, y consulta GET /garantias/contadores", async () => {
    const { adapter, get } = crearAdapter();
    get.mockResolvedValue({
      data: { items: [], next_cursor: "", has_more: false },
    });

    await adapter.listar(
      { vista: "proveedor_taller", q: "  GA-002796  ", mios: true },
      { limit: 20 },
    );
    expect(get).toHaveBeenLastCalledWith(
      "/garantias",
      expect.objectContaining({
        params: {
          vista: "proveedor_taller",
          q: "GA-002796",
          mios: true,
          limit: 20,
        },
      }),
    );

    await adapter.listar({ vista: "todas", q: "   " }, { limit: 20 });
    expect(get).toHaveBeenLastCalledWith(
      "/garantias",
      expect.objectContaining({
        params: {
          limit: 20,
        },
      }),
    );

    const contadoresDto = {
      todas: 21,
      vistas: [
        { codigo: "por_recibir", etiqueta: "Por recibir", total: 3 },
        { codigo: "en_revision", etiqueta: "En revisión", total: 5 },
        { codigo: "proveedor_taller", etiqueta: "Proveedor y taller", total: 7 },
        { codigo: "por_entregar", etiqueta: "Por entregar", total: 2 },
        { codigo: "por_cerrar", etiqueta: "Por cerrar", total: 4 },
      ],
    };
    get.mockResolvedValueOnce({ data: contadoresDto });

    const contadores = await adapter.obtenerContadores({
      q: "  Martha  ",
      estado: "en_proceso",
      origen: "cliente",
      cliente_id: 24037,
      etapa: "en_taller",
      ubicacion: "taller",
      desde: "2026-11-10T06:00:00Z",
      hasta: "2026-11-16T06:00:00Z",
      mios: true,
    });
    expect(contadores).toEqual(contadoresDto);
    expect(get).toHaveBeenLastCalledWith(
      "/garantias/contadores",
      expect.objectContaining({
        params: {
          q: "Martha",
          estado: "en_proceso",
          origen: "cliente",
          cliente_id: 24037,
          etapa: "en_taller",
          ubicacion: "taller",
          desde: "2026-11-10T06:00:00Z",
          hasta: "2026-11-16T06:00:00Z",
          mios: true,
        },
      }),
    );

    get.mockResolvedValueOnce({ data: contadoresDto });
    await adapter.obtenerContadores({ q: "   " });
    expect(get).toHaveBeenLastCalledWith(
      "/garantias/contadores",
      expect.objectContaining({
        params: {},
      }),
    );
  });

  it("mapea la bandeja con todos los campos del contrato DTO", async () => {
    const { adapter, get } = crearAdapter();
    const dto = {
      items: [
        {
          id: "garantia-1",
          folio: "GA-0001",
          origen: "cliente",
          cliente_id: 42,
          venta_id: 901,
          estado_cuenta: "liquidada",
          estado: "cerrado",
          description: "Respaldo dañado",
          vigencia_hasta: "2026-12-31",
          calle: "Av. Madero",
          numero_exterior: "123",
          colonia: "Centro",
          localidad: "Morelia",
          ciudad: "Morelia",
          codigo_postal: "58000",
          gps_lat: 19.702,
          gps_lon: -101.192,
          abierto_por: "uid-cobrador",
          cerrado_en: "2026-11-20T18:00:00Z",
          created_at: "2026-11-10T10:00:00Z",
          updated_at: "2026-11-20T18:00:00Z",
          articulos: [
            {
              id: "art-1",
              garantia_id: "garantia-1",
              rol: "original",
              reemplaza_a: null,
              articulo_id: 550,
              clave: "SILL-01",
              description: "Sillón reclinable",
              ruta: "taller",
              etapa: "entregado",
              ubicacion: "entregado",
              dictamen: "aceptada",
              desenlace: "reparado",
              cerrado_en: "2026-11-20T17:30:00Z",
              created_at: "2026-11-10T10:00:00Z",
              updated_at: "2026-11-20T17:30:00Z",
              acciones_disponibles: [],
            },
          ],
          acciones_disponibles: [],
        },
      ],
      next_cursor: "cursor-2",
      has_more: true,
    };
    get.mockResolvedValue({ data: dto });

    const resultado = await adapter.listar({}, { limit: 20 });

    expect(resultado.has_more).toBe(true);
    expect(resultado.next_cursor).toBe("cursor-2");
    expect(resultado.items[0]).toMatchObject({
      id: "garantia-1",
      vigencia_hasta: "2026-12-31",
      calle: "Av. Madero",
      gps_lat: 19.702,
      cerrado_en: "2026-11-20T18:00:00Z",
    });
    expect(resultado.items[0].articulos[0]).toMatchObject({
      articulo_id: 550,
      cerrado_en: "2026-11-20T17:30:00Z",
      acciones_disponibles: [],
    });
    expect(resultado.items[0].articulos[0]).not.toHaveProperty("reemplaza_a");
  });

  it("consulta y mapea el detalle completo del folio indicado", async () => {
    const { adapter, get } = crearAdapter();
    const detalleDto = {
      garantia: {
        id: "folio-1",
        folio: "GA-0002",
        origen: "piso",
        estado: "entregado",
        description: "Mesa de centro",
        abierto_por: "uid-oficina",
        created_at: "2026-11-10T10:00:00Z",
        updated_at: "2026-11-15T12:00:00Z",
        articulos: [
          {
            id: "art-reemplazo",
            garantia_id: "folio-1",
            rol: "reemplazo",
            reemplaza_a: "art-original",
            articulo_id: 777,
            clave: "MESA-02",
            description: "Mesa nueva",
            etapa: "entregado",
            ubicacion: "entregado",
            created_at: "2026-11-12T10:00:00Z",
            updated_at: "2026-11-15T12:00:00Z",
            acciones_disponibles: [
              {
                accion: "registrar_desenlace",
                etiqueta: "Registrar destino",
              },
            ],
          },
        ],
        acciones_disponibles: [
          { accion: "cerrar", etiqueta: "Cerrar garantía" },
        ],
      },
      eventos: [
        {
          id: "evt-1",
          garantia_id: "folio-1",
          articulo_ref: "art-reemplazo",
          tipo: "entrega",
          description: "Entregado al cliente",
          etapa_desde: "listo_entrega",
          etapa_hasta: "entregado",
          usuario: "uid-chofer",
          rol_decisor: "oficina",
          gps_lat: 19.7,
          gps_lon: -101.2,
          created_at: "2026-11-15T12:00:00Z",
          device_created_at: "2026-11-15T11:59:00Z",
          clave_idempotencia: "key-1",
          distancia_entrega_m: 120.5,
          auditoria_gps: "sin_desvio",
          imagenes: [
            {
              id: "img-1",
              tipo: "firma",
              descripcion: "Firma de conformidad",
              subida_por: "uid-chofer",
              created_at: "2026-11-15T12:00:00Z",
              url: "/garantias/folio-1/eventos/evt-1/imagenes/img-1",
            },
          ],
        },
      ],
    };
    get.mockResolvedValue({ data: detalleDto });

    const resultado = await adapter.obtener("folio-1");

    expect(resultado.garantia.articulos[0]).toMatchObject({
      reemplaza_a: "art-original",
      articulo_id: 777,
      acciones_disponibles: [
        {
          accion: "registrar_desenlace",
          etiqueta: "Registrar destino",
        },
      ],
    });
    expect(resultado.eventos[0]).toMatchObject({
      etapa_desde: "listo_entrega",
      etapa_hasta: "entregado",
      distancia_entrega_m: 120.5,
      auditoria_gps: "sin_desvio",
    });
    expect(resultado.eventos[0].imagenes[0]).toEqual({
      id: "img-1",
      tipo: "firma",
      descripcion: "Firma de conformidad",
      subida_por: "uid-chofer",
      created_at: "2026-11-15T12:00:00Z",
      url: "/garantias/folio-1/eventos/evt-1/imagenes/img-1",
    });
    expect(get).toHaveBeenCalledWith(
      "/garantias/folio-1",
      expect.objectContaining({ signal: undefined }),
    );
  });

  it("descarga la imagen autenticada como blob", async () => {
    const { adapter, get } = crearAdapter();
    const imagen = new Blob(["imagen"], { type: "image/png" });
    get.mockResolvedValue({ data: imagen });

    const resultado = await adapter.descargarImagen(
      "garantia-1",
      "evento-2",
      "imagen-3",
    );

    expect(resultado).toBe(imagen);
    expect(get).toHaveBeenCalledWith(
      "/garantias/garantia-1/eventos/evento-2/imagenes/imagen-3",
      expect.objectContaining({
        responseType: "blob",
      }),
    );
  });

  it("propaga errores genéricos del servidor como DomainError sin filtrar texto técnico", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { adapter, get } = crearAdapter();
    get.mockRejectedValue(new Error("Servidor no disponible"));

    await expect(
      adapter.listar({}, { limit: 20 }),
    ).rejects.toMatchObject({
      name: "DomainError",
      code: "error_inesperado",
      message: "Ocurrió un error inesperado.",
    });
    expect(errorSpy).toHaveBeenCalled();
  });

  it("traduce a español errores HTTP 403 al listar y errores Blob al descargar imagen", async () => {
    const { adapter, get } = crearAdapter();
    const error403 = new AxiosError("Request failed with status code 403");
    error403.response = { status: 403, data: {} } as AxiosResponse;
    get.mockRejectedValueOnce(error403);

    await expect(adapter.listar({}, { limit: 20 })).rejects.toMatchObject({
      name: "DomainError",
      code: "http_403",
      message: "No tienes permiso para realizar esta operación.",
    });

    const blobError = new AxiosError("Request failed with status code 404");
    blobError.response = {
      status: 404,
      data: new Blob(
        [JSON.stringify({ code: "imagen_no_encontrada", detail: "La foto no existe." })],
        { type: "application/json" },
      ),
    } as AxiosResponse;
    get.mockRejectedValueOnce(blobError);

    const promesa = adapter.descargarImagen("g-1", "e-1", "img-1");
    await expect(promesa).rejects.toBeInstanceOf(DomainError);
    await expect(promesa).rejects.toMatchObject({
      code: "imagen_no_encontrada",
      message: "La foto no existe.",
    });
  });
});


describe("Catálogos de garantías", () => {
  it("consulta el endpoint de catálogos", async () => {
    const { adapter, get } = crearAdapter();
    const catalogos = makeFakeCatalogosGarantias({
      etapas: ["registrado", "en_revision"],
      ubicaciones: ["taller"],
      estados: ["abierto"],
      tipos_evento: [],
      transiciones: [],
    });

    get.mockResolvedValue({ data: catalogos });

    await expect(adapter.obtenerCatalogos()).resolves.toEqual(catalogos);
    expect(get).toHaveBeenCalledWith(
      "/garantias/catalogos",
      { signal: undefined },
    );
  });

  it("consulta /me para permisos y rechaza formatos inválidos o errores HTTP", async () => {
    const { adapter, get } = crearAdapter();
    get.mockResolvedValueOnce({
      data: { permisos: ["garantias:leer", "garantias:actualizar"] },
    });

    await expect(adapter.obtenerPermisos()).resolves.toEqual([
      "garantias:leer",
      "garantias:actualizar",
    ]);
    expect(get).toHaveBeenCalledWith("/me", { signal: undefined });

    get.mockResolvedValueOnce({
      data: { permisos: ["garantias:leer", 123] },
    });
    await expect(adapter.obtenerPermisos()).rejects.toMatchObject({
      name: "DomainError",
      code: "garantias_respuesta_invalida",
      message: "La respuesta de permisos no es válida",
    });

    const err403 = new AxiosError("Request failed with status code 403");
    err403.response = { status: 403, data: {} } as AxiosResponse;
    get.mockRejectedValueOnce(err403);
    await expect(adapter.obtenerPermisos()).rejects.toMatchObject({
      name: "DomainError",
      code: "http_403",
      message: "No tienes permiso para realizar esta operación.",
    });
  });
});

describe("Comandos de garantías", () => {
  it("conserva la clave y la fecha al reintentar", async () => {
    const post = vi.fn().mockResolvedValue({ data: { ok: true } });
    const client = { post } as unknown as AxiosInstance;
    const adapter = new HttpGarantiasAdapter(client);

    const identidad = {
      claveIdempotencia: "50f89b87-68f3-460c-a117-dfd313ddf281",
      deviceCreatedAt: "2026-11-13T14:00:00.000Z",
    };

    const comando = {
      tipo: "diagnostico" as const,
      ruta: "taller" as const,
      rol_decisor: "tecnica" as const,
    };

    await adapter.ejecutarComandoArticulo(
      "garantia-1", "articulo-1", comando, identidad,
    );

    await adapter.ejecutarComandoArticulo(
      "garantia-1", "articulo-1", comando, identidad,
    );

    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[0]).toEqual(post.mock.calls[1]);

    expect(post).toHaveBeenCalledWith(
      "/garantias/garantia-1/articulos/articulo-1/diagnostico",
      {
        ruta: "taller",
        rol_decisor: "tecnica",
        device_created_at: identidad.deviceCreatedAt,
      },
      expect.objectContaining({
        headers: {
          "Idempotency-Key": identidad.claveIdempotencia,
        },
      }),
    );
  });

  it.each([
    {
      comando: { tipo: "dictamen", dictamen: "aceptada" },
      ruta: "dictamen",
      datos: { dictamen: "aceptada" },
    },
    {
      comando: { tipo: "cambio-fisico", rol_decisor: "oficina" },
      ruta: "cambio-fisico",
      datos: { rol_decisor: "oficina" },
    },
    {
      comando: { tipo: "desenlace", desenlace: "reparado" },
      ruta: "desenlace",
      datos: { desenlace: "reparado" },
    },
  ] as const)("envía correctamente el comando $ruta", async ({ comando, ruta, datos }) => {
    const post = vi.fn().mockResolvedValue({ data: {} });
    const adapter = new HttpGarantiasAdapter(
      { post } as unknown as AxiosInstance,
    );

    const identidad = {
      claveIdempotencia: "50f89b87-68f3-460c-a117-dfd313ddf281",
      deviceCreatedAt: "2026-11-13T14:00:00.000Z",
    };

    await adapter.ejecutarComandoArticulo(
      "garantia-1",
      "articulo-1",
      comando,
      identidad,
    );

    expect(post).toHaveBeenCalledWith(
      `/garantias/garantia-1/articulos/articulo-1/${ruta}`,
      { ...datos, device_created_at: identidad.deviceCreatedAt },
      expect.objectContaining({
        headers: { "Idempotency-Key": identidad.claveIdempotencia },
      }),
    );
  });
});

describe("Comandos de folio", () => {
  const identidad = {
    claveIdempotencia: "50f89b87-68f3-460c-a117-dfd313ddf281",
    deviceCreatedAt: "2026-11-13T14:00:00.000Z",
  };

  it.each([
    {
      comando: { tipo: "listo-entrega" },
      ruta: "listo-entrega",
      datos: {},
    },
    {
      comando: { tipo: "cancelar", motivo: "Solicitud del cliente" },
      ruta: "cancelar",
      datos: { motivo: "Solicitud del cliente" },
    },
    {
      comando: {
        tipo: "cerrar",
        justificacion_desvio: "Entrega en domicilio alternativo",
      },
      ruta: "cerrar",
      datos: {
        justificacion_desvio: "Entrega en domicilio alternativo",
      },
    },
  ] as const)("envía correctamente $ruta", async ({ comando, ruta, datos }) => {
    const post = vi.fn().mockResolvedValue({ data: {} });
    const adapter = new HttpGarantiasAdapter(
      { post } as unknown as AxiosInstance,
    );

    await adapter.ejecutarComandoFolio(
      "garantia-1",
      comando,
      identidad,
    );

    expect(post).toHaveBeenCalledWith(
      `/garantias/garantia-1/${ruta}`,
      {
        ...datos,
        device_created_at: identidad.deviceCreatedAt,
      },
      expect.objectContaining({
        headers: {
          "Idempotency-Key": identidad.claveIdempotencia,
        },
      }),
    );
  });

  it("un reintento conserva el encabezado y el cuerpo", async () => {
    const post = vi.fn().mockResolvedValue({ data: {} });
    const adapter = new HttpGarantiasAdapter(
      { post } as unknown as AxiosInstance,
    );

    const comando = {
      tipo: "cancelar" as const,
      motivo: "Solicitud del cliente",
    };

    await adapter.ejecutarComandoFolio("garantia-1", comando, identidad);
    await adapter.ejecutarComandoFolio("garantia-1", comando, identidad);

    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[0]).toEqual(post.mock.calls[1]);
  });
});

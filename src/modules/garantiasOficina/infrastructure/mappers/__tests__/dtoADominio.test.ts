import { afterEach, describe, expect, it, vi } from "vitest";
import { DomainError } from "../../../domain/errors";
import {
  mapArticuloGarantia,
  mapCatalogosGarantias,
  mapDetalleGarantia,
  mapEventoGarantia,
  mapGarantia,
  mapImagenGarantia,
  mapPaginaGarantias,
  mapPermisosUsuario,
} from "../dtoADominio";

function imagenDtoBase(overrides: Record<string, unknown> = {}) {
  return {
    id: "img-1",
    tipo: "evidencia",
    descripcion: "Foto del daño lateral",
    subida_por: "uid-agente",
    created_at: "2026-11-15T10:00:00Z",
    url: "/garantias/gar-1/eventos/evt-1/imagenes/img-1",
    ...overrides,
  };
}

function articuloDtoBase(overrides: Record<string, unknown> = {}) {
  return {
    id: "art-1",
    garantia_id: "gar-1",
    rol: "original",
    clave: "SILL-01",
    description: "Sillón reclinable",
    etapa: "registrado",
    ubicacion: "domicilio_cliente",
    created_at: "2026-11-15T09:00:00Z",
    updated_at: "2026-11-15T09:00:00Z",
    ...overrides,
  };
}

function garantiaDtoBase(overrides: Record<string, unknown> = {}) {
  return {
    id: "gar-1",
    folio: "GA-0010",
    origen: "cliente",
    estado: "abierto",
    description: "Costura abierta",
    abierto_por: "uid-agente",
    created_at: "2026-11-15T09:00:00Z",
    updated_at: "2026-11-15T09:00:00Z",
    articulos: [],
    ...overrides,
  };
}

function eventoDtoBase(overrides: Record<string, unknown> = {}) {
  return {
    id: "evt-1",
    garantia_id: "gar-1",
    tipo: "apertura",
    description: "Se abrió el folio",
    usuario: "uid-agente",
    created_at: "2026-11-15T09:00:00Z",
    device_created_at: "2026-11-15T08:59:50Z",
    clave_idempotencia: "key-apertura",
    imagenes: [],
    ...overrides,
  };
}

describe("dtoADominio (garantiasOficina)", () => {
  it("mapea una imagen completa incluyendo tipo, descripcion, subida_por y url", () => {
    const imagen = mapImagenGarantia(
      imagenDtoBase({ tipo: "firma", descripcion: "Firma de conformidad" }),
    );

    expect(imagen).toEqual({
      id: "img-1",
      tipo: "firma",
      descripcion: "Firma de conformidad",
      subida_por: "uid-agente",
      created_at: "2026-11-15T10:00:00Z",
      url: "/garantias/gar-1/eventos/evt-1/imagenes/img-1",
    });
  });

  it("mapea un artículo con todos sus campos opcionales (reemplaza_a, articulo_id, cerrado_en)", () => {
    const articulo = mapArticuloGarantia(
      articuloDtoBase({
        rol: "reemplazo",
        reemplaza_a: "art-0",
        articulo_id: 991,
        ruta: "proveedor",
        dictamen: "aceptada",
        desenlace: "reemplazado",
        cerrado_en: "2026-11-20T18:00:00Z",
      }),
    );

    expect(articulo).toEqual({
      id: "art-1",
      garantia_id: "gar-1",
      rol: "reemplazo",
      reemplaza_a: "art-0",
      articulo_id: 991,
      clave: "SILL-01",
      description: "Sillón reclinable",
      ruta: "proveedor",
      etapa: "registrado",
      ubicacion: "domicilio_cliente",
      dictamen: "aceptada",
      desenlace: "reemplazado",
      cerrado_en: "2026-11-20T18:00:00Z",
      created_at: "2026-11-15T09:00:00Z",
      updated_at: "2026-11-15T09:00:00Z",
    });
  });

  it("omite los campos opcionales nulos en artículo, garantía y evento", () => {
    const articulo = mapArticuloGarantia(
      articuloDtoBase({
        reemplaza_a: null,
        articulo_id: null,
        ruta: null,
        dictamen: null,
        desenlace: null,
        cerrado_en: null,
      }),
    );

    expect("reemplaza_a" in articulo).toBe(false);
    expect("articulo_id" in articulo).toBe(false);
    expect("ruta" in articulo).toBe(false);
    expect("dictamen" in articulo).toBe(false);
    expect("desenlace" in articulo).toBe(false);
    expect("cerrado_en" in articulo).toBe(false);

    const garantia = mapGarantia(
      garantiaDtoBase({
        cliente_id: null,
        venta_id: null,
        estado_cuenta: null,
        vigencia_hasta: null,
        calle: null,
        numero_exterior: null,
        colonia: null,
        localidad: null,
        ciudad: null,
        codigo_postal: null,
        gps_lat: null,
        gps_lon: null,
        cerrado_en: null,
      }),
    );

    expect("vigencia_hasta" in garantia).toBe(false);
    expect("calle" in garantia).toBe(false);
    expect("gps_lat" in garantia).toBe(false);
    expect("cerrado_en" in garantia).toBe(false);

    const evento = mapEventoGarantia(
      eventoDtoBase({
        articulo_ref: null,
        etapa_desde: null,
        etapa_hasta: null,
        rol_decisor: null,
        gps_lat: null,
        gps_lon: null,
        distancia_entrega_m: null,
        auditoria_gps: null,
      }),
    );

    expect("etapa_desde" in evento).toBe(false);
    expect("etapa_hasta" in evento).toBe(false);
    expect("distancia_entrega_m" in evento).toBe(false);
    expect("auditoria_gps" in evento).toBe(false);
    expect("rol_decisor" in evento).toBe(false);
  });

  it("mantiene usuario y rol_decisor independientes sin derivar rol_decisor desde usuario", () => {
    const conRol = mapEventoGarantia(
      eventoDtoBase({ usuario: "uid-chofer", rol_decisor: "tecnica" }),
    );
    expect(conRol.usuario).toBe("uid-chofer");
    expect(conRol.rol_decisor).toBe("tecnica");

    const sinRol = mapEventoGarantia(
      eventoDtoBase({ usuario: "oficina", rol_decisor: undefined }),
    );
    expect(sinRol.usuario).toBe("oficina");
    expect("rol_decisor" in sinRol).toBe(false);
  });

  it("mapea una garantía completa con vigencia, domicilio, GPS, cerrado_en y artículos", () => {
    const garantia = mapGarantia(
      garantiaDtoBase({
        cliente_id: 120,
        venta_id: 456,
        estado_cuenta: "liquidada",
        vigencia_hasta: "2026-12-31",
        calle: "Av. Camelinas",
        numero_exterior: "400",
        colonia: "Chapultepec",
        localidad: "Morelia",
        ciudad: "Morelia",
        codigo_postal: "58260",
        gps_lat: 19.69,
        gps_lon: -101.18,
        cerrado_en: "2026-11-22T15:30:00Z",
        articulos: [articuloDtoBase()],
      }),
    );

    expect(garantia).toMatchObject({
      cliente_id: 120,
      venta_id: 456,
      estado_cuenta: "liquidada",
      vigencia_hasta: "2026-12-31",
      calle: "Av. Camelinas",
      numero_exterior: "400",
      colonia: "Chapultepec",
      localidad: "Morelia",
      ciudad: "Morelia",
      codigo_postal: "58260",
      gps_lat: 19.69,
      gps_lon: -101.18,
      cerrado_en: "2026-11-22T15:30:00Z",
    });
    expect(garantia.articulos).toHaveLength(1);
  });

  it("mapea los campos nuevos de bandeja, bitácora, contadores_vistas y ruta_pasos", () => {
    const pagina = mapPaginaGarantias({
      items: [
        garantiaDtoBase({
          cliente_nombre: "Martha Elena Cisneros",
          cliente_telefono: "3515120099",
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
            articuloDtoBase({
              ruta_pasos: [
                {
                  codigo: "registrado",
                  etiqueta: "Registrado",
                  fecha: "2026-11-25T18:10:00Z",
                  estado: "completado",
                },
                {
                  codigo: "enviado_proveedor",
                  etiqueta: "Enviado a proveedor",
                  fecha: "2026-11-29T16:00:00Z",
                  estado: "actual",
                },
              ],
            }),
          ],
        }),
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
    });

    expect(pagina.contadores_vistas).toEqual({
      todas: 21,
      por_recibir: 3,
      en_revision: 5,
      proveedor_y_taller: 7,
      por_entregar: 2,
      por_cerrar: 4,
    });
    expect(pagina.items[0]).toMatchObject({
      cliente_nombre: "Martha Elena Cisneros",
      cliente_telefono: "3515120099",
      fase_desde: "2026-11-27T12:00:00Z",
      fase_alcanzada: 2,
      dias_en_fase: 12,
      detenido: true,
      siguiente_paso: "Registrar dictamen",
    });
    expect(pagina.items[0].bitacora).toHaveLength(2);
    expect(pagina.items[0].articulos[0].ruta_pasos).toHaveLength(2);
  });

  it("mapea página, detalle con etapa_desde/etapa_hasta e imágenes, y catálogos dinámicos", () => {
    const pagina = mapPaginaGarantias({
      items: [garantiaDtoBase()],
      next_cursor: "c-2",
      has_more: true,
    });
    expect(pagina.items).toHaveLength(1);
    expect(pagina.next_cursor).toBe("c-2");
    expect(pagina.has_more).toBe(true);

    const detalle = mapDetalleGarantia({
      garantia: garantiaDtoBase(),
      eventos: [
        eventoDtoBase({
          articulo_ref: "art-1",
          etapa_desde: "registrado",
          etapa_hasta: "en_revision",
          rol_decisor: "oficina",
          gps_lat: 19.7,
          gps_lon: -101.1,
          distancia_entrega_m: 85.4,
          auditoria_gps: "con_desvio",
          imagenes: [imagenDtoBase()],
        }),
      ],
    });
    expect(detalle.eventos[0]).toMatchObject({
      etapa_desde: "registrado",
      etapa_hasta: "en_revision",
      distancia_entrega_m: 85.4,
      auditoria_gps: "con_desvio",
    });
    expect(detalle.eventos[0].imagenes).toHaveLength(1);

    const catalogos = mapCatalogosGarantias({
      etapas: ["etapa_inventada"],
      ubicaciones: ["bodega_nueva"],
      estados: ["estado_nuevo"],
      tipos_evento: ["evento_custom"],
      transiciones: [
        {
          origen: "origen_custom",
          etapa: "etapa_inventada",
          siguientes: ["otra_etapa"],
        },
      ],
      rutas: [{ codigo: "ruta_x", etiqueta: "Ruta X" }],
      dictamenes: [{ codigo: "dict_x", etiqueta: "Dictamen X" }],
      roles_decisor: [{ codigo: "rol_x", etiqueta: "Rol X" }],
      desenlaces: [
        { codigo: "des_reg", etiqueta: "Desenlace registrable", registrable: true },
        { codigo: "des_auto", etiqueta: "Desenlace automático", registrable: false },
      ],
      etapas_detalle: [{ codigo: "etapa_inventada", etiqueta: "Etapa inventada" }],
      ubicaciones_detalle: [{ codigo: "bodega_nueva", etiqueta: "Bodega nueva" }],
      estados_detalle: [{ codigo: "estado_nuevo", etiqueta: "Estado nuevo" }],
      tipos_evento_detalle: [{ codigo: "evento_custom", etiqueta: "Evento custom" }],
      origenes: [{ codigo: "origen_custom", etiqueta: "Origen custom" }],
      estados_cuenta: [{ codigo: "cta_x", etiqueta: "Cuenta X" }],
      roles_articulo: [{ codigo: "art_x", etiqueta: "Artículo X" }],
      auditorias_gps: [{ codigo: "sin_desvio", etiqueta: "Sin desvío" }],
      tipos_imagen: [{ codigo: "firma", etiqueta: "Firma de conformidad" }],
    });
    expect(catalogos.etapas).toEqual(["etapa_inventada"]);
    expect(catalogos.transiciones[0].siguientes).toEqual(["otra_etapa"]);
    expect(catalogos.origenes).toEqual([
      { codigo: "origen_custom", etiqueta: "Origen custom" },
    ]);
    expect(catalogos.desenlaces).toEqual([
      { codigo: "des_reg", etiqueta: "Desenlace registrable", registrable: true },
      { codigo: "des_auto", etiqueta: "Desenlace automático", registrable: false },
    ]);
    expect(catalogos.auditorias_gps).toEqual([
      { codigo: "sin_desvio", etiqueta: "Sin desvío" },
    ]);
  });

  it("mapea permisos efectivos de /me y rechaza formatos inválidos", () => {
    expect(() =>
      mapPermisosUsuario({ permisos: ["garantias:leer", 123] }),
    ).toThrow("La respuesta de permisos no es válida");
    expect(() => mapPermisosUsuario(null)).toThrow(
      "La respuesta de permisos no es válida",
    );
    expect(
      mapPermisosUsuario({ permisos: ["garantias:leer", "garantias:cerrar"] }),
    ).toEqual(["garantias:leer", "garantias:cerrar"]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["raíz de página nula", () => mapPaginaGarantias(null)],
    ["raíz de detalle como arreglo", () => mapDetalleGarantia([])],
    [
      "items no es arreglo",
      () => mapPaginaGarantias({ items: null, next_cursor: "", has_more: false }),
    ],
    [
      "has_more no es booleano",
      () => mapPaginaGarantias({ items: [], next_cursor: "", has_more: "si" }),
    ],
    [
      "campo requerido de garantía inválido",
      () => mapGarantia(garantiaDtoBase({ folio: 123 })),
    ],
    [
      "campo numérico opcional con NaN",
      () => mapGarantia(garantiaDtoBase({ gps_lat: Number.NaN })),
    ],
    [
      "campo opcional de texto con número",
      () => mapArticuloGarantia(articuloDtoBase({ reemplaza_a: 42 })),
    ],
    [
      "artículos de garantía no es arreglo",
      () => mapGarantia(garantiaDtoBase({ articulos: "invalido" })),
    ],
    [
      "eventos de detalle no es arreglo",
      () => mapDetalleGarantia({ garantia: garantiaDtoBase(), eventos: null }),
    ],
    [
      "imágenes de evento no es arreglo",
      () => mapEventoGarantia(eventoDtoBase({ imagenes: {} })),
    ],
    [
      "imagen sin url válida",
      () => mapImagenGarantia(imagenDtoBase({ url: 100 })),
    ],
    [
      "catálogos con transiciones inválidas",
      () =>
        mapCatalogosGarantias({
          etapas: [],
          ubicaciones: [],
          estados: [],
          tipos_evento: [],
          transiciones: [{ origen: "piso", etapa: "registrado", siguientes: [1] }],
          rutas: [],
          dictamenes: [],
          roles_decisor: [],
          desenlaces: [],
          etapas_detalle: [],
          ubicaciones_detalle: [],
          estados_detalle: [],
          tipos_evento_detalle: [],
          origenes: [],
          estados_cuenta: [],
          roles_articulo: [],
          auditorias_gps: [],
          tipos_imagen: [],
        }),
    ],
    [
      "catálogos con orígenes como texto en lugar de objetos",
      () =>
        mapCatalogosGarantias({
          etapas: [],
          ubicaciones: [],
          estados: [],
          tipos_evento: [],
          transiciones: [],
          rutas: [],
          dictamenes: [],
          roles_decisor: [],
          desenlaces: [],
          etapas_detalle: [],
          ubicaciones_detalle: [],
          estados_detalle: [],
          tipos_evento_detalle: [],
          origenes: ["cliente"],
          estados_cuenta: [],
          roles_articulo: [],
          auditorias_gps: [],
          tipos_imagen: [],
        }),
    ],
    [
      "catálogos con desenlace sin booleano registrable",
      () =>
        mapCatalogosGarantias({
          etapas: [],
          ubicaciones: [],
          estados: [],
          tipos_evento: [],
          transiciones: [],
          rutas: [],
          dictamenes: [],
          roles_decisor: [],
          desenlaces: [{ codigo: "merma", etiqueta: "Merma" }],
          etapas_detalle: [],
          ubicaciones_detalle: [],
          estados_detalle: [],
          tipos_evento_detalle: [],
          origenes: [],
          estados_cuenta: [],
          roles_articulo: [],
          auditorias_gps: [],
          tipos_imagen: [],
        }),
    ],
    [
      "contadores_vistas con tipo inválido",
      () =>
        mapPaginaGarantias({
          items: [],
          next_cursor: "",
          has_more: false,
          contadores_vistas: {
            todas: "21",
            por_recibir: 0,
            en_revision: 0,
            proveedor_y_taller: 0,
            por_entregar: 0,
            por_cerrar: 0,
          },
        }),
    ],
    [
      "bitacora con estado inválido",
      () =>
        mapGarantia(
          garantiaDtoBase({
            bitacora: [
              {
                codigo: "x",
                etiqueta: "X",
                fecha: null,
                estado: "inventado",
              },
            ],
          }),
        ),
    ],
    [
      "ruta_pasos con estado inválido",
      () =>
        mapArticuloGarantia(
          articuloDtoBase({
            ruta_pasos: [
              {
                codigo: "registrado",
                etiqueta: "Registrado",
                fecha: null,
                estado: "otro",
              },
            ],
          }),
        ),
    ],
  ])("lanza DomainError garantias_respuesta_invalida cuando %s", (_caso, fn) => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(fn).toThrowError(DomainError);
    try {
      fn();
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError);
      const domainError = error as DomainError;
      expect(domainError.code).toBe("garantias_respuesta_invalida");
      expect(domainError.message).toBe(
        "No se pudo leer la respuesta del servidor.",
      );
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining("respuesta inválida del servidor:"),
      );
    }
  });
});

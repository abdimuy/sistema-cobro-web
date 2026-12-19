import { afterEach, describe, expect, it, vi } from "vitest";
import { DomainError } from "../../../domain/errors";
import {
  mapArticuloGarantia,
  mapCatalogosGarantias,
  mapContadoresGarantias,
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
    acciones_disponibles: [],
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
    acciones_disponibles: [],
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
      acciones_disponibles: [],
    });
  });

  it("mapea acciones_disponibles con y sin etapa_destino y conserva arreglo vacío en cerrados", () => {
    const activo = mapArticuloGarantia(
      articuloDtoBase({
        etapa: "en_revision",
        acciones_disponibles: [
          {
            accion: "avanzar_articulo",
            etiqueta: "Enviar a proveedor",
            etapa_destino: "enviado_proveedor",
          },
          {
            accion: "registrar_diagnostico",
            etiqueta: "Registrar diagnóstico",
            etapa_destino: null,
          },
          {
            accion: "cambio_fisico",
            etiqueta: "Autorizar cambio físico",
          },
          {
            accion: "mover_articulo",
            etiqueta: "Mover de ubicación",
          },
        ],
      }),
    );

    expect(activo.acciones_disponibles).toEqual([
      {
        accion: "avanzar_articulo",
        etiqueta: "Enviar a proveedor",
        etapa_destino: "enviado_proveedor",
      },
      {
        accion: "registrar_diagnostico",
        etiqueta: "Registrar diagnóstico",
      },
      {
        accion: "cambio_fisico",
        etiqueta: "Autorizar cambio físico",
      },
      {
        accion: "mover_articulo",
        etiqueta: "Mover de ubicación",
      },
    ]);
    expect("etapa_destino" in activo.acciones_disponibles[1]).toBe(false);

    const cerrado = mapArticuloGarantia(
      articuloDtoBase({
        etapa: "entregado",
        cerrado_en: "2026-12-03T18:00:00Z",
        acciones_disponibles: [],
      }),
    );
    expect(cerrado.acciones_disponibles).toEqual([]);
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

  it("mapea exactamente los ejemplos JSON del contrato (seguimiento, contadores, ruta_articulo, auditoria_entrega, entrega_fallida y motivos_no_entrega)", () => {
    const seguimientoEjemplo = {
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
        articulo_id: "5b3f7d1e-2c44-4f0e-9f1d-0a2b3c4d5e6f",
        etapa_destino: "dictamen_recibido",
      },
      vista: { codigo: "proveedor_taller", etiqueta: "Proveedor y taller" },
      grupo_app: { codigo: "en_oficina", etiqueta: "En la oficina" },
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
          codigo: "recolectado",
          etiqueta: "Recolectado",
          fecha: "2026-11-27T15:40:00Z",
          estado: "hecho",
        },
        {
          codigo: "en_revision",
          etiqueta: "En revisión",
          fecha: "2026-11-28T17:00:00Z",
          estado: "hecho",
        },
        {
          codigo: "orden_generada",
          etiqueta: "Orden a proveedor generada",
          fecha: "2026-11-28T21:20:00Z",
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
        {
          codigo: "reparado_proveedor",
          etiqueta: "Reparado por proveedor",
          estado: "pendiente",
        },
        {
          codigo: "listo_entrega",
          etiqueta: "Listo para entrega",
          estado: "pendiente",
        },
        {
          codigo: "entregado",
          etiqueta: "Entregado",
          estado: "pendiente",
        },
      ],
    };

    const pagina = mapPaginaGarantias({
      items: [
        garantiaDtoBase({
          id: "8d0c6f0e-3b0a-4a77-9a55-2a8f5c1d7e10",
          folio: "GA-002781",
          origen: "cliente",
          cliente_id: 24037,
          cliente_nombre: "Martha Elena Cisneros",
          ciudad: "Zamora",
          estado: "en_proceso",
          seguimiento: seguimientoEjemplo,
          articulos: [
            articuloDtoBase({
              id: "5b3f7d1e-2c44-4f0e-9f1d-0a2b3c4d5e6f",
              description: "Ropero 3 puertas",
              ruta: "taller",
              etapa: "en_taller",
            }),
          ],
        }),
      ],
      next_cursor: "",
      has_more: false,
    });

    expect(pagina.items[0].cliente_nombre).toBe("Martha Elena Cisneros");
    expect(pagina.items[0].seguimiento).toEqual(seguimientoEjemplo);
    expect("contadores_vistas" in pagina).toBe(false);

    const contadores = mapContadoresGarantias({
      todas: 21,
      vistas: [
        { codigo: "por_recibir", etiqueta: "Por recibir", total: 3 },
        { codigo: "en_revision", etiqueta: "En revisión", total: 5 },
        { codigo: "proveedor_taller", etiqueta: "Proveedor y taller", total: 7 },
        { codigo: "por_entregar", etiqueta: "Por entregar", total: 2 },
        { codigo: "por_cerrar", etiqueta: "Por cerrar", total: 4 },
      ],
    });
    expect(contadores).toEqual({
      todas: 21,
      vistas: [
        { codigo: "por_recibir", etiqueta: "Por recibir", total: 3 },
        { codigo: "en_revision", etiqueta: "En revisión", total: 5 },
        { codigo: "proveedor_taller", etiqueta: "Proveedor y taller", total: 7 },
        { codigo: "por_entregar", etiqueta: "Por entregar", total: 2 },
        { codigo: "por_cerrar", etiqueta: "Por cerrar", total: 4 },
      ],
    });

    const detalleEjemplo = mapDetalleGarantia({
      garantia: garantiaDtoBase({
        id: "8d0c6f0e-3b0a-4a77-9a55-2a8f5c1d7e10",
        folio: "GA-002777",
        estado: "en_proceso",
        articulos: [
          articuloDtoBase({
            id: "5b3f7d1e-2c44-4f0e-9f1d-0a2b3c4d5e6f",
            description: "Ropero 3 puertas",
            ruta: "taller",
            etapa: "en_taller",
            ruta_articulo: {
              tipo: "taller",
              tipo_etiqueta: "Taller",
              pasos: [
                {
                  codigo: "registrado",
                  etiqueta: "Registrado",
                  fecha: "2026-11-28T15:15:00Z",
                  estado: "hecho",
                },
                {
                  codigo: "pendiente_recoleccion",
                  etiqueta: "Pendiente de recolección",
                  fecha: "2026-11-28T16:00:00Z",
                  estado: "hecho",
                },
                {
                  codigo: "recolectado",
                  etiqueta: "Recolectado",
                  fecha: "2026-11-30T19:15:00Z",
                  estado: "hecho",
                },
                {
                  codigo: "en_revision",
                  etiqueta: "En revisión",
                  fecha: "2026-12-01T16:40:00Z",
                  estado: "hecho",
                },
                {
                  codigo: "en_taller",
                  etiqueta: "En taller",
                  fecha: "2026-12-02T15:00:00Z",
                  estado: "actual",
                },
                {
                  codigo: "reparado_taller",
                  etiqueta: "Reparado en taller",
                  estado: "pendiente",
                },
                {
                  codigo: "listo_entrega",
                  etiqueta: "Listo para entrega",
                  estado: "pendiente",
                },
                {
                  codigo: "entregado",
                  etiqueta: "Entregado",
                  estado: "pendiente",
                },
              ],
            },
            siguiente_paso: {
              accion: "avanzar_articulo",
              etiqueta: "Marcar reparado",
              articulo_id: "5b3f7d1e-2c44-4f0e-9f1d-0a2b3c4d5e6f",
              etapa_destino: "reparado_taller",
            },
          }),
        ],
        seguimiento: seguimientoEjemplo,
      }),
      eventos: [
        eventoDtoBase({
          tipo: "entrega_fallida",
          description: "la vecina dice que regresan el lunes",
          motivo: "no_habia_nadie",
          usuario: "Rubén Ortiz Medina",
          device_created_at: "2026-12-09T17:40:00Z",
        }),
      ],
      auditoria_entrega: null,
    });

    expect("auditoria_entrega" in detalleEjemplo).toBe(false);
    expect(detalleEjemplo.eventos[0]).toMatchObject({
      tipo: "entrega_fallida",
      motivo: "no_habia_nadie",
    });
    expect(detalleEjemplo.garantia.articulos[0].ruta_articulo).toMatchObject({
      tipo: "taller",
      tipo_etiqueta: "Taller",
    });
    expect(
      detalleEjemplo.garantia.articulos[0].ruta_articulo?.pasos,
    ).toHaveLength(8);
    expect(detalleEjemplo.garantia.articulos[0].siguiente_paso).toEqual({
      accion: "avanzar_articulo",
      etiqueta: "Marcar reparado",
      articulo_id: "5b3f7d1e-2c44-4f0e-9f1d-0a2b3c4d5e6f",
      etapa_destino: "reparado_taller",
    });

    const detalleConAuditoria = mapDetalleGarantia({
      garantia: garantiaDtoBase(),
      eventos: [],
      auditoria_entrega: {
        resultado: "con_desvio",
        resultado_etiqueta: "Con desvío",
        distancia_m: 620,
        entregado_en: "2026-12-08T00:10:00Z",
        requiere_justificacion: true,
      },
    });
    expect(detalleConAuditoria.auditoria_entrega).toEqual({
      resultado: "con_desvio",
      resultado_etiqueta: "Con desvío",
      distancia_m: 620,
      entregado_en: "2026-12-08T00:10:00Z",
      requiere_justificacion: true,
    });

    const folioPiso = mapGarantia(
      garantiaDtoBase({
        id: "gar-piso",
        folio: "GA-002800",
        origen: "piso",
        cliente_id: null,
        cliente_nombre: null,
        ciudad: "Zamora",
      }),
    );
    expect(folioPiso.origen).toBe("piso");
    expect("cliente_id" in folioPiso).toBe(false);
    expect("cliente_nombre" in folioPiso).toBe(false);
    expect(folioPiso.ciudad).toBe("Zamora");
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
      auditorias_gps: [{ codigo: "sin_ubicacion", etiqueta: "Sin ubicación" }],
      tipos_imagen: [{ codigo: "firma", etiqueta: "Firma de conformidad" }],
      motivos_no_entrega: [
        { codigo: "no_habia_nadie", etiqueta: "No había nadie" },
      ],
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
      { codigo: "sin_ubicacion", etiqueta: "Sin ubicación" },
    ]);
    expect(catalogos.motivos_no_entrega).toEqual([
      { codigo: "no_habia_nadie", etiqueta: "No había nadie" },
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
      "artículo sin acciones_disponibles como arreglo",
      () => mapArticuloGarantia(articuloDtoBase({ acciones_disponibles: undefined })),
    ],
    [
      "acción disponible sin etiqueta de texto",
      () =>
        mapArticuloGarantia(
          articuloDtoBase({
            acciones_disponibles: [{ accion: "cambio_fisico", etiqueta: 123 }],
          }),
        ),
    ],
    [
      "acción disponible con etapa_destino numérica",
      () =>
        mapArticuloGarantia(
          articuloDtoBase({
            acciones_disponibles: [
              {
                accion: "avanzar_articulo",
                etiqueta: "Avanzar",
                etapa_destino: 99,
              },
            ],
          }),
        ),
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
          motivos_no_entrega: [],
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
          motivos_no_entrega: [],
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
          motivos_no_entrega: [],
        }),
    ],
    [
      "contadores con tipo inválido",
      () =>
        mapContadoresGarantias({
          todas: "21",
          vistas: [],
        }),
    ],
    [
      "seguimiento.hitos con estado inválido",
      () =>
        mapGarantia(
          garantiaDtoBase({
            seguimiento: {
              fase: 1,
              fase_etiqueta: "Abierto",
              en_fase_desde: "2026-12-01T00:00:00Z",
              dias_en_fase: 0,
              detenido: false,
              ultimo_movimiento: "2026-12-01T00:00:00Z",
              dias_sin_movimiento: 0,
              grupo_app: { codigo: "en_oficina", etiqueta: "En la oficina" },
              hitos: [
                {
                  codigo: "x",
                  etiqueta: "X",
                  estado: "completado",
                },
              ],
            },
          }),
        ),
    ],
    [
      "ruta_articulo.pasos con estado inválido",
      () =>
        mapArticuloGarantia(
          articuloDtoBase({
            ruta_articulo: {
              tipo: "taller",
              tipo_etiqueta: "Taller",
              pasos: [
                {
                  codigo: "registrado",
                  etiqueta: "Registrado",
                  estado: "por_definir",
                },
              ],
            },
          }),
        ),
    ],
    [
      "garantia.acciones_disponibles ausente o no es arreglo",
      () =>
        mapGarantia(
          garantiaDtoBase({
            acciones_disponibles: undefined,
          }),
        ),
    ],
    [
      "auditoria_entrega sin booleano requiere_justificacion",
      () =>
        mapDetalleGarantia({
          garantia: garantiaDtoBase(),
          eventos: [],
          auditoria_entrega: {
            resultado: "con_desvio",
            resultado_etiqueta: "Con desvío",
            requiere_justificacion: "si",
          },
        }),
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

  it("mapea acciones_disponibles a nivel folio con el contrato fe576785", () => {
    const garantia = mapGarantia(
      garantiaDtoBase({
        estado: "en_proceso",
        acciones_disponibles: [
          { accion: "agregar_articulo", etiqueta: "Agregar artículo" },
          {
            accion: "marcar_listo_entrega",
            etiqueta: "Marcar listo para entrega",
          },
          { accion: "cancelar", etiqueta: "Cancelar garantía" },
        ],
      }),
    );

    expect(garantia.acciones_disponibles).toEqual([
      { accion: "agregar_articulo", etiqueta: "Agregar artículo" },
      {
        accion: "marcar_listo_entrega",
        etiqueta: "Marcar listo para entrega",
      },
      { accion: "cancelar", etiqueta: "Cancelar garantía" },
    ]);
  });
});

import type {
  CatalogosGarantias,
  OpcionCatalogo,
  OpcionDesenlace,
  TransicionGarantia,
} from "../../domain/catalogos";
import { DomainError } from "../../domain/errors";
import type {
  ArticuloGarantia,
  ContadoresVistasGarantias,
  DetalleGarantia,
  EstadoHitoBitacora,
  EstadoPasoRutaArticulo,
  EventoGarantia,
  Garantia,
  HitoBitacoraGarantia,
  ImagenGarantia,
  PaginaGarantias,
  PasoRutaArticulo,
} from "../../domain/garantia";

type Obj = Record<string, unknown>;

function invalida(campo: string): DomainError {
  console.error(`[garantiasOficina] respuesta inválida del servidor: ${campo}`);
  return new DomainError(
    "garantias_respuesta_invalida",
    "No se pudo leer la respuesta del servidor.",
  );
}

function obj(v: unknown, campo: string): Obj {
  if (v === null || typeof v !== "object" || Array.isArray(v)) {
    throw invalida(campo);
  }
  return v as Obj;
}

function lista(v: unknown, campo: string): unknown[] {
  if (!Array.isArray(v)) throw invalida(campo);
  return v;
}

function texto(v: unknown, campo: string): string {
  if (typeof v !== "string") throw invalida(campo);
  return v;
}

function textoOpcional(v: unknown, campo: string): string | undefined {
  if (v === undefined || v === null) return undefined;
  return texto(v, campo);
}

function numero(v: unknown, campo: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw invalida(campo);
  return v;
}

function numeroOpcional(v: unknown, campo: string): number | undefined {
  if (v === undefined || v === null) return undefined;
  return numero(v, campo);
}

function booleano(v: unknown, campo: string): boolean {
  if (typeof v !== "boolean") throw invalida(campo);
  return v;
}

function booleanoOpcional(v: unknown, campo: string): boolean | undefined {
  if (v === undefined || v === null) return undefined;
  return booleano(v, campo);
}

function listaDeTextos(v: unknown, campo: string): string[] {
  return lista(v, campo).map((item, i) => texto(item, `${campo}[${i}]`));
}

const ESTADOS_HITO_BITACORA = new Set<EstadoHitoBitacora>([
  "completado",
  "actual",
  "pendiente",
  "cancelado",
]);

const ESTADOS_PASO_RUTA = new Set<EstadoPasoRutaArticulo>([
  "completado",
  "actual",
  "por_definir",
  "pendiente",
]);

function enumEnConjunto<T extends string>(
  v: unknown,
  validos: ReadonlySet<T>,
  campo: string,
): T {
  const valor = texto(v, campo);
  if (!validos.has(valor as T)) {
    throw invalida(campo);
  }
  return valor as T;
}

function mapHitoBitacora(
  raw: unknown,
  prefijo: string,
): HitoBitacoraGarantia {
  const o = obj(raw, prefijo);
  const fecha = o.fecha === null ? null : texto(o.fecha, `${prefijo}.fecha`);
  const dias_en_paso = numeroOpcional(
    o.dias_en_paso,
    `${prefijo}.dias_en_paso`,
  );
  const detenido = booleanoOpcional(o.detenido, `${prefijo}.detenido`);

  return {
    codigo: texto(o.codigo, `${prefijo}.codigo`),
    etiqueta: texto(o.etiqueta, `${prefijo}.etiqueta`),
    fecha,
    estado: enumEnConjunto(o.estado, ESTADOS_HITO_BITACORA, `${prefijo}.estado`),
    ...(dias_en_paso !== undefined ? { dias_en_paso } : {}),
    ...(detenido !== undefined ? { detenido } : {}),
  };
}

function mapBitacoraOpcional(
  raw: unknown,
  campo: string,
): readonly HitoBitacoraGarantia[] | undefined {
  if (raw === undefined || raw === null) return undefined;
  return lista(raw, campo).map((item, i) =>
    mapHitoBitacora(item, `${campo}[${i}]`),
  );
}

function mapPasoRutaArticulo(raw: unknown, prefijo: string): PasoRutaArticulo {
  const o = obj(raw, prefijo);
  const fecha = o.fecha === null ? null : texto(o.fecha, `${prefijo}.fecha`);

  return {
    codigo: texto(o.codigo, `${prefijo}.codigo`),
    etiqueta: texto(o.etiqueta, `${prefijo}.etiqueta`),
    fecha,
    estado: enumEnConjunto(o.estado, ESTADOS_PASO_RUTA, `${prefijo}.estado`),
  };
}

function mapRutaPasosOpcional(
  raw: unknown,
  campo: string,
): readonly PasoRutaArticulo[] | undefined {
  if (raw === undefined || raw === null) return undefined;
  return lista(raw, campo).map((item, i) =>
    mapPasoRutaArticulo(item, `${campo}[${i}]`),
  );
}

function mapContadoresVistasOpcional(
  raw: unknown,
  prefijo: string,
): ContadoresVistasGarantias | undefined {
  if (raw === undefined || raw === null) return undefined;
  const o = obj(raw, prefijo);
  return {
    todas: numero(o.todas, `${prefijo}.todas`),
    por_recibir: numero(o.por_recibir, `${prefijo}.por_recibir`),
    en_revision: numero(o.en_revision, `${prefijo}.en_revision`),
    proveedor_y_taller: numero(
      o.proveedor_y_taller,
      `${prefijo}.proveedor_y_taller`,
    ),
    por_entregar: numero(o.por_entregar, `${prefijo}.por_entregar`),
    por_cerrar: numero(o.por_cerrar, `${prefijo}.por_cerrar`),
  };
}

/**
 * Convierte una imagen cruda del contrato HTTP en `ImagenGarantia`.
 * Lanza `DomainError("garantias_respuesta_invalida")` si falta algún campo o su tipo es inválido.
 */
export function mapImagenGarantia(
  raw: unknown,
  prefijo = "imagen",
): ImagenGarantia {
  const o = obj(raw, prefijo);
  return {
    id: texto(o.id, `${prefijo}.id`),
    tipo: texto(o.tipo, `${prefijo}.tipo`),
    descripcion: texto(o.descripcion, `${prefijo}.descripcion`),
    subida_por: texto(o.subida_por, `${prefijo}.subida_por`),
    created_at: texto(o.created_at, `${prefijo}.created_at`),
    url: texto(o.url, `${prefijo}.url`),
  };
}

/**
 * Convierte un artículo crudo del contrato HTTP en `ArticuloGarantia`.
 * Omite en el objeto resultante los campos opcionales nulos o ausentes.
 */
export function mapArticuloGarantia(
  raw: unknown,
  prefijo = "articulo",
): ArticuloGarantia {
  const o = obj(raw, prefijo);
  const reemplaza_a = textoOpcional(o.reemplaza_a, `${prefijo}.reemplaza_a`);
  const articulo_id = numeroOpcional(o.articulo_id, `${prefijo}.articulo_id`);
  const ruta = textoOpcional(o.ruta, `${prefijo}.ruta`);
  const dictamen = textoOpcional(o.dictamen, `${prefijo}.dictamen`);
  const desenlace = textoOpcional(o.desenlace, `${prefijo}.desenlace`);
  const cerrado_en = textoOpcional(o.cerrado_en, `${prefijo}.cerrado_en`);
  const ruta_pasos = mapRutaPasosOpcional(
    o.ruta_pasos,
    `${prefijo}.ruta_pasos`,
  );

  return {
    id: texto(o.id, `${prefijo}.id`),
    garantia_id: texto(o.garantia_id, `${prefijo}.garantia_id`),
    rol: texto(o.rol, `${prefijo}.rol`),
    ...(reemplaza_a !== undefined ? { reemplaza_a } : {}),
    ...(articulo_id !== undefined ? { articulo_id } : {}),
    clave: texto(o.clave, `${prefijo}.clave`),
    description: texto(o.description, `${prefijo}.description`),
    ...(ruta !== undefined ? { ruta } : {}),
    etapa: texto(o.etapa, `${prefijo}.etapa`),
    ubicacion: texto(o.ubicacion, `${prefijo}.ubicacion`),
    ...(dictamen !== undefined ? { dictamen } : {}),
    ...(desenlace !== undefined ? { desenlace } : {}),
    ...(cerrado_en !== undefined ? { cerrado_en } : {}),
    created_at: texto(o.created_at, `${prefijo}.created_at`),
    updated_at: texto(o.updated_at, `${prefijo}.updated_at`),
    ...(ruta_pasos !== undefined ? { ruta_pasos } : {}),
  };
}

/**
 * Convierte un folio crudo del contrato HTTP en `Garantia`.
 * Omite en el objeto resultante los campos opcionales nulos o ausentes.
 */
export function mapGarantia(
  raw: unknown,
  prefijo = "garantia",
): Garantia {
  const o = obj(raw, prefijo);
  const cliente_id = numeroOpcional(o.cliente_id, `${prefijo}.cliente_id`);
  const cliente_nombre = textoOpcional(
    o.cliente_nombre,
    `${prefijo}.cliente_nombre`,
  );
  const cliente_telefono = textoOpcional(
    o.cliente_telefono,
    `${prefijo}.cliente_telefono`,
  );
  const venta_id = numeroOpcional(o.venta_id, `${prefijo}.venta_id`);
  const estado_cuenta = textoOpcional(
    o.estado_cuenta,
    `${prefijo}.estado_cuenta`,
  );
  const vigencia_hasta = textoOpcional(
    o.vigencia_hasta,
    `${prefijo}.vigencia_hasta`,
  );
  const calle = textoOpcional(o.calle, `${prefijo}.calle`);
  const numero_exterior = textoOpcional(
    o.numero_exterior,
    `${prefijo}.numero_exterior`,
  );
  const colonia = textoOpcional(o.colonia, `${prefijo}.colonia`);
  const localidad = textoOpcional(o.localidad, `${prefijo}.localidad`);
  const ciudad = textoOpcional(o.ciudad, `${prefijo}.ciudad`);
  const codigo_postal = textoOpcional(
    o.codigo_postal,
    `${prefijo}.codigo_postal`,
  );
  const gps_lat = numeroOpcional(o.gps_lat, `${prefijo}.gps_lat`);
  const gps_lon = numeroOpcional(o.gps_lon, `${prefijo}.gps_lon`);
  const cerrado_en = textoOpcional(o.cerrado_en, `${prefijo}.cerrado_en`);
  const fase_desde = textoOpcional(o.fase_desde, `${prefijo}.fase_desde`);
  const fase_alcanzada = numeroOpcional(
    o.fase_alcanzada,
    `${prefijo}.fase_alcanzada`,
  );
  const dias_en_fase = numeroOpcional(
    o.dias_en_fase,
    `${prefijo}.dias_en_fase`,
  );
  const detenido = booleanoOpcional(o.detenido, `${prefijo}.detenido`);
  const siguiente_paso = textoOpcional(
    o.siguiente_paso,
    `${prefijo}.siguiente_paso`,
  );
  const bitacora = mapBitacoraOpcional(o.bitacora, `${prefijo}.bitacora`);
  const articulos = lista(o.articulos, `${prefijo}.articulos`).map((item, i) =>
    mapArticuloGarantia(item, `${prefijo}.articulos[${i}]`),
  );

  return {
    id: texto(o.id, `${prefijo}.id`),
    folio: texto(o.folio, `${prefijo}.folio`),
    origen: texto(o.origen, `${prefijo}.origen`),
    ...(cliente_id !== undefined ? { cliente_id } : {}),
    ...(cliente_nombre !== undefined ? { cliente_nombre } : {}),
    ...(cliente_telefono !== undefined ? { cliente_telefono } : {}),
    ...(venta_id !== undefined ? { venta_id } : {}),
    ...(estado_cuenta !== undefined ? { estado_cuenta } : {}),
    estado: texto(o.estado, `${prefijo}.estado`),
    description: texto(o.description, `${prefijo}.description`),
    ...(vigencia_hasta !== undefined ? { vigencia_hasta } : {}),
    ...(calle !== undefined ? { calle } : {}),
    ...(numero_exterior !== undefined ? { numero_exterior } : {}),
    ...(colonia !== undefined ? { colonia } : {}),
    ...(localidad !== undefined ? { localidad } : {}),
    ...(ciudad !== undefined ? { ciudad } : {}),
    ...(codigo_postal !== undefined ? { codigo_postal } : {}),
    ...(gps_lat !== undefined ? { gps_lat } : {}),
    ...(gps_lon !== undefined ? { gps_lon } : {}),
    abierto_por: texto(o.abierto_por, `${prefijo}.abierto_por`),
    ...(cerrado_en !== undefined ? { cerrado_en } : {}),
    created_at: texto(o.created_at, `${prefijo}.created_at`),
    updated_at: texto(o.updated_at, `${prefijo}.updated_at`),
    ...(fase_desde !== undefined ? { fase_desde } : {}),
    ...(fase_alcanzada !== undefined ? { fase_alcanzada } : {}),
    ...(dias_en_fase !== undefined ? { dias_en_fase } : {}),
    ...(detenido !== undefined ? { detenido } : {}),
    ...(siguiente_paso !== undefined ? { siguiente_paso } : {}),
    ...(bitacora !== undefined ? { bitacora } : {}),
    articulos,
  };
}

/**
 * Convierte un evento crudo de línea de tiempo en `EventoGarantia`.
 * Omite en el objeto resultante los campos opcionales nulos o ausentes.
 */
export function mapEventoGarantia(
  raw: unknown,
  prefijo = "evento",
): EventoGarantia {
  const o = obj(raw, prefijo);
  const articulo_ref = textoOpcional(o.articulo_ref, `${prefijo}.articulo_ref`);
  const etapa_desde = textoOpcional(o.etapa_desde, `${prefijo}.etapa_desde`);
  const etapa_hasta = textoOpcional(o.etapa_hasta, `${prefijo}.etapa_hasta`);
  const rol_decisor = textoOpcional(o.rol_decisor, `${prefijo}.rol_decisor`);
  const gps_lat = numeroOpcional(o.gps_lat, `${prefijo}.gps_lat`);
  const gps_lon = numeroOpcional(o.gps_lon, `${prefijo}.gps_lon`);
  const distancia_entrega_m = numeroOpcional(
    o.distancia_entrega_m,
    `${prefijo}.distancia_entrega_m`,
  );
  const auditoria_gps = textoOpcional(
    o.auditoria_gps,
    `${prefijo}.auditoria_gps`,
  );
  const imagenes = lista(o.imagenes, `${prefijo}.imagenes`).map((item, i) =>
    mapImagenGarantia(item, `${prefijo}.imagenes[${i}]`),
  );

  return {
    id: texto(o.id, `${prefijo}.id`),
    garantia_id: texto(o.garantia_id, `${prefijo}.garantia_id`),
    ...(articulo_ref !== undefined ? { articulo_ref } : {}),
    tipo: texto(o.tipo, `${prefijo}.tipo`),
    description: texto(o.description, `${prefijo}.description`),
    ...(etapa_desde !== undefined ? { etapa_desde } : {}),
    ...(etapa_hasta !== undefined ? { etapa_hasta } : {}),
    usuario: texto(o.usuario, `${prefijo}.usuario`),
    ...(rol_decisor !== undefined ? { rol_decisor } : {}),
    ...(gps_lat !== undefined ? { gps_lat } : {}),
    ...(gps_lon !== undefined ? { gps_lon } : {}),
    created_at: texto(o.created_at, `${prefijo}.created_at`),
    device_created_at: texto(
      o.device_created_at,
      `${prefijo}.device_created_at`,
    ),
    clave_idempotencia: texto(
      o.clave_idempotencia,
      `${prefijo}.clave_idempotencia`,
    ),
    ...(distancia_entrega_m !== undefined ? { distancia_entrega_m } : {}),
    ...(auditoria_gps !== undefined ? { auditoria_gps } : {}),
    imagenes,
  };
}

/** Convierte la respuesta paginada de `GET /v2/garantias` en `PaginaGarantias`. */
export function mapPaginaGarantias(raw: unknown): PaginaGarantias {
  const o = obj(raw, "pagina");
  const contadores_vistas = mapContadoresVistasOpcional(
    o.contadores_vistas,
    "pagina.contadores_vistas",
  );
  return {
    items: lista(o.items, "pagina.items").map((item, i) =>
      mapGarantia(item, `pagina.items[${i}]`),
    ),
    next_cursor: texto(o.next_cursor, "pagina.next_cursor"),
    has_more: booleano(o.has_more, "pagina.has_more"),
    ...(contadores_vistas !== undefined ? { contadores_vistas } : {}),
  };
}

/** Convierte la respuesta de `GET /v2/garantias/{id}` en `DetalleGarantia`. */
export function mapDetalleGarantia(raw: unknown): DetalleGarantia {
  const o = obj(raw, "detalle");
  return {
    garantia: mapGarantia(o.garantia, "detalle.garantia"),
    eventos: lista(o.eventos, "detalle.eventos").map((item, i) =>
      mapEventoGarantia(item, `detalle.eventos[${i}]`),
    ),
  };
}

function mapTransicion(raw: unknown, prefijo: string): TransicionGarantia {
  const o = obj(raw, prefijo);
  return {
    origen: texto(o.origen, `${prefijo}.origen`),
    etapa: texto(o.etapa, `${prefijo}.etapa`),
    siguientes: listaDeTextos(o.siguientes, `${prefijo}.siguientes`),
  };
}

function mapOpcionCatalogo(raw: unknown, prefijo: string): OpcionCatalogo {
  const o = obj(raw, prefijo);
  return {
    codigo: texto(o.codigo, `${prefijo}.codigo`),
    etiqueta: texto(o.etiqueta, `${prefijo}.etiqueta`),
  };
}

function mapListaOpciones(
  raw: unknown,
  prefijo: string,
): readonly OpcionCatalogo[] {
  return lista(raw, prefijo).map((item, i) =>
    mapOpcionCatalogo(item, `${prefijo}[${i}]`),
  );
}

function mapOpcionDesenlace(raw: unknown, prefijo: string): OpcionDesenlace {
  const o = obj(raw, prefijo);
  return {
    codigo: texto(o.codigo, `${prefijo}.codigo`),
    etiqueta: texto(o.etiqueta, `${prefijo}.etiqueta`),
    registrable: booleano(o.registrable, `${prefijo}.registrable`),
  };
}

function mapListaDesenlaces(
  raw: unknown,
  prefijo: string,
): readonly OpcionDesenlace[] {
  return lista(raw, prefijo).map((item, i) =>
    mapOpcionDesenlace(item, `${prefijo}[${i}]`),
  );
}

/**
 * Convierte la respuesta de `GET /v2/garantias/catalogos` en `CatalogosGarantias`
 * sin fijar listas cerradas de códigos para respetar los valores dinámicos del API.
 */
export function mapCatalogosGarantias(raw: unknown): CatalogosGarantias {
  const o = obj(raw, "catalogos");
  return {
    etapas: listaDeTextos(o.etapas, "catalogos.etapas"),
    ubicaciones: listaDeTextos(o.ubicaciones, "catalogos.ubicaciones"),
    estados: listaDeTextos(o.estados, "catalogos.estados"),
    tipos_evento: listaDeTextos(o.tipos_evento, "catalogos.tipos_evento"),
    transiciones: lista(o.transiciones, "catalogos.transiciones").map(
      (item, i) => mapTransicion(item, `catalogos.transiciones[${i}]`),
    ),
    rutas: mapListaOpciones(o.rutas, "catalogos.rutas"),
    dictamenes: mapListaOpciones(o.dictamenes, "catalogos.dictamenes"),
    roles_decisor: mapListaOpciones(o.roles_decisor, "catalogos.roles_decisor"),
    desenlaces: mapListaDesenlaces(o.desenlaces, "catalogos.desenlaces"),
    etapas_detalle: mapListaOpciones(
      o.etapas_detalle,
      "catalogos.etapas_detalle",
    ),
    ubicaciones_detalle: mapListaOpciones(
      o.ubicaciones_detalle,
      "catalogos.ubicaciones_detalle",
    ),
    estados_detalle: mapListaOpciones(
      o.estados_detalle,
      "catalogos.estados_detalle",
    ),
    tipos_evento_detalle: mapListaOpciones(
      o.tipos_evento_detalle,
      "catalogos.tipos_evento_detalle",
    ),
    origenes: mapListaOpciones(o.origenes, "catalogos.origenes"),
    estados_cuenta: mapListaOpciones(
      o.estados_cuenta,
      "catalogos.estados_cuenta",
    ),
    roles_articulo: mapListaOpciones(
      o.roles_articulo,
      "catalogos.roles_articulo",
    ),
    auditorias_gps: mapListaOpciones(
      o.auditorias_gps,
      "catalogos.auditorias_gps",
    ),
    tipos_imagen: mapListaOpciones(o.tipos_imagen, "catalogos.tipos_imagen"),
  };
}

/**
 * Convierte la respuesta de `GET /v2/me` en la lista de permisos efectivos.
 * Lanza `DomainError("garantias_respuesta_invalida", "La respuesta de permisos no es válida")`
 * si la estructura o alguno de sus códigos no es una cadena válida.
 */
export function mapPermisosUsuario(raw: unknown): readonly string[] {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new DomainError(
      "garantias_respuesta_invalida",
      "La respuesta de permisos no es válida",
    );
  }
  const permisos = (raw as Obj).permisos;
  if (
    !Array.isArray(permisos) ||
    !permisos.every((p) => typeof p === "string")
  ) {
    throw new DomainError(
      "garantias_respuesta_invalida",
      "La respuesta de permisos no es válida",
    );
  }
  return permisos;
}

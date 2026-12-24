import type {
  CatalogosGarantias,
  OpcionCatalogo,
  OpcionDesenlace,
  TransicionGarantia,
} from "../../domain/catalogos";
import type { GarantiaAbierta } from "../../domain/comandos";
import { DomainError } from "../../domain/errors";
import type {
  AccionDisponibleGarantia,
  ArticuloGarantia,
  AuditoriaEntregaGarantia,
  CodigoEtiquetaGarantia,
  ContadoresGarantias,
  ContadorVistaGarantia,
  DetalleGarantia,
  EstadoPasoGarantia,
  EventoGarantia,
  Garantia,
  ImagenGarantia,
  PaginaGarantias,
  PasoAppGarantia,
  PasoGarantia,
  RutaArticuloGarantia,
  SeguimientoGarantia,
  SiguientePasoGarantia,
  VentasDeClienteGarantia,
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

function listaDeTextos(v: unknown, campo: string): string[] {
  return lista(v, campo).map((item, i) => texto(item, `${campo}[${i}]`));
}

const ESTADOS_PASO = new Set<EstadoPasoGarantia>([
  "hecho",
  "actual",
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

function mapCodigoEtiqueta(
  raw: unknown,
  prefijo: string,
): CodigoEtiquetaGarantia {
  const o = obj(raw, prefijo);
  return {
    codigo: texto(o.codigo, `${prefijo}.codigo`),
    etiqueta: texto(o.etiqueta, `${prefijo}.etiqueta`),
  };
}

function mapCodigoEtiquetaOpcional(
  raw: unknown,
  prefijo: string,
): CodigoEtiquetaGarantia | undefined {
  if (raw === undefined || raw === null) return undefined;
  return mapCodigoEtiqueta(raw, prefijo);
}

function mapPasoAppOpcional(
  raw: unknown,
  prefijo: string,
): PasoAppGarantia | undefined {
  if (raw === undefined || raw === null) return undefined;
  const o = obj(raw, prefijo);
  return {
    numero: numero(o.numero, `${prefijo}.numero`),
    etiqueta: texto(o.etiqueta, `${prefijo}.etiqueta`),
  };
}

function mapSiguientePasoOpcional(
  raw: unknown,
  prefijo: string,
): SiguientePasoGarantia | undefined {
  if (raw === undefined || raw === null) return undefined;
  const o = obj(raw, prefijo);
  const articulo_id = textoOpcional(o.articulo_id, `${prefijo}.articulo_id`);
  const etapa_destino = textoOpcional(
    o.etapa_destino,
    `${prefijo}.etapa_destino`,
  );

  return {
    accion: texto(o.accion, `${prefijo}.accion`),
    etiqueta: texto(o.etiqueta, `${prefijo}.etiqueta`),
    ...(articulo_id !== undefined ? { articulo_id } : {}),
    ...(etapa_destino !== undefined ? { etapa_destino } : {}),
  };
}

function mapAccionDisponible(
  raw: unknown,
  prefijo: string,
): AccionDisponibleGarantia {
  const o = obj(raw, prefijo);
  const etapa_destino = textoOpcional(
    o.etapa_destino,
    `${prefijo}.etapa_destino`,
  );

  return {
    accion: texto(o.accion, `${prefijo}.accion`),
    etiqueta: texto(o.etiqueta, `${prefijo}.etiqueta`),
    ...(etapa_destino !== undefined ? { etapa_destino } : {}),
  };
}

function mapPasoGarantia(raw: unknown, prefijo: string): PasoGarantia {
  const o = obj(raw, prefijo);
  const fecha = textoOpcional(o.fecha, `${prefijo}.fecha`);

  return {
    codigo: texto(o.codigo, `${prefijo}.codigo`),
    etiqueta: texto(o.etiqueta, `${prefijo}.etiqueta`),
    ...(fecha !== undefined ? { fecha } : {}),
    estado: enumEnConjunto(o.estado, ESTADOS_PASO, `${prefijo}.estado`),
  };
}

function mapRutaArticuloOpcional(
  raw: unknown,
  prefijo: string,
): RutaArticuloGarantia | undefined {
  if (raw === undefined || raw === null) return undefined;
  const o = obj(raw, prefijo);
  return {
    tipo: texto(o.tipo, `${prefijo}.tipo`),
    tipo_etiqueta: texto(o.tipo_etiqueta, `${prefijo}.tipo_etiqueta`),
    pasos: lista(o.pasos, `${prefijo}.pasos`).map((item, i) =>
      mapPasoGarantia(item, `${prefijo}.pasos[${i}]`),
    ),
  };
}

function mapSeguimientoOpcional(
  raw: unknown,
  prefijo: string,
): SeguimientoGarantia | undefined {
  if (raw === undefined || raw === null) return undefined;
  const o = obj(raw, prefijo);
  const fase = numeroOpcional(o.fase, `${prefijo}.fase`);
  const umbral_dias = numeroOpcional(o.umbral_dias, `${prefijo}.umbral_dias`);
  const siguiente_paso = mapSiguientePasoOpcional(
    o.siguiente_paso,
    `${prefijo}.siguiente_paso`,
  );
  const vista = mapCodigoEtiquetaOpcional(o.vista, `${prefijo}.vista`);
  const paso_app = mapPasoAppOpcional(o.paso_app, `${prefijo}.paso_app`);
  const articulo_principal = textoOpcional(
    o.articulo_principal,
    `${prefijo}.articulo_principal`,
  );

  return {
    ...(fase !== undefined ? { fase } : {}),
    fase_etiqueta: texto(o.fase_etiqueta, `${prefijo}.fase_etiqueta`),
    en_fase_desde: texto(o.en_fase_desde, `${prefijo}.en_fase_desde`),
    dias_en_fase: numero(o.dias_en_fase, `${prefijo}.dias_en_fase`),
    detenido: booleano(o.detenido, `${prefijo}.detenido`),
    ...(umbral_dias !== undefined ? { umbral_dias } : {}),
    ultimo_movimiento: texto(
      o.ultimo_movimiento,
      `${prefijo}.ultimo_movimiento`,
    ),
    dias_sin_movimiento: numero(
      o.dias_sin_movimiento,
      `${prefijo}.dias_sin_movimiento`,
    ),
    ...(siguiente_paso !== undefined ? { siguiente_paso } : {}),
    ...(vista !== undefined ? { vista } : {}),
    grupo_app: mapCodigoEtiqueta(o.grupo_app, `${prefijo}.grupo_app`),
    ...(paso_app !== undefined ? { paso_app } : {}),
    ...(articulo_principal !== undefined ? { articulo_principal } : {}),
    hitos: lista(o.hitos, `${prefijo}.hitos`).map((item, i) =>
      mapPasoGarantia(item, `${prefijo}.hitos[${i}]`),
    ),
  };
}

function mapAuditoriaEntregaOpcional(
  raw: unknown,
  prefijo: string,
): AuditoriaEntregaGarantia | undefined {
  if (raw === undefined || raw === null) return undefined;
  const o = obj(raw, prefijo);
  const distancia_m = numeroOpcional(o.distancia_m, `${prefijo}.distancia_m`);
  const entregado_en = textoOpcional(
    o.entregado_en,
    `${prefijo}.entregado_en`,
  );

  return {
    resultado: texto(o.resultado, `${prefijo}.resultado`),
    resultado_etiqueta: texto(
      o.resultado_etiqueta,
      `${prefijo}.resultado_etiqueta`,
    ),
    ...(distancia_m !== undefined ? { distancia_m } : {}),
    ...(entregado_en !== undefined ? { entregado_en } : {}),
    requiere_justificacion: booleano(
      o.requiere_justificacion,
      `${prefijo}.requiere_justificacion`,
    ),
  };
}

function mapContadorVista(
  raw: unknown,
  prefijo: string,
): ContadorVistaGarantia {
  const o = obj(raw, prefijo);
  return {
    codigo: texto(o.codigo, `${prefijo}.codigo`),
    etiqueta: texto(o.etiqueta, `${prefijo}.etiqueta`),
    total: numero(o.total, `${prefijo}.total`),
  };
}

/**
 * Convierte la respuesta de `GET /v2/garantias/contadores` en `ContadoresGarantias`.
 */
export function mapContadoresGarantias(raw: unknown): ContadoresGarantias {
  const o = obj(raw, "contadores");
  return {
    todas: numero(o.todas, "contadores.todas"),
    vistas: lista(o.vistas, "contadores.vistas").map((item, i) =>
      mapContadorVista(item, `contadores.vistas[${i}]`),
    ),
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
  const ruta_articulo = mapRutaArticuloOpcional(
    o.ruta_articulo,
    `${prefijo}.ruta_articulo`,
  );
  const siguiente_paso = mapSiguientePasoOpcional(
    o.siguiente_paso,
    `${prefijo}.siguiente_paso`,
  );
  const acciones_disponibles = lista(
    o.acciones_disponibles,
    `${prefijo}.acciones_disponibles`,
  ).map((item, i) =>
    mapAccionDisponible(item, `${prefijo}.acciones_disponibles[${i}]`),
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
    ...(ruta_articulo !== undefined ? { ruta_articulo } : {}),
    ...(siguiente_paso !== undefined ? { siguiente_paso } : {}),
    acciones_disponibles,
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
  const venta_id = numeroOpcional(o.venta_id, `${prefijo}.venta_id`);
  const venta_por_vincular =
    o.venta_por_vincular === undefined || o.venta_por_vincular === null
      ? false
      : booleano(o.venta_por_vincular, `${prefijo}.venta_por_vincular`);
  const venta_folio_capturado = textoOpcional(
    o.venta_folio_capturado,
    `${prefijo}.venta_folio_capturado`,
  );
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
  const seguimiento = mapSeguimientoOpcional(
    o.seguimiento,
    `${prefijo}.seguimiento`,
  );
  const articulos = lista(o.articulos, `${prefijo}.articulos`).map((item, i) =>
    mapArticuloGarantia(item, `${prefijo}.articulos[${i}]`),
  );
  const acciones_disponibles = lista(
    o.acciones_disponibles,
    `${prefijo}.acciones_disponibles`,
  ).map((item, i) =>
    mapAccionDisponible(item, `${prefijo}.acciones_disponibles[${i}]`),
  );

  return {
    id: texto(o.id, `${prefijo}.id`),
    folio: texto(o.folio, `${prefijo}.folio`),
    origen: texto(o.origen, `${prefijo}.origen`),
    ...(cliente_id !== undefined ? { cliente_id } : {}),
    ...(cliente_nombre !== undefined ? { cliente_nombre } : {}),
    ...(venta_id !== undefined ? { venta_id } : {}),
    venta_por_vincular,
    ...(venta_folio_capturado !== undefined ? { venta_folio_capturado } : {}),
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
    ...(seguimiento !== undefined ? { seguimiento } : {}),
    articulos,
    acciones_disponibles,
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
  const motivo = textoOpcional(o.motivo, `${prefijo}.motivo`);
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
    ...(motivo !== undefined ? { motivo } : {}),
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
  return {
    items: lista(o.items, "pagina.items").map((item, i) =>
      mapGarantia(item, `pagina.items[${i}]`),
    ),
    next_cursor: texto(o.next_cursor, "pagina.next_cursor"),
    has_more: booleano(o.has_more, "pagina.has_more"),
  };
}

/** Convierte la respuesta de `GET /v2/garantias/{id}` en `DetalleGarantia`. */
export function mapDetalleGarantia(raw: unknown): DetalleGarantia {
  const o = obj(raw, "detalle");
  const auditoria_entrega = mapAuditoriaEntregaOpcional(
    o.auditoria_entrega,
    "detalle.auditoria_entrega",
  );
  return {
    garantia: mapGarantia(o.garantia, "detalle.garantia"),
    eventos: lista(o.eventos, "detalle.eventos").map((item, i) =>
      mapEventoGarantia(item, `detalle.eventos[${i}]`),
    ),
    ...(auditoria_entrega !== undefined ? { auditoria_entrega } : {}),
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
    motivos_no_entrega: mapListaOpciones(
      o.motivos_no_entrega,
      "catalogos.motivos_no_entrega",
    ),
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

/** Convierte la respuesta de GET /garantias/clientes/{id}/ventas. */
export function mapVentasDeCliente(raw: unknown): VentasDeClienteGarantia {
  const o = obj(raw, "ventas_cliente");
  const cliente = obj(o.cliente, "ventas_cliente.cliente");
  const ventas = lista(o.ventas, "ventas_cliente.ventas").map((item, i) => {
    const prefijo = `ventas_cliente.ventas[${i}]`;
    const v = obj(item, prefijo);
    const estado = obj(v.estado_cuenta, `${prefijo}.estado_cuenta`);
    const clave = (a: Obj, p: string) => textoOpcional(a.clave, `${p}.clave`);
    const articulos = lista(v.articulos ?? [], `${prefijo}.articulos`).map(
      (art, j) => {
        const ap = `${prefijo}.articulos[${j}]`;
        const a = obj(art, ap);
        const c = clave(a, ap);
        return {
          articulo_id: numero(a.articulo_id, `${ap}.articulo_id`),
          ...(c !== undefined ? { clave: c } : {}),
          nombre: texto(a.nombre, `${ap}.nombre`),
          unidades: texto(a.unidades, `${ap}.unidades`),
        };
      },
    );
    const abierta =
      v.garantia_abierta === undefined || v.garantia_abierta === null
        ? undefined
        : obj(v.garantia_abierta, `${prefijo}.garantia_abierta`);
    return {
      venta_id: numero(v.venta_id, `${prefijo}.venta_id`),
      folio: texto(v.folio, `${prefijo}.folio`),
      fecha: texto(v.fecha, `${prefijo}.fecha`),
      estado_cuenta: {
        codigo: texto(estado.codigo, `${prefijo}.estado_cuenta.codigo`),
        etiqueta: texto(estado.etiqueta, `${prefijo}.estado_cuenta.etiqueta`),
      },
      vigencia_hasta: texto(v.vigencia_hasta, `${prefijo}.vigencia_hasta`),
      garantia_vigente: booleano(
        v.garantia_vigente,
        `${prefijo}.garantia_vigente`,
      ),
      articulos,
      ...(abierta !== undefined
        ? {
            garantia_abierta: {
              id: texto(abierta.id, `${prefijo}.garantia_abierta.id`),
              folio: texto(abierta.folio, `${prefijo}.garantia_abierta.folio`),
            },
          }
        : {}),
    };
  });
  const domicilio =
    cliente.domicilio && typeof cliente.domicilio === "object"
      ? (cliente.domicilio as Obj)
      : undefined;
  const calle =
    typeof domicilio?.calle === "string" ? domicilio.calle.trim() : "";
  return {
    cliente_id: numero(cliente.cliente_id, "ventas_cliente.cliente.cliente_id"),
    cliente_nombre: texto(cliente.nombre, "ventas_cliente.cliente.nombre"),
    // Sin domicilio en la respuesta no se sabe: se deja al servidor decidir.
    ...(domicilio !== undefined ? { requiere_calle: calle === "" } : {}),
    ventas,
  };
}

/** Toma de la respuesta de `POST /garantias` sólo el id y el número. */
export function mapGarantiaAbierta(raw: unknown): GarantiaAbierta {
  const o = obj(raw, "garantia_abierta");
  return {
    id: texto(o.id, "garantia_abierta.id"),
    folio: texto(o.folio, "garantia_abierta.folio"),
  };
}

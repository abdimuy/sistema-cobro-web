const ETIQUETAS_ESTADO: Record<string, string> = {
  abierto: "Abierto",
  en_proceso: "En proceso",
  listo_entrega: "Listo para entrega",
  entregado: "Entregado",
  cerrado: "Cerrado",
  cancelado: "Cancelado",
};

const ETIQUETAS_ORIGEN: Record<string, string> = {
  cliente: "Cliente",
  piso: "Piso",
};

const ETIQUETAS_ETAPA: Record<string, string> = {
  registrado: "Registrado",
  pendiente_recoleccion: "Pendiente de recolección",
  recolectado: "Recolectado",
  en_revision: "En revisión",
  orden_generada: "Orden generada",
  enviado_proveedor: "Enviado a proveedor",
  dictamen_recibido: "Dictamen recibido",
  reparado_proveedor: "Reparado por proveedor",
  espera_respuesta_cliente: "En espera de respuesta del cliente",
  en_taller: "En taller",
  reparado_taller: "Reparado en taller",
  cambio_autorizado: "Cambio autorizado",
  listo_entrega: "Listo para entrega",
  entregado: "Entregado",
  reingresado_inventario: "Reingresado a inventario",
  standby: "En espera",
  segunda_mano: "Segunda mano",
  desarmado: "Desarmado",
  merma: "Merma",
};

const ETIQUETAS_UBICACION: Record<string, string> = {
  domicilio_cliente: "Domicilio del cliente",
  en_transito: "En tránsito",
  almacen_revision: "Almacén de revisión",
  taller: "Taller",
  proveedor: "Proveedor",
  almacen_segunda_mano: "Almacén de segunda mano",
  entregado: "Entregado",
  baja: "Baja",
};

const ETIQUETAS_RUTA: Record<string, string> = {
  proveedor: "Proveedor",
  taller: "Taller",
};

const ETIQUETAS_DICTAMEN: Record<string, string> = {
  aceptada: "Aceptada",
  rechazada: "Rechazada",
  sin_falla: "Sin falla",
};

const ETIQUETAS_DESENLACE: Record<string, string> = {
  reparado: "Reparado",
  reemplazado: "Reemplazado",
  devuelto: "Devuelto",
  segunda_mano: "Segunda mano",
  desarmado: "Desarmado",
  merma: "Merma",
};

const ETIQUETAS_ROL_DECISOR: Record<string, string> = {
  oficina: "Oficina",
  tecnica: "Técnica",
  carpinteria: "Carpintería",
};

const ETIQUETAS_COMANDO_ARTICULO: Record<string, string> = {
  diagnostico: "Diagnóstico",
  dictamen: "Dictamen",
  "cambio-fisico": "Cambio físico",
  desenlace: "Desenlace",
};

const ETIQUETAS_COMANDO_FOLIO: Record<string, string> = {
  "iniciar-proceso": "Iniciar proceso",
  "listo-entrega": "Listo para entrega",
  cancelar: "Cancelar garantía",
  cerrar: "Cerrar garantía",
};

const ETIQUETAS_ROL_ARTICULO: Record<string, string> = {
  original: "Original",
  reemplazo: "Reemplazo",
};

const ETIQUETAS_TIPO_EVENTO: Record<string, string> = {
  folio_abierto: "Folio abierto",
  folio_en_proceso: "Folio en proceso",
  folio_listo_entrega: "Folio listo para entrega",
  articulo_agregado: "Artículo agregado",
  articulo_movido: "Artículo movido",
  etapa_avanzada: "Etapa avanzada",
  diagnostico_registrado: "Diagnóstico registrado",
  dictamen_registrado: "Dictamen registrado",
  cambio_autorizado: "Cambio físico autorizado",
  desenlace_registrado: "Desenlace registrado",
  devolucion_fallida: "Devolución fallida",
  folio_entregado: "Folio entregado",
  folio_cerrado: "Folio cerrado",
  folio_cancelado: "Folio cancelado",
  evidencia_adjuntada: "Evidencia adjuntada",
  correccion: "Corrección",
  nota: "Nota",
};

const ETIQUETAS_AUDITORIA_GPS: Record<string, string> = {
  sin_desvio: "Sin desvío",
  con_desvio: "Con desvío",
  no_aplica: "No aplica",
};

const ETIQUETAS_ESTADO_CUENTA: Record<string, string> = {
  liquidada: "Liquidada",
  saldo_pendiente: "Saldo pendiente",
};

function buscarEtiqueta(
  mapa: Record<string, string>,
  codigo: string,
  respaldo: string,
): string {
  return Object.prototype.hasOwnProperty.call(mapa, codigo)
    ? mapa[codigo]
    : respaldo;
}

export function etiquetaEstado(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_ESTADO, codigo, "Estado no disponible");
}

export function etiquetaOrigen(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_ORIGEN, codigo, "Origen no especificado");
}

export function etiquetaEtapa(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_ETAPA, codigo, "Otra etapa");
}

export function etiquetaUbicacion(codigo: string): string {
  return buscarEtiqueta(
    ETIQUETAS_UBICACION,
    codigo,
    "Ubicación no especificada",
  );
}

export function etiquetaRuta(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_RUTA, codigo, "Ruta no especificada");
}

export function etiquetaDictamen(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_DICTAMEN, codigo, "Dictamen no especificado");
}

export function etiquetaDesenlace(codigo: string): string {
  return buscarEtiqueta(
    ETIQUETAS_DESENLACE,
    codigo,
    "Desenlace no especificado",
  );
}

export function etiquetaRolDecisor(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_ROL_DECISOR, codigo, "Rol no especificado");
}

export function etiquetaComandoArticulo(codigo: string): string {
  return buscarEtiqueta(
    ETIQUETAS_COMANDO_ARTICULO,
    codigo,
    "Operación de artículo",
  );
}

export function etiquetaComandoFolio(codigo: string): string {
  return buscarEtiqueta(
    ETIQUETAS_COMANDO_FOLIO,
    codigo,
    "Operación de folio",
  );
}

export function etiquetaRolArticulo(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_ROL_ARTICULO, codigo, "Rol no especificado");
}

export function etiquetaTipoEvento(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_TIPO_EVENTO, codigo, "Evento registrado");
}

export function etiquetaAuditoriaGps(codigo: string): string {
  return buscarEtiqueta(
    ETIQUETAS_AUDITORIA_GPS,
    codigo,
    "Auditoría no especificada",
  );
}

export function etiquetaEstadoCuenta(codigo: string): string {
  return buscarEtiqueta(
    ETIQUETAS_ESTADO_CUENTA,
    codigo,
    "Estado de cuenta no especificado",
  );
}

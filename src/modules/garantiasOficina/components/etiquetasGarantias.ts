const ETIQUETAS_ESTADO: Record<string, string> = {
  abierto: "Abierto",
  en_proceso: "En proceso",
  listo_entrega: "Listo para entrega",
  entregado: "Entregado",
  cerrado: "Cerrado",
};

const ETIQUETAS_ORIGEN: Record<string, string> = {
  cliente: "Cliente",
  piso: "Piso",
};

const ETIQUETAS_ETAPA: Record<string, string> = {
  registrado: "Registrado",
  diagnostico: "Diagnóstico",
  en_revision: "En revisión",
  en_taller: "En taller",
  reparado_taller: "Reparado en taller",
  listo_entrega: "Listo para entrega",
  entregado: "Entregado",
};

const ETIQUETAS_UBICACION: Record<string, string> = {
  taller: "Taller",
  proveedor: "Proveedor",
  domicilio_cliente: "Domicilio del cliente",
  entregado: "Entregado",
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
  apertura: "Apertura",
  diagnostico: "Diagnóstico",
  dictamen: "Dictamen",
  "cambio-fisico": "Cambio físico",
  desenlace: "Desenlace",
  entrega: "Entrega",
  evidencia: "Evidencia",
};

const ETIQUETAS_AUDITORIA_GPS: Record<string, string> = {
  aproximada: "Aproximada",
};

function buscarEtiqueta(mapa: Record<string, string>, codigo: string): string {
  return mapa[codigo] ?? codigo;
}

export function etiquetaEstado(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_ESTADO, codigo);
}

export function etiquetaOrigen(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_ORIGEN, codigo);
}

export function etiquetaEtapa(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_ETAPA, codigo);
}

export function etiquetaUbicacion(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_UBICACION, codigo);
}

export function etiquetaRuta(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_RUTA, codigo);
}

export function etiquetaDictamen(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_DICTAMEN, codigo);
}

export function etiquetaDesenlace(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_DESENLACE, codigo);
}

export function etiquetaRolDecisor(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_ROL_DECISOR, codigo);
}

export function etiquetaComandoArticulo(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_COMANDO_ARTICULO, codigo);
}

export function etiquetaComandoFolio(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_COMANDO_FOLIO, codigo);
}

export function etiquetaRolArticulo(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_ROL_ARTICULO, codigo);
}

export function etiquetaTipoEvento(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_TIPO_EVENTO, codigo);
}

export function etiquetaAuditoriaGps(codigo: string): string {
  return buscarEtiqueta(ETIQUETAS_AUDITORIA_GPS, codigo);
}

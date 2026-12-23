import axios from "axios";
import { DomainError } from "../../domain/errors";

const MENSAJES_HTTP: Record<number, string> = {
  401: "Tu sesión expiró o no tienes autorización. Inicia sesión nuevamente.",
  403: "No tienes permiso para realizar esta operación.",
  404: "No se encontró el recurso solicitado.",
  409: "La operación entra en conflicto con el estado actual.",
  422: "La operación no cumple las reglas de la garantía.",
};

const MENSAJES_POR_CODIGO: Record<string, string> = {
  warranty_search_too_long: "La búsqueda no puede tener más de 60 caracteres.",
};

// Códigos cuyo mensaje se fija aquí y gana sobre el detalle del servidor.
const MENSAJES_PRIORITARIOS: Record<string, string> = {
  warranty_sale_already_linked: "Este folio ya tiene una venta vinculada.",
  warranty_sale_not_of_client: "La venta no pertenece a este cliente.",
  warranty_sale_has_open_folio: "Esa venta ya tiene una garantía abierta.",
  warranty_sale_not_linked: "Vincula la venta antes de continuar.",
};

const DETALLES_EN_ESPANOL: Record<string, string> = {
  "validation failed": "Revisa los datos ingresados e intenta de nuevo.",
  "bad request": "La solicitud tiene datos inválidos. Revísalos e intenta de nuevo.",
  "unprocessable entity": "La operación no cumple las reglas de la garantía.",
  unauthorized: "Tu sesión expiró o no tienes autorización. Inicia sesión nuevamente.",
  forbidden: "No tienes permiso para realizar esta operación.",
  "not found": "No se encontró el recurso solicitado.",
  conflict: "La operación entra en conflicto con el estado actual.",
  "internal server error": "No se pudo completar la operación. Intenta de nuevo.",
};

function traducirDetalleTecnico(texto: string | null): string | null {
  if (!texto) return null;
  const traducido = DETALLES_EN_ESPANOL[texto.toLowerCase()];
  return traducido ?? texto;
}

function esDetalleTecnicoGenerico(texto: string | null): boolean {
  if (!texto) return false;
  return texto.toLowerCase() in DETALLES_EN_ESPANOL;
}

function codigoHuma(data: Record<string, unknown>): string | null {
  if (!Array.isArray(data.errors)) return null;
  for (const e of data.errors) {
    const m =
      e && typeof e === "object"
        ? (e as { message?: unknown }).message
        : null;
    if (typeof m !== "string") continue;
    const igual = /^code=([a-z0-9_]+)$/.exec(m);
    if (igual) return igual[1];
    const dosPuntos = /^([a-z0-9_]+):/.exec(m);
    if (dosPuntos) return dosPuntos[1];
  }
  return null;
}

function primerTexto(
  data: Record<string, unknown>,
  campos: readonly string[],
): string | null {
  for (const campo of campos) {
    const valor = data[campo];
    if (typeof valor === "string" && valor.trim()) {
      return valor.trim();
    }
  }
  return null;
}

/**
 * Traduce cualquier error HTTP, de red o inesperado a un `DomainError`
 * con `code` estable y mensaje en español apto para la interfaz.
 */
export function apperrorToDomainError(error: unknown): DomainError {
  if (error instanceof DomainError) return error;

  if (axios.isAxiosError(error)) {
    if (!error.response) {
      const code = error.code === "ECONNABORTED" ? "timeout" : "network_error";
      const message =
        code === "timeout"
          ? "El servidor tardó demasiado en responder."
          : "No hay conexión con el servidor.";
      return new DomainError(code, message);
    }

    const status = error.response.status;
    const raw = error.response.data;
    const data = (
      raw && typeof raw === "object" ? raw : {}
    ) as Record<string, unknown>;

    const code =
      (typeof data.code === "string" && data.code.trim()) ||
      codigoHuma(data) ||
      `http_${status}`;

    const rawDetalle = primerTexto(data, ["detail", "message"]);
    const message =
      MENSAJES_PRIORITARIOS[code] ??
      (rawDetalle && !esDetalleTecnicoGenerico(rawDetalle)
        ? rawDetalle
        : null) ??
      MENSAJES_POR_CODIGO[code] ??
      traducirDetalleTecnico(rawDetalle) ??
      MENSAJES_HTTP[status] ??
      traducirDetalleTecnico(primerTexto(data, ["title"])) ??
      "No se pudo completar la operación. Intenta de nuevo.";

    return new DomainError(code, message);
  }

  if (error instanceof Error) {
    console.error("[garantiasOficina] error inesperado:", error);
  }
  return new DomainError("error_inesperado", "Ocurrió un error inesperado.");
}

export function mensajeErrorGarantias(error: unknown): string {
  return apperrorToDomainError(error).message;
}

/**
 * Con `responseType: "blob"`, los errores JSON del API llegan envueltos en `Blob`.
 * Lee el contenido como JSON para que `apperrorToDomainError` pueda extraer `detail` y `code`.
 */
export async function normalizarErrorBlob(err: unknown): Promise<unknown> {
  if (
    !axios.isAxiosError(err) ||
    !err.response ||
    !(err.response.data instanceof Blob)
  ) {
    return err;
  }

  const respuesta = err.response;
  const cuerpo = respuesta.data as Blob;

  try {
    const texto = await new Promise<string>((resolve, reject) => {
      const lector = new FileReader();
      lector.onload = () => resolve(String(lector.result ?? ""));
      lector.onerror = () => reject(lector.error);
      lector.readAsText(cuerpo);
    });
    respuesta.data = JSON.parse(texto);
  } catch {
    // Cuerpo no JSON: conserva el Blob para caer en el mensaje español del HTTP status.
  }

  return err;
}

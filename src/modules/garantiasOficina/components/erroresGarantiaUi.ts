import axios from "axios";
import { DomainError } from "../domain/errors";
import { apperrorToDomainError } from "../infrastructure/mappers/errorMapper";

const CODIGO_DESVIO = "warranty_deviation_justification_required";

const CAMPOS_ERROR_DESVIO = [
  "code",
  "error",
  "type",
  "detail",
  "title",
  "message",
] as const;

const CAMPOS_ANIDADOS_ERROR = ["code", "type", "detail", "message"] as const;

function contieneCodigoDesvio(valor: unknown): boolean {
  return typeof valor === "string" && valor.includes(CODIGO_DESVIO);
}

export function esErrorJustificacionDesvio(error: unknown): boolean {
  if (error instanceof DomainError) {
    return error.code === CODIGO_DESVIO;
  }

  if (!axios.isAxiosError(error) || error.response?.status !== 422) {
    return false;
  }

  if (apperrorToDomainError(error).code === CODIGO_DESVIO) {
    return true;
  }

  const raw = error.response.data;
  if (contieneCodigoDesvio(raw)) {
    return true;
  }

  if (!raw || typeof raw !== "object") {
    return false;
  }

  const data = raw as Record<string, unknown>;
  if (CAMPOS_ERROR_DESVIO.some((campo) => contieneCodigoDesvio(data[campo]))) {
    return true;
  }

  const anidado = data.error;
  if (anidado && typeof anidado === "object") {
    const errorObj = anidado as Record<string, unknown>;
    return CAMPOS_ANIDADOS_ERROR.some((campo) =>
      contieneCodigoDesvio(errorObj[campo]),
    );
  }

  return false;
}

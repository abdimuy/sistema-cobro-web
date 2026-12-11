import { afterEach, describe, expect, it, vi } from "vitest";
import { AxiosError, type AxiosResponse } from "axios";
import { DomainError } from "../../domain/errors";
import {
  apperrorToDomainError,
  mensajeErrorGarantias,
  normalizarErrorBlob,
} from "./errorMapper";

function axiosConStatus(
  status: number,
  data: unknown = {},
  message = `Request failed with status code ${status}`,
) {
  const error = new AxiosError(message);
  error.response = { status, data } as AxiosResponse;
  return error;
}

describe("mensajeErrorGarantias y apperrorToDomainError", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("muestra el detalle del backend ante un 422", () => {
    const error = axiosConStatus(422, {
      detail: "Los artículos deben estar reingresados al inventario.",
    });

    expect(mensajeErrorGarantias(error)).toBe(
      "Los artículos deben estar reingresados al inventario.",
    );
  });

  it("traduce validation failed de Huma a español sin mostrar inglés al usuario", () => {
    const error = axiosConStatus(422, {
      title: "Unprocessable Entity",
      status: 422,
      detail: "validation failed",
      errors: [{ message: "expected length <= 500", location: "body.motivo" }],
    });

    expect(apperrorToDomainError(error)).toMatchObject({
      name: "DomainError",
      code: "http_422",
      message: "Revisa los datos ingresados e intenta de nuevo.",
    });
  });

  it("traduce 422 warranty_search_too_long de Huma a español aunque llegue con validation failed o sin detalle", () => {
    const conValidationFailed = axiosConStatus(422, {
      title: "Unprocessable Entity",
      status: 422,
      detail: "validation failed",
      errors: [{ message: "code=warranty_search_too_long" }],
    });

    expect(apperrorToDomainError(conValidationFailed)).toMatchObject({
      name: "DomainError",
      code: "warranty_search_too_long",
      message: "La búsqueda no puede tener más de 60 caracteres.",
    });

    const conDetalleApi = axiosConStatus(422, {
      detail: "La búsqueda supera 60 caracteres.",
      errors: [{ message: "code=warranty_search_too_long" }],
    });

    expect(apperrorToDomainError(conDetalleApi)).toMatchObject({
      code: "warranty_search_too_long",
      message: "La búsqueda supera 60 caracteres.",
    });
  });

  it("muestra un mensaje de permisos ante un 403 sin detalle", () => {
    const error = axiosConStatus(403, {}, "Request failed with status code 403");

    expect(mensajeErrorGarantias(error)).toBe(
      "No tienes permiso para realizar esta operación.",
    );
  });

  it("traduce a español los códigos HTTP 401, 404, 409, 422 sin detalle y 500", () => {
    expect(mensajeErrorGarantias(axiosConStatus(401))).toBe(
      "Tu sesión expiró o no tienes autorización. Inicia sesión nuevamente.",
    );
    expect(mensajeErrorGarantias(axiosConStatus(404))).toBe(
      "No se encontró el recurso solicitado.",
    );
    expect(mensajeErrorGarantias(axiosConStatus(409))).toBe(
      "La operación entra en conflicto con el estado actual.",
    );
    expect(mensajeErrorGarantias(axiosConStatus(422))).toBe(
      "La operación no cumple las reglas de la garantía.",
    );
    expect(mensajeErrorGarantias(axiosConStatus(500))).toBe(
      "No se pudo completar la operación. Intenta de nuevo.",
    );
    expect(
      mensajeErrorGarantias(axiosConStatus(500, { title: "Fallo interno" })),
    ).toBe("Fallo interno");
  });

  it("extrae código de error plano y formato Huma", () => {
    const humaIgual = axiosConStatus(422, {
      detail: "Se requiere justificación.",
      errors: [{ message: "code=warranty_deviation_justification_required" }],
    });
    expect(apperrorToDomainError(humaIgual)).toMatchObject({
      code: "warranty_deviation_justification_required",
      message: "Se requiere justificación.",
    });

    const humaDosPuntos = axiosConStatus(409, {
      message: "El folio ya fue cerrado.",
      errors: [{ message: "warranty_already_closed: estado inválido" }],
    });
    expect(apperrorToDomainError(humaDosPuntos)).toMatchObject({
      code: "warranty_already_closed",
      message: "El folio ya fue cerrado.",
    });

    const plano = axiosConStatus(409, {
      code: "conflict_state",
      detail: "Estado incompatible",
    });
    expect(apperrorToDomainError(plano).code).toBe("conflict_state");
  });

  it("maneja errores de conexión y timeout", () => {
    const network = new AxiosError("Network Error");
    expect(mensajeErrorGarantias(network)).toBe(
      "No hay conexión con el servidor.",
    );

    const timeout = new AxiosError("timeout", "ECONNABORTED");
    expect(apperrorToDomainError(timeout)).toMatchObject({
      code: "timeout",
      message: "El servidor tardó demasiado en responder.",
    });
  });

  it("conserva DomainError y oculta detalles técnicos en Error genérico o no-Error", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const existente = new DomainError("custom_code", "Ya traducido");
    expect(apperrorToDomainError(existente)).toBe(existente);

    const tecnico = new Error("Fallo temporal");
    expect(mensajeErrorGarantias(tecnico)).toBe(
      "Ocurrió un error inesperado.",
    );
    expect(errorSpy).toHaveBeenCalledWith(
      "[garantiasOficina] error inesperado:",
      tecnico,
    );
    expect(mensajeErrorGarantias(null)).toBe("Ocurrió un error inesperado.");
  });

  it("normalizarErrorBlob convierte un Blob JSON en objeto para leer detail y code", async () => {
    const blob = new Blob(
      [
        JSON.stringify({
          code: "imagen_no_encontrada",
          detail: "La evidencia ya no existe.",
        }),
      ],
      { type: "application/json" },
    );
    const error = axiosConStatus(404, blob);

    const normalizado = await normalizarErrorBlob(error);
    expect(apperrorToDomainError(normalizado)).toMatchObject({
      code: "imagen_no_encontrada",
      message: "La evidencia ya no existe.",
    });
  });

  it("normalizarErrorBlob conserva el fallback HTTP en español si el Blob no es JSON", async () => {
    const blob = new Blob(["<html>Forbidden</html>"], { type: "text/html" });
    const error = axiosConStatus(403, blob, "Request failed with status code 403");

    const normalizado = await normalizarErrorBlob(error);
    expect(mensajeErrorGarantias(normalizado)).toBe(
      "No tienes permiso para realizar esta operación.",
    );
  });

  it("normalizarErrorBlob devuelve intacto un error sin Blob", async () => {
    const simple = new Error("Otro error");
    await expect(normalizarErrorBlob(simple)).resolves.toBe(simple);
  });
});

import { AxiosError, type AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ComandoFolioForm } from "../ComandoFolioForm";

const mocks = vi.hoisted(() => ({
  ejecutar: vi.fn(),
}));

vi.mock("../../presentation/composition/crearGarantiasPort", () => ({
  crearGarantiasPort: () => ({
    ejecutarComandoFolio: mocks.ejecutar,
  }),
}));

function montar(permisos: string[]) {
  const onSuccess = vi.fn();
  render(
    <ComandoFolioForm
      garantiaId="garantia-1"
      permisos={permisos}
      onSuccess={onSuccess}
    />,
  );
  return onSuccess;
}

describe("ComandoFolioForm", () => {
  beforeEach(() => {
    mocks.ejecutar.mockReset();
  });

  it("oculta el formulario sin permisos", () => {
    montar(["garantias:leer"]);
    expect(screen.queryByLabelText("Operaciones de folio")).toBeNull();
  });

  it("sólo ofrece operaciones autorizadas", () => {
    montar(["garantias:actualizar"]);

    const valores = Array.from(
      screen.getByLabelText("Operación de folio").querySelectorAll("option"),
    ).map((opcion) => opcion.value);

    expect(valores).toContain("listo-entrega");
    expect(valores).not.toContain("cancelar");
    expect(valores).not.toContain("cerrar");
  });

  it("impide cancelar sin motivo", () => {
    montar(["garantias:cerrar"]);

    fireEvent.change(screen.getByLabelText("Operación de folio"), {
      target: { value: "cancelar" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Preparar operación de folio" }),
    );

    expect(screen.getByText("La cancelación requiere un motivo.")).toBeTruthy();
    expect(mocks.ejecutar).not.toHaveBeenCalled();
  });

  it("reintenta cancelar con la misma identidad y motivo", async () => {
    mocks.ejecutar
      .mockRejectedValueOnce(new Error("Error de red"))
      .mockResolvedValueOnce({});

    const onSuccess = montar(["garantias:cerrar"]);

    fireEvent.change(screen.getByLabelText("Operación de folio"), {
      target: { value: "cancelar" },
    });
    fireEvent.change(screen.getByLabelText("Motivo de cancelación"), {
      target: { value: "Solicitud del cliente" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Preparar operación de folio" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar operación de folio" }),
    );

    expect(await screen.findByText("Error de red")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Reintentar operación de folio" }),
    );

    await waitFor(() => {
      expect(mocks.ejecutar).toHaveBeenCalledTimes(2);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    expect(mocks.ejecutar.mock.calls[0]).toEqual(
      mocks.ejecutar.mock.calls[1],
    );
    expect(mocks.ejecutar.mock.calls[0][1]).toEqual({
      tipo: "cancelar",
      motivo: "Solicitud del cliente",
    });
  });

  it("evita un segundo envío mientras se procesa", async () => {
    let resolver: ((value: unknown) => void) | undefined;
    mocks.ejecutar.mockImplementation(
      () => new Promise((resolve) => { resolver = resolve; }),
    );

    montar(["garantias:actualizar"]);

    fireEvent.change(screen.getByLabelText("Operación de folio"), {
      target: { value: "listo-entrega" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Preparar operación de folio" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar operación de folio" }),
    );

    expect(mocks.ejecutar).toHaveBeenCalledTimes(1);
    expect(
      (screen.getByRole("button", { name: "Enviando..." }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    resolver?.({});

    await waitFor(() => {
      expect(
        screen.getByText("Operación de folio registrada correctamente."),
      ).toBeTruthy();
    });
    expect(mocks.ejecutar).toHaveBeenCalledTimes(1);
  });

  it("muestra el detalle HTTP 422 y conserva la identidad al reintentar", async () => {
    const detalle = "Los artículos deben estar reingresados al inventario.";
    const error = new AxiosError("Request failed with status code 422");

    error.response = {
      status: 422,
      data: { detail: detalle },
    } as AxiosResponse;

    mocks.ejecutar
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce({});

    const onSuccess = montar(["garantias:actualizar"]);

    fireEvent.change(screen.getByLabelText("Operación de folio"), {
      target: { value: "listo-entrega" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Preparar operación de folio" }),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar operación de folio" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(detalle);

    expect(mocks.ejecutar).toHaveBeenCalledTimes(1);
    expect(onSuccess).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: "Reintentar operación de folio" }),
    );

    await waitFor(() => {
      expect(mocks.ejecutar).toHaveBeenCalledTimes(2);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    expect(mocks.ejecutar.mock.calls[0])
      .toEqual(mocks.ejecutar.mock.calls[1]);
  });

  it("no reintenta automáticamente ante un conflicto HTTP 409", async () => {
    const error409 = new AxiosError("Request failed with status code 409");
    error409.response = {
      status: 409,
      data: { detail: "El folio ya fue cerrado." },
    } as AxiosResponse;
    mocks.ejecutar.mockRejectedValue(error409);

    const onSuccess = montar(["garantias:cerrar"]);

    fireEvent.change(screen.getByLabelText("Operación de folio"), {
      target: { value: "cerrar" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Preparar operación de folio" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar operación de folio" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "El folio ya fue cerrado.",
    );

    await new Promise((r) => setTimeout(r, 20));
    expect(mocks.ejecutar).toHaveBeenCalledTimes(1);
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("cambia la clave de idempotencia al descartar o cerrar y volver a abrir", async () => {
    mocks.ejecutar
      .mockRejectedValueOnce(new Error("Fallo temporal"))
      .mockResolvedValue({});

    const vista1 = render(
      <ComandoFolioForm
        garantiaId="garantia-1"
        permisos={["garantias:actualizar"]}
        onSuccess={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Operación de folio"), {
      target: { value: "listo-entrega" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Preparar operación de folio" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar operación de folio" }),
    );

    expect(await screen.findByText("Fallo temporal")).toBeTruthy();

    // Descartar y volver a preparar genera una clave nueva.
    fireEvent.click(
      screen.getByRole("button", { name: "Descartar operación de folio" }),
    );
    fireEvent.change(screen.getByLabelText("Operación de folio"), {
      target: { value: "listo-entrega" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Preparar operación de folio" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar operación de folio" }),
    );

    await waitFor(() => expect(mocks.ejecutar).toHaveBeenCalledTimes(2));
    const clave1 = mocks.ejecutar.mock.calls[0][2].claveIdempotencia;
    const clave2 = mocks.ejecutar.mock.calls[1][2].claveIdempotencia;
    expect(clave1).not.toBe(clave2);

    // Cerrar (unmount) y reabrir genera una tercera clave distinta.
    vista1.unmount();

    render(
      <ComandoFolioForm
        garantiaId="garantia-1"
        permisos={["garantias:actualizar"]}
        onSuccess={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Operación de folio"), {
      target: { value: "listo-entrega" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Preparar operación de folio" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar operación de folio" }),
    );

    await waitFor(() => expect(mocks.ejecutar).toHaveBeenCalledTimes(3));
    const clave3 = mocks.ejecutar.mock.calls[2][2].claveIdempotencia;
    expect(clave3).not.toBe(clave2);
  });

  it("permite editar la justificación y reenviar con la misma clave tras 422 warranty_deviation_justification_required", async () => {
    const error422 = new AxiosError("Request failed with status code 422");
    error422.response = {
      status: 422,
      data: {
        detail: "Se requiere justificación de desvío.",
        code: "warranty_deviation_justification_required",
      },
    } as AxiosResponse;

    mocks.ejecutar
      .mockRejectedValueOnce(error422)
      .mockResolvedValueOnce({});

    const onSuccess = montar(["garantias:cerrar"]);

    fireEvent.change(screen.getByLabelText("Operación de folio"), {
      target: { value: "cerrar" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Preparar operación de folio" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar operación de folio" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Se requiere justificación de desvío.",
    );
    expect(
      screen.getByText("Justificación de desvío (requerida)"),
    ).toBeInTheDocument();

    const campoJustificacion = screen.getByLabelText(
      "Justificación de desvío",
    ) as HTMLTextAreaElement;
    expect(campoJustificacion.disabled).toBe(false);

    fireEvent.change(campoJustificacion, {
      target: { value: "Cliente autorizó cierre anticipado" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Reintentar operación de folio" }),
    );

    await waitFor(() => {
      expect(mocks.ejecutar).toHaveBeenCalledTimes(2);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    expect(mocks.ejecutar.mock.calls[0][1]).toEqual({ tipo: "cerrar" });
    expect(mocks.ejecutar.mock.calls[1][1]).toEqual({
      tipo: "cerrar",
      justificacion_desvio: "Cliente autorizó cierre anticipado",
    });
    expect(mocks.ejecutar.mock.calls[0][2].claveIdempotencia).toBe(
      mocks.ejecutar.mock.calls[1][2].claveIdempotencia,
    );
  });

  it("conserva deviceCreatedAt al reintentar aunque avance el reloj (F3)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
      mocks.ejecutar
        .mockRejectedValueOnce(new Error("Fallo temporal"))
        .mockResolvedValueOnce({});

      const onSuccess = montar(["garantias:actualizar"]);

      fireEvent.change(screen.getByLabelText("Operación de folio"), {
        target: { value: "listo-entrega" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Preparar operación de folio" }),
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Confirmar operación de folio" }),
      );

      expect(await screen.findByText("Fallo temporal")).toBeInTheDocument();

      vi.setSystemTime(new Date("2026-11-15T10:05:00.000Z"));

      fireEvent.click(
        screen.getByRole("button", { name: "Reintentar operación de folio" }),
      );

      await waitFor(() => {
        expect(mocks.ejecutar).toHaveBeenCalledTimes(2);
        expect(onSuccess).toHaveBeenCalledTimes(1);
      });

      expect(mocks.ejecutar.mock.calls[0][2].deviceCreatedAt).toBe(
        "2026-11-15T10:00:00.000Z",
      );
      expect(mocks.ejecutar.mock.calls[1][2].deviceCreatedAt).toBe(
        "2026-11-15T10:00:00.000Z",
      );
      expect(mocks.ejecutar.mock.calls[0][2].claveIdempotencia).toBe(
        mocks.ejecutar.mock.calls[1][2].claveIdempotencia,
      );
    } finally {
      vi.useRealTimers();
    }
  });
});

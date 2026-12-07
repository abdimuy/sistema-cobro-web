import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DomainError } from "../../domain/errors";
import { AccionesFolioHeader } from "../AccionesFolioHeader";

const mocks = vi.hoisted(() => ({
  agregarArticulo: vi.fn(),
  ejecutarComandoFolio: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}));

vi.mock("../../presentation/composition/crearGarantiasPort", () => ({
  crearGarantiasPort: () => ({
    agregarArticulo: mocks.agregarArticulo,
    ejecutarComandoFolio: mocks.ejecutarComandoFolio,
  }),
}));

function montar(permisos: string[]) {
  const onSuccess = vi.fn();
  render(
    <AccionesFolioHeader
      garantiaId="garantia-1"
      permisos={permisos}
      onSuccess={onSuccess}
    />,
  );
  return onSuccess;
}

describe("AccionesFolioHeader", () => {
  beforeEach(() => {
    mocks.agregarArticulo.mockReset();
    mocks.ejecutarComandoFolio.mockReset();
    mocks.toastSuccess.mockReset();
    mocks.toastError.mockReset();
  });

  it("oculta acciones cuando el usuario solo tiene permiso de lectura", () => {
    montar(["garantias:leer"]);
    expect(screen.queryByLabelText("Acciones de folio")).toBeNull();
  });

  it("permite agregar un artículo y notifica onSuccess", async () => {
    mocks.agregarArticulo.mockResolvedValueOnce({ ok: true });
    const onSuccess = montar(["garantias:crear"]);

    fireEvent.click(screen.getByRole("button", { name: "Agregar artículo" }));
    fireEvent.change(screen.getByLabelText("Clave del artículo"), {
      target: { value: "ART-900" },
    });
    fireEvent.change(screen.getByLabelText("Descripción del artículo"), {
      target: { value: "Buró lateral" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar artículo" }));

    await waitFor(() => {
      expect(mocks.agregarArticulo).toHaveBeenCalledTimes(1);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    expect(mocks.agregarArticulo.mock.calls[0][0]).toBe("garantia-1");
    expect(mocks.agregarArticulo.mock.calls[0][1]).toEqual({
      clave: "ART-900",
      description: "Buró lateral",
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Artículo agregado correctamente.",
    );
  });

  it("evita un segundo envío mientras se procesa una operación de folio", async () => {
    let resolver: ((value: unknown) => void) | undefined;
    mocks.ejecutarComandoFolio.mockImplementation(
      () => new Promise((resolve) => { resolver = resolve; }),
    );

    montar(["garantias:actualizar"]);

    const boton = screen.getByRole("button", { name: "Listo para entrega" });
    fireEvent.click(boton);
    fireEvent.click(boton);

    expect(mocks.ejecutarComandoFolio).toHaveBeenCalledTimes(1);
    expect(
      (
        screen.getByRole("button", {
          name: "Actualizando...",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    resolver?.({});

    await waitFor(() => {
      expect(mocks.toastSuccess).toHaveBeenCalledWith(
        "Operación de folio registrada correctamente.",
      );
    });
    expect(mocks.ejecutarComandoFolio).toHaveBeenCalledTimes(1);
  });

  it("permite editar justificación y reintentar con la misma clave tras 422 de desvío", async () => {
    mocks.ejecutarComandoFolio
      .mockRejectedValueOnce(
        new DomainError(
          "warranty_deviation_justification_required",
          "Falta justificación de desvío.",
        ),
      )
      .mockResolvedValueOnce({});

    const onSuccess = montar(["garantias:cerrar"]);

    fireEvent.click(screen.getByRole("button", { name: "Cerrar garantía" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cierre" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Falta justificación de desvío.",
    );
    expect(mocks.toastError).toHaveBeenCalledWith(
      "Falta justificación de desvío.",
    );
    expect(
      screen.getByText("Justificación de desvío (requerida)"),
    ).toBeInTheDocument();

    const campoJustificacion = screen.getByLabelText(
      "Justificación de desvío",
    ) as HTMLTextAreaElement;
    expect(campoJustificacion.disabled).toBe(false);

    fireEvent.change(campoJustificacion, {
      target: { value: "Desvío aprobado por gerencia" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reintentar cierre" }));

    await waitFor(() => {
      expect(mocks.ejecutarComandoFolio).toHaveBeenCalledTimes(2);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    expect(mocks.ejecutarComandoFolio.mock.calls[0][1]).toEqual({
      tipo: "cerrar",
    });
    expect(mocks.ejecutarComandoFolio.mock.calls[1][1]).toEqual({
      tipo: "cerrar",
      justificacion_desvio: "Desvío aprobado por gerencia",
    });
    expect(mocks.ejecutarComandoFolio.mock.calls[0][2].claveIdempotencia).toBe(
      mocks.ejecutarComandoFolio.mock.calls[1][2].claveIdempotencia,
    );
  });

  it("no reintenta automáticamente ante conflicto HTTP 409", async () => {
    mocks.ejecutarComandoFolio.mockRejectedValue(
      new DomainError("http_409", "Conflicto de estado."),
    );

    const onSuccess = montar(["garantias:cerrar"]);

    fireEvent.click(screen.getByRole("button", { name: "Cerrar garantía" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cierre" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Conflicto de estado.",
    );

    await new Promise((r) => setTimeout(r, 20));
    expect(mocks.ejecutarComandoFolio).toHaveBeenCalledTimes(1);
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("cambia la clave de idempotencia al descartar o cerrar y reabrir el panel", async () => {
    mocks.ejecutarComandoFolio
      .mockRejectedValueOnce(new DomainError("http_500", "Error temporal."))
      .mockResolvedValue({});

    montar(["garantias:cerrar"]);

    fireEvent.click(screen.getByRole("button", { name: "Cerrar garantía" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cierre" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Error temporal.",
    );

    // Descartar y volver a abrir el panel genera una nueva clave.
    fireEvent.click(screen.getByRole("button", { name: "Descartar" }));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar garantía" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cierre" }));

    await waitFor(() =>
      expect(mocks.ejecutarComandoFolio).toHaveBeenCalledTimes(2),
    );
    const clave1 =
      mocks.ejecutarComandoFolio.mock.calls[0][2].claveIdempotencia;
    const clave2 =
      mocks.ejecutarComandoFolio.mock.calls[1][2].claveIdempotencia;
    expect(clave1).not.toBe(clave2);
  });

  it("conserva deviceCreatedAt al reintentar aunque avance el reloj (F3)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
      mocks.ejecutarComandoFolio
        .mockRejectedValueOnce(new DomainError("http_500", "Error temporal."))
        .mockResolvedValueOnce({});

      const onSuccess = montar(["garantias:cerrar"]);

      fireEvent.click(screen.getByRole("button", { name: "Cerrar garantía" }));
      fireEvent.click(
        screen.getByRole("button", { name: "Confirmar cierre" }),
      );

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Error temporal.",
      );

      vi.setSystemTime(new Date("2026-11-15T10:05:00.000Z"));

      fireEvent.click(screen.getByRole("button", { name: "Reintentar cierre" }));

      await waitFor(() => {
        expect(mocks.ejecutarComandoFolio).toHaveBeenCalledTimes(2);
        expect(onSuccess).toHaveBeenCalledTimes(1);
      });

      expect(mocks.ejecutarComandoFolio.mock.calls[0][2].deviceCreatedAt).toBe(
        "2026-11-15T10:00:00.000Z",
      );
      expect(mocks.ejecutarComandoFolio.mock.calls[1][2].deviceCreatedAt).toBe(
        "2026-11-15T10:00:00.000Z",
      );
      expect(mocks.ejecutarComandoFolio.mock.calls[0][2].claveIdempotencia).toBe(
        mocks.ejecutarComandoFolio.mock.calls[1][2].claveIdempotencia,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("oculta Iniciar proceso y Listo para entrega sin garantias:actualizar y los muestra con él", () => {
    const { rerender } = render(
      <AccionesFolioHeader
        garantiaId="garantia-1"
        permisos={["garantias:crear", "garantias:cerrar"]}
        onSuccess={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole("button", { name: "Iniciar proceso" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Listo para entrega" }),
    ).toBeNull();

    rerender(
      <AccionesFolioHeader
        garantiaId="garantia-1"
        permisos={["garantias:actualizar"]}
        onSuccess={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Iniciar proceso" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Listo para entrega" }),
    ).toBeInTheDocument();
  });

  it.each([
    ["iniciar-proceso", "Iniciar proceso"],
    ["listo-entrega", "Listo para entrega"],
  ] as const)(
    "conserva Idempotency-Key y deviceCreatedAt en %s al volver a pulsar y al usar Reintentar",
    async (tipo, etiqueta) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      try {
        vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
        mocks.ejecutarComandoFolio
          .mockRejectedValueOnce(new DomainError("http_422", "Error 422."))
          .mockRejectedValueOnce(new DomainError("http_422", "Sigue fallando."))
          .mockResolvedValueOnce({});

        const onSuccess = montar(["garantias:actualizar"]);

        fireEvent.click(screen.getByRole("button", { name: etiqueta }));
        expect(await screen.findByRole("alert")).toHaveTextContent(
          "Error 422.",
        );

        vi.setSystemTime(new Date("2026-11-15T10:03:00.000Z"));
        fireEvent.click(screen.getByRole("button", { name: etiqueta }));
        expect(await screen.findByRole("alert")).toHaveTextContent(
          "Sigue fallando.",
        );

        vi.setSystemTime(new Date("2026-11-15T10:06:00.000Z"));
        fireEvent.click(
          screen.getByRole("button", { name: `Reintentar ${etiqueta}` }),
        );

        await waitFor(() => {
          expect(mocks.ejecutarComandoFolio).toHaveBeenCalledTimes(3);
          expect(onSuccess).toHaveBeenCalledTimes(1);
        });

        const identidadInicial = mocks.ejecutarComandoFolio.mock.calls[0][2];
        expect(identidadInicial.deviceCreatedAt).toBe(
          "2026-11-15T10:00:00.000Z",
        );

        for (const call of mocks.ejecutarComandoFolio.mock.calls) {
          expect(call[1]).toEqual({ tipo });
          expect(call[2]).toEqual(identidadInicial);
        }
      } finally {
        vi.useRealTimers();
      }
    },
  );
});

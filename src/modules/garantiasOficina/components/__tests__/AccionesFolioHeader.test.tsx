import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { FakeGarantiasPort } from "../../application/__tests__/fakeGarantiasPort";
import { DomainError } from "../../domain/errors";
import { GarantiasProvider } from "../../presentation/context/GarantiasProvider";
import { renderConGarantias } from "../../test/renderConGarantias";
import { AccionesFolioHeader } from "../AccionesFolioHeader";

const mocks = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}));

function montar(permisos: string[], port = new FakeGarantiasPort()) {
  const onSuccess = vi.fn();
  const vista = renderConGarantias(
    <AccionesFolioHeader
      garantiaId="garantia-1"
      permisos={permisos}
      onSuccess={onSuccess}
    />,
    { port },
  );
  return { ...vista, onSuccess };
}

describe("AccionesFolioHeader", () => {
  beforeEach(() => {
    mocks.toastSuccess.mockReset();
    mocks.toastError.mockReset();
  });

  it("oculta acciones cuando el usuario solo tiene permiso de lectura", () => {
    montar(["garantias:leer"]);
    expect(screen.queryByLabelText("Acciones de folio")).toBeNull();
  });

  it("permite agregar un artículo y notifica onSuccess", async () => {
    const { onSuccess, port } = montar(["garantias:crear"]);

    fireEvent.click(screen.getByRole("button", { name: "Agregar artículo" }));
    fireEvent.change(screen.getByLabelText("Clave del artículo"), {
      target: { value: "ART-900" },
    });
    fireEvent.change(screen.getByLabelText("Descripción del artículo"), {
      target: { value: "Buró lateral" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar artículo" }));

    await waitFor(() => {
      expect(port.agregarArticuloCalls).toHaveLength(1);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    expect(port.agregarArticuloCalls[0].garantiaId).toBe("garantia-1");
    expect(port.agregarArticuloCalls[0].solicitud).toEqual({
      clave: "ART-900",
      description: "Buró lateral",
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Artículo agregado correctamente.",
    );
  });

  it("evita un segundo envío mientras se procesa una operación de folio", async () => {
    let resolver: ((value: unknown) => void) | undefined;
    const port = new FakeGarantiasPort();
    port.ejecutarComandoFolioResponse = () =>
      new Promise((resolve) => {
        resolver = resolve;
      });

    montar(["garantias:actualizar"], port);

    const boton = screen.getByRole("button", { name: "Listo para entrega" });
    fireEvent.click(boton);
    fireEvent.click(boton);

    expect(port.ejecutarComandoFolioCalls).toHaveLength(1);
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
    expect(port.ejecutarComandoFolioCalls).toHaveLength(1);
  });

  it("permite editar justificación y reintentar con la misma clave tras 422 de desvío", async () => {
    const port = new FakeGarantiasPort();
    port.queueError(
      "ejecutarComandoFolio",
      new DomainError(
        "warranty_deviation_justification_required",
        "Falta justificación de desvío.",
      ),
    );

    const { onSuccess } = montar(["garantias:cerrar"], port);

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
      expect(port.ejecutarComandoFolioCalls).toHaveLength(2);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    expect(port.ejecutarComandoFolioCalls[0].comando).toEqual({
      tipo: "cerrar",
    });
    expect(port.ejecutarComandoFolioCalls[1].comando).toEqual({
      tipo: "cerrar",
      justificacion_desvio: "Desvío aprobado por gerencia",
    });
    expect(port.ejecutarComandoFolioCalls[0].identidad.claveIdempotencia).toBe(
      port.ejecutarComandoFolioCalls[1].identidad.claveIdempotencia,
    );
  });

  it("limita a 500 caracteres justificación de desvío y motivo de cancelación", () => {
    montar(["garantias:cerrar"]);

    fireEvent.click(screen.getByRole("button", { name: "Cerrar garantía" }));
    expect(
      (screen.getByLabelText("Justificación de desvío") as HTMLTextAreaElement)
        .maxLength,
    ).toBe(500);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar garantía" }));
    expect(
      (screen.getByLabelText("Motivo de cancelación") as HTMLTextAreaElement)
        .maxLength,
    ).toBe(500);
  });

  it("no reintenta automáticamente ante conflicto HTTP 409", async () => {
    const port = new FakeGarantiasPort();
    port.throwOnNext.ejecutarComandoFolio = new DomainError(
      "http_409",
      "Conflicto de estado.",
    );

    const { onSuccess } = montar(["garantias:cerrar"], port);

    fireEvent.click(screen.getByRole("button", { name: "Cerrar garantía" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cierre" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Conflicto de estado.",
    );

    await new Promise((r) => setTimeout(r, 20));
    expect(port.ejecutarComandoFolioCalls).toHaveLength(1);
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("cambia la clave de idempotencia al descartar o cerrar y reabrir el panel", async () => {
    const port = new FakeGarantiasPort();
    port.queueError(
      "ejecutarComandoFolio",
      new DomainError("http_500", "Error temporal."),
    );

    montar(["garantias:cerrar"], port);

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
      expect(port.ejecutarComandoFolioCalls).toHaveLength(2),
    );
    const clave1 =
      port.ejecutarComandoFolioCalls[0].identidad.claveIdempotencia;
    const clave2 =
      port.ejecutarComandoFolioCalls[1].identidad.claveIdempotencia;
    expect(clave1).not.toBe(clave2);
  });

  it("conserva deviceCreatedAt al reintentar aunque avance el reloj (F3)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
      const port = new FakeGarantiasPort();
      port.queueError(
        "ejecutarComandoFolio",
        new DomainError("http_500", "Error temporal."),
      );

      const { onSuccess } = montar(["garantias:cerrar"], port);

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
        expect(port.ejecutarComandoFolioCalls).toHaveLength(2);
        expect(onSuccess).toHaveBeenCalledTimes(1);
      });

      expect(port.ejecutarComandoFolioCalls[0].identidad.deviceCreatedAt).toBe(
        "2026-11-15T10:00:00.000Z",
      );
      expect(port.ejecutarComandoFolioCalls[1].identidad.deviceCreatedAt).toBe(
        "2026-11-15T10:00:00.000Z",
      );
      expect(
        port.ejecutarComandoFolioCalls[0].identidad.claveIdempotencia,
      ).toBe(port.ejecutarComandoFolioCalls[1].identidad.claveIdempotencia);
    } finally {
      vi.useRealTimers();
    }
  });

  it("oculta Iniciar proceso y Listo para entrega sin garantias:actualizar y los muestra con él", () => {
    const port = new FakeGarantiasPort();
    const { rerender } = renderConGarantias(
      <AccionesFolioHeader
        garantiaId="garantia-1"
        permisos={["garantias:crear", "garantias:cerrar"]}
        onSuccess={vi.fn()}
      />,
      { port },
    );

    expect(
      screen.queryByRole("button", { name: "Iniciar proceso" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Listo para entrega" }),
    ).toBeNull();

    rerender(
      <GarantiasProvider port={port}>
        <AccionesFolioHeader
          garantiaId="garantia-1"
          permisos={["garantias:actualizar"]}
          onSuccess={vi.fn()}
        />
      </GarantiasProvider>,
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
        const port = new FakeGarantiasPort();
        port.queueError(
          "ejecutarComandoFolio",
          new DomainError("http_422", "Error 422."),
          new DomainError("http_422", "Sigue fallando."),
        );

        const { onSuccess } = montar(["garantias:actualizar"], port);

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
          screen.getByRole("button", {
            name: `Reintentar ${etiqueta.toLowerCase()}`,
          }),
        );

        await waitFor(() => {
          expect(port.ejecutarComandoFolioCalls).toHaveLength(3);
          expect(onSuccess).toHaveBeenCalledTimes(1);
        });

        const identidadInicial = port.ejecutarComandoFolioCalls[0].identidad;
        expect(identidadInicial.deviceCreatedAt).toBe(
          "2026-11-15T10:00:00.000Z",
        );

        for (const call of port.ejecutarComandoFolioCalls) {
          expect(call.comando).toEqual({ tipo });
          expect(call.identidad).toEqual(identidadInicial);
        }
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it("conserva Idempotency-Key y deviceCreatedAt al reintentar Cancelar garantía tras 422", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
      const port = new FakeGarantiasPort();
      port.queueError(
        "ejecutarComandoFolio",
        new DomainError("http_422", "Motivo insuficiente."),
      );

      const { onSuccess } = montar(["garantias:cerrar"], port);

      fireEvent.click(screen.getByRole("button", { name: "Cancelar garantía" }));
      fireEvent.change(screen.getByLabelText("Motivo de cancelación"), {
        target: { value: "Cliente ya no requiere garantía" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Confirmar cancelación" }),
      );

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Motivo insuficiente.",
      );

      vi.setSystemTime(new Date("2026-11-15T10:05:00.000Z"));
      fireEvent.click(
        screen.getByRole("button", { name: "Reintentar cancelación" }),
      );

      await waitFor(() => {
        expect(port.ejecutarComandoFolioCalls).toHaveLength(2);
        expect(onSuccess).toHaveBeenCalledTimes(1);
      });

      const identidadInicial = port.ejecutarComandoFolioCalls[0].identidad;
      expect(identidadInicial.deviceCreatedAt).toBe(
        "2026-11-15T10:00:00.000Z",
      );
      expect(port.ejecutarComandoFolioCalls[0].comando).toEqual({
        tipo: "cancelar",
        motivo: "Cliente ya no requiere garantía",
      });
      expect(port.ejecutarComandoFolioCalls[1].comando).toEqual({
        tipo: "cancelar",
        motivo: "Cliente ya no requiere garantía",
      });
      expect(port.ejecutarComandoFolioCalls[1].identidad).toEqual(
        identidadInicial,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("conserva Idempotency-Key y deviceCreatedAt al reintentar Agregar artículo tras 422", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
      const port = new FakeGarantiasPort();
      port.queueError(
        "agregarArticulo",
        new DomainError("http_422", "Artículo duplicado o inválido."),
      );

      const { onSuccess } = montar(["garantias:crear"], port);

      fireEvent.click(screen.getByRole("button", { name: "Agregar artículo" }));
      fireEvent.change(screen.getByLabelText("Clave del artículo"), {
        target: { value: "SILL-200" },
      });
      fireEvent.change(screen.getByLabelText("Descripción del artículo"), {
        target: { value: "Sillón individual" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Guardar artículo" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Artículo duplicado o inválido.",
      );

      vi.setSystemTime(new Date("2026-11-15T10:05:00.000Z"));
      fireEvent.click(
        screen.getByRole("button", { name: "Reintentar agregar artículo" }),
      );

      await waitFor(() => {
        expect(port.agregarArticuloCalls).toHaveLength(2);
        expect(onSuccess).toHaveBeenCalledTimes(1);
      });

      const identidadInicial = port.agregarArticuloCalls[0].identidad;
      expect(identidadInicial.deviceCreatedAt).toBe(
        "2026-11-15T10:00:00.000Z",
      );
      expect(port.agregarArticuloCalls[0].solicitud).toEqual({
        clave: "SILL-200",
        description: "Sillón individual",
      });
      expect(port.agregarArticuloCalls[1].solicitud).toEqual({
        clave: "SILL-200",
        description: "Sillón individual",
      });
      expect(port.agregarArticuloCalls[1].identidad).toEqual(identidadInicial);
    } finally {
      vi.useRealTimers();
    }
  });
});

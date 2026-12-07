import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { FakeGarantiasPort } from "../../application/__tests__/fakeGarantiasPort";
import { DomainError } from "../../domain/errors";
import type { ArticuloGarantia } from "../../domain/garantia";
import { renderConGarantias } from "../../test/renderConGarantias";
import { AccionesArticuloRow } from "../AccionesArticuloRow";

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

const articuloBase: ArticuloGarantia = {
  id: "art-1",
  garantia_id: "gar-1",
  rol: "original",
  clave: "MES-01",
  description: "Mesa de centro",
  etapa: "listo_entrega",
  ubicacion: "taller",
  created_at: "2026-11-13T10:00:00Z",
  updated_at: "2026-11-13T10:00:00Z",
};

describe("AccionesArticuloRow", () => {
  beforeEach(() => {
    mocks.toastSuccess.mockReset();
    mocks.toastError.mockReset();
  });

  it("ofrece avance desde listo_entrega usando únicamente transiciones inventadas del API sin filtrar códigos crudos", async () => {
    const onSuccess = vi.fn();

    const { port } = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        origen="piso"
        articulo={articuloBase}
        transiciones={[
          {
            origen: "piso",
            etapa: "listo_entrega",
            siguientes: ["etapa_inventada_fin"],
          },
        ]}
        permisos={["garantias:actualizar"]}
        onSuccess={onSuccess}
      />,
    );

    expect(screen.queryByText(/etapa_inventada_fin/)).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Avanzar a Otra etapa" }),
    );

    await waitFor(() => {
      expect(port.avanzarArticuloCalls).toHaveLength(1);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    expect(port.avanzarArticuloCalls[0]).toMatchObject({
      garantiaId: "gar-1",
      articuloId: "art-1",
      solicitud: { etapa_destino: "etapa_inventada_fin" },
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Acción registrada.");
  });

  it("abre selector con múltiples transiciones disponibles sin opciones escritas a mano", () => {
    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        origen="cliente"
        articulo={{ ...articuloBase, etapa: "etapa_inv_a" }}
        transiciones={[
          {
            origen: "cliente",
            etapa: "etapa_inv_a",
            siguientes: ["etapa_inv_b", "etapa_inv_c"],
          },
        ]}
        permisos={["garantias:actualizar"]}
        onSuccess={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Avanzar etapa" }));

    const opciones = Array.from(
      screen.getByLabelText("Siguiente etapa").querySelectorAll("option"),
    ).map((o) => o.value);

    expect(opciones).toEqual(["", "etapa_inv_b", "etapa_inv_c"]);
    expect(
      screen.getByRole("button", { name: "Confirmar avance" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cerrar" })).toBeInTheDocument();
  });

  it("no reintenta automáticamente en 409, conserva clave en reintento manual y la cambia al descartar", async () => {
    const port = new FakeGarantiasPort();
    port.queueError(
      "avanzarArticulo",
      new DomainError("http_409", "Conflicto 409."),
      new DomainError("http_500", "Error de red."),
    );

    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        origen="piso"
        articulo={articuloBase}
        transiciones={[
          {
            origen: "piso",
            etapa: "listo_entrega",
            siguientes: ["etapa_inventada_fin"],
          },
        ]}
        permisos={["garantias:actualizar"]}
        onSuccess={vi.fn()}
      />,
      { port },
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Avanzar a Otra etapa" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Conflicto 409.",
    );
    expect(mocks.toastError).toHaveBeenCalledWith("Conflicto 409.");
    await new Promise((r) => setTimeout(r, 20));
    expect(port.avanzarArticuloCalls).toHaveLength(1);

    // Reintento manual conserva la misma clave.
    fireEvent.click(screen.getByRole("button", { name: "Reintentar avance" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Error de red.",
    );
    expect(port.avanzarArticuloCalls).toHaveLength(2);
    const clave1 = port.avanzarArticuloCalls[0].identidad.claveIdempotencia;
    const clave2 = port.avanzarArticuloCalls[1].identidad.claveIdempotencia;
    expect(clave2).toBe(clave1);

    // Descartar y volver a ejecutar genera una clave nueva.
    fireEvent.click(screen.getByRole("button", { name: "Descartar" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Avanzar a Otra etapa" }),
    );

    await waitFor(() => expect(port.avanzarArticuloCalls).toHaveLength(3));
    const clave3 = port.avanzarArticuloCalls[2].identidad.claveIdempotencia;
    expect(clave3).not.toBe(clave2);
  });

  it("exige elegir Rol decisor antes de enviar diagnóstico y usa acciones concretas", async () => {
    const onSuccess = vi.fn();

    const { port } = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        origen="piso"
        articulo={articuloBase}
        transiciones={[]}
        permisos={["garantias:actualizar"]}
        onSuccess={onSuccess}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Diagnóstico" }));
    expect(
      (screen.getByLabelText("Rol decisor") as HTMLSelectElement).value,
    ).toBe("");
    expect(screen.queryByRole("button", { name: "Guardar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancelar" })).toBeNull();

    fireEvent.change(screen.getByLabelText("Ruta"), {
      target: { value: "taller" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar diagnóstico" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Selecciona las opciones requeridas para continuar.",
    );
    expect(port.ejecutarComandoArticuloCalls).toHaveLength(0);

    fireEvent.change(screen.getByLabelText("Rol decisor"), {
      target: { value: "oficina" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar diagnóstico" }),
    );

    await waitFor(() => {
      expect(port.ejecutarComandoArticuloCalls).toHaveLength(1);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    expect(port.ejecutarComandoArticuloCalls[0]).toMatchObject({
      garantiaId: "gar-1",
      articuloId: "art-1",
      comando: { tipo: "diagnostico", ruta: "taller", rol_decisor: "oficina" },
    });
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Acción registrada.");
  });

  it("en el panel de desenlace ofrece únicamente los 3 desenlaces registrables", () => {
    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        origen="piso"
        articulo={articuloBase}
        transiciones={[]}
        permisos={["garantias:autorizar"]}
        onSuccess={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Desenlace" }));

    const opciones = Array.from(
      screen.getByLabelText("Desenlace").querySelectorAll("option"),
    ).map((o) => o.value);

    expect(opciones).toEqual(["", "segunda_mano", "desarmado", "merma"]);
    expect(opciones).not.toContain("reparado");
    expect(opciones).not.toContain("reemplazado");
    expect(opciones).not.toContain("devuelto");
  });

  it("evita doble clic mientras una operación de artículo está en curso", async () => {
    let resolver: ((value: unknown) => void) | undefined;
    const port = new FakeGarantiasPort();
    port.ejecutarComandoArticuloResponse = () =>
      new Promise((resolve) => {
        resolver = resolve;
      });

    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        origen="piso"
        articulo={articuloBase}
        transiciones={[]}
        permisos={["garantias:autorizar"]}
        onSuccess={vi.fn()}
      />,
      { port },
    );

    fireEvent.click(screen.getByRole("button", { name: "Cambio físico" }));
    fireEvent.change(screen.getByLabelText("Rol decisor"), {
      target: { value: "tecnica" },
    });

    const botonEnviar = screen.getByRole("button", {
      name: "Autorizar cambio físico",
    });
    fireEvent.click(botonEnviar);
    fireEvent.click(botonEnviar);

    expect(port.ejecutarComandoArticuloCalls).toHaveLength(1);
    expect(
      (
        screen.getByRole("button", {
          name: "Autorizando...",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    resolver?.({});
    await waitFor(() => {
      expect(mocks.toastSuccess).toHaveBeenCalledWith("Acción registrada.");
    });
    expect(port.ejecutarComandoArticuloCalls).toHaveLength(1);
  });

  it("cierra el panel inline con el botón Cerrar sin enviar operación", () => {
    const { port } = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        origen="piso"
        articulo={articuloBase}
        transiciones={[]}
        permisos={["garantias:autorizar"]}
        onSuccess={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Desenlace" }));
    expect(screen.getByLabelText("Desenlace")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByLabelText("Desenlace")).toBeNull();
    expect(port.ejecutarComandoArticuloCalls).toHaveLength(0);
  });

  it("muestra Cambio físico y Desenlace con permiso garantias:autorizar y los oculta sin él (F5)", () => {
    const vistaConAutorizar = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        origen="piso"
        articulo={articuloBase}
        transiciones={[]}
        permisos={["garantias:autorizar"]}
        onSuccess={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Cambio físico" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Desenlace" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Diagnóstico" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Dictamen" })).toBeNull();

    vistaConAutorizar.unmount();

    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        origen="piso"
        articulo={articuloBase}
        transiciones={[]}
        permisos={["garantias:actualizar"]}
        onSuccess={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Diagnóstico" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Dictamen" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cambio físico" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Desenlace" })).toBeNull();
  });

  it("conserva Idempotency-Key y deviceCreatedAt al reintentar avance directo tras 422", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
      const port = new FakeGarantiasPort();
      port.queueError(
        "avanzarArticulo",
        new DomainError("http_422", "No puede avanzar."),
      );
      const onSuccess = vi.fn();

      renderConGarantias(
        <AccionesArticuloRow
          garantiaId="gar-1"
          origen="piso"
          articulo={articuloBase}
          transiciones={[
            {
              origen: "piso",
              etapa: "listo_entrega",
              siguientes: ["etapa_inventada_fin"],
            },
          ]}
          permisos={["garantias:actualizar"]}
          onSuccess={onSuccess}
        />,
        { port },
      );

      fireEvent.click(
        screen.getByRole("button", { name: "Avanzar a Otra etapa" }),
      );
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "No puede avanzar.",
      );

      vi.setSystemTime(new Date("2026-11-15T10:05:00.000Z"));
      fireEvent.click(
        screen.getByRole("button", { name: "Reintentar avance" }),
      );

      await waitFor(() => {
        expect(port.avanzarArticuloCalls).toHaveLength(2);
        expect(onSuccess).toHaveBeenCalledTimes(1);
      });

      const identidadInicial = port.avanzarArticuloCalls[0].identidad;
      expect(identidadInicial.deviceCreatedAt).toBe(
        "2026-11-15T10:00:00.000Z",
      );
      expect(port.avanzarArticuloCalls[1].identidad).toEqual(identidadInicial);
    } finally {
      vi.useRealTimers();
    }
  });

  it("conserva Idempotency-Key y deviceCreatedAt al reintentar avance múltiple tras 422", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
      const port = new FakeGarantiasPort();
      port.queueError(
        "avanzarArticulo",
        new DomainError("http_422", "Transición rechazada."),
      );
      const onSuccess = vi.fn();

      renderConGarantias(
        <AccionesArticuloRow
          garantiaId="gar-1"
          origen="cliente"
          articulo={{ ...articuloBase, etapa: "etapa_inv_a" }}
          transiciones={[
            {
              origen: "cliente",
              etapa: "etapa_inv_a",
              siguientes: ["etapa_inv_1", "etapa_inv_2"],
            },
          ]}
          permisos={["garantias:actualizar"]}
          onSuccess={onSuccess}
        />,
        { port },
      );

      fireEvent.click(screen.getByRole("button", { name: "Avanzar etapa" }));
      fireEvent.change(screen.getByLabelText("Siguiente etapa"), {
        target: { value: "etapa_inv_2" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Confirmar avance" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Transición rechazada.",
      );

      vi.setSystemTime(new Date("2026-11-15T10:05:00.000Z"));
      fireEvent.click(
        screen.getByRole("button", { name: "Reintentar avance" }),
      );

      await waitFor(() => {
        expect(port.avanzarArticuloCalls).toHaveLength(2);
        expect(onSuccess).toHaveBeenCalledTimes(1);
      });

      const identidadInicial = port.avanzarArticuloCalls[0].identidad;
      expect(identidadInicial.deviceCreatedAt).toBe(
        "2026-11-15T10:00:00.000Z",
      );
      expect(port.avanzarArticuloCalls[1].identidad).toEqual(identidadInicial);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    {
      tipo: "diagnostico",
      boton: "Diagnóstico",
      campoLabel: "Ruta",
      valor: "taller",
      requiereRol: true,
      botonEnviar: "Registrar diagnóstico",
      botonReintentar: "Reintentar diagnóstico",
    },
    {
      tipo: "dictamen",
      boton: "Dictamen",
      campoLabel: "Dictamen",
      valor: "aceptada",
      requiereRol: false,
      botonEnviar: "Registrar dictamen",
      botonReintentar: "Reintentar dictamen",
    },
    {
      tipo: "cambio-fisico",
      boton: "Cambio físico",
      campoLabel: null,
      valor: null,
      requiereRol: true,
      botonEnviar: "Autorizar cambio físico",
      botonReintentar: "Reintentar cambio físico",
    },
    {
      tipo: "desenlace",
      boton: "Desenlace",
      campoLabel: "Desenlace",
      valor: "merma",
      requiereRol: true,
      botonEnviar: "Registrar desenlace",
      botonReintentar: "Reintentar desenlace",
    },
  ] as const)(
    "conserva Idempotency-Key y deviceCreatedAt al reintentar comando $tipo tras 422",
    async ({
      tipo,
      boton,
      campoLabel,
      valor,
      requiereRol,
      botonEnviar,
      botonReintentar,
    }) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      try {
        vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
        const port = new FakeGarantiasPort();
        port.queueError(
          "ejecutarComandoArticulo",
          new DomainError("http_422", "Error 422."),
        );
        const onSuccess = vi.fn();

        renderConGarantias(
          <AccionesArticuloRow
            garantiaId="gar-1"
            origen="piso"
            articulo={articuloBase}
            transiciones={[]}
            permisos={["garantias:actualizar", "garantias:autorizar"]}
            onSuccess={onSuccess}
          />,
          { port },
        );

        fireEvent.click(screen.getByRole("button", { name: boton }));
        if (campoLabel && valor) {
          fireEvent.change(screen.getByLabelText(campoLabel), {
            target: { value: valor },
          });
        }
        if (requiereRol) {
          fireEvent.change(screen.getByLabelText("Rol decisor"), {
            target: { value: "oficina" },
          });
        }
        fireEvent.click(screen.getByRole("button", { name: botonEnviar }));

        expect(await screen.findByRole("alert")).toHaveTextContent("Error 422.");

        vi.setSystemTime(new Date("2026-11-15T10:05:00.000Z"));
        fireEvent.click(screen.getByRole("button", { name: botonReintentar }));

        await waitFor(() => {
          expect(port.ejecutarComandoArticuloCalls).toHaveLength(2);
          expect(onSuccess).toHaveBeenCalledTimes(1);
        });

        const identidadInicial = port.ejecutarComandoArticuloCalls[0].identidad;
        expect(port.ejecutarComandoArticuloCalls[0].comando).toMatchObject({
          tipo,
        });
        expect(identidadInicial.deviceCreatedAt).toBe(
          "2026-11-15T10:00:00.000Z",
        );
        expect(port.ejecutarComandoArticuloCalls[1].identidad).toEqual(
          identidadInicial,
        );
      } finally {
        vi.useRealTimers();
      }
    },
  );
});

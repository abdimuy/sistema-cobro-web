import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DomainError } from "../../domain/errors";
import type { ArticuloGarantia } from "../../domain/garantia";
import { AccionesArticuloRow } from "../AccionesArticuloRow";

const mocks = vi.hoisted(() => ({
  avanzarArticulo: vi.fn(),
  ejecutarComandoArticulo: vi.fn(),
}));

vi.mock("../../presentation/composition/crearGarantiasPort", () => ({
  crearGarantiasPort: () => ({
    avanzarArticulo: mocks.avanzarArticulo,
    ejecutarComandoArticulo: mocks.ejecutarComandoArticulo,
  }),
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
    mocks.avanzarArticulo.mockReset();
    mocks.ejecutarComandoArticulo.mockReset();
  });

  it("ofrece avance desde listo_entrega usando únicamente transiciones inventadas del API", async () => {
    mocks.avanzarArticulo.mockResolvedValueOnce({ ok: true });
    const onSuccess = vi.fn();

    render(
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

    fireEvent.click(
      screen.getByRole("button", { name: "Avanzar a etapa_inventada_fin" }),
    );

    await waitFor(() => {
      expect(mocks.avanzarArticulo).toHaveBeenCalledTimes(1);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    expect(mocks.avanzarArticulo.mock.calls[0].slice(0, 3)).toEqual([
      "gar-1",
      "art-1",
      { etapa_destino: "etapa_inventada_fin" },
    ]);
  });

  it("abre selector con múltiples transiciones disponibles sin opciones escritas a mano", () => {
    render(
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
  });

  it("no reintenta automáticamente en 409, conserva clave en reintento manual y la cambia al descartar", async () => {
    mocks.avanzarArticulo
      .mockRejectedValueOnce(new DomainError("http_409", "Conflicto 409."))
      .mockRejectedValueOnce(new DomainError("http_500", "Error de red."))
      .mockResolvedValueOnce({ ok: true });

    render(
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
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Avanzar a etapa_inventada_fin" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Conflicto 409.",
    );
    await new Promise((r) => setTimeout(r, 20));
    expect(mocks.avanzarArticulo).toHaveBeenCalledTimes(1);

    // Reintento manual conserva la misma clave.
    fireEvent.click(screen.getByRole("button", { name: "Reintentar avance" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Error de red.",
    );
    expect(mocks.avanzarArticulo).toHaveBeenCalledTimes(2);
    const clave1 = mocks.avanzarArticulo.mock.calls[0][3].claveIdempotencia;
    const clave2 = mocks.avanzarArticulo.mock.calls[1][3].claveIdempotencia;
    expect(clave2).toBe(clave1);

    // Descartar y volver a ejecutar genera una clave nueva.
    fireEvent.click(screen.getByRole("button", { name: "Descartar" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Avanzar a etapa_inventada_fin" }),
    );

    await waitFor(() => expect(mocks.avanzarArticulo).toHaveBeenCalledTimes(3));
    const clave3 = mocks.avanzarArticulo.mock.calls[2][3].claveIdempotencia;
    expect(clave3).not.toBe(clave2);
  });

  it("ejecuta comando de artículo inline y notifica onSuccess", async () => {
    mocks.ejecutarComandoArticulo.mockResolvedValueOnce({ ok: true });
    const onSuccess = vi.fn();

    render(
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
    fireEvent.change(screen.getByLabelText("Ruta"), {
      target: { value: "taller" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => {
      expect(mocks.ejecutarComandoArticulo).toHaveBeenCalledTimes(1);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    expect(mocks.ejecutarComandoArticulo.mock.calls[0].slice(0, 3)).toEqual([
      "gar-1",
      "art-1",
      { tipo: "diagnostico", ruta: "taller", rol_decisor: "oficina" },
    ]);
  });

  it("muestra Cambio físico y Desenlace con permiso garantias:autorizar y los oculta sin él (F5)", () => {
    const vistaConAutorizar = render(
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

    render(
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
});

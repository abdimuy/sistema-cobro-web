import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { renderConGarantias } from "../../test/renderConGarantias";
import { makeFakeGarantia } from "../../application/__tests__/fakeGarantiasPort";
import { COLUMNAS_VISIBLES_POR_DEFECTO } from "../columnasBandeja";
import { GarantiasTabla } from "../GarantiasTabla";

const abrirEnVentanaNueva = vi.fn<(ruta: string) => Promise<void>>(async () => {});
vi.mock("@/lib/ventanas", () => ({
  abrirEnVentanaNueva: (ruta: string) => abrirEnVentanaNueva(ruta),
}));

afterEach(() => {
  cleanup();
  abrirEnVentanaNueva.mockClear();
});

function pintar(onAbrirDetalle = vi.fn()) {
  renderConGarantias(
    <GarantiasTabla
      items={[makeFakeGarantia({ id: "g-7", folio: "GA-000007" })]}
      catalogos={null}
      etiqueta={(_cat, cod) => cod}
      columnasVisibles={COLUMNAS_VISIBLES_POR_DEFECTO}
      densidad="normal"
      permisos={["garantias:leer"]}
      seleccionadoId={null}
      onAbrirDetalle={onAbrirDetalle}
      onSolicitarCancelar={vi.fn()}
      tieneMas={false}
      cargandoMas={false}
      errorPaginacion={false}
      onCargarMas={vi.fn()}
    />,
  );
  return { fila: screen.getAllByRole("row")[1], onAbrirDetalle };
}

describe("GarantiasTabla en varias ventanas", () => {
  it("clic normal abre el detalle en la misma ventana", () => {
    const { fila, onAbrirDetalle } = pintar();
    fireEvent.click(fila);
    expect(onAbrirDetalle).toHaveBeenCalledWith("g-7");
    expect(abrirEnVentanaNueva).not.toHaveBeenCalled();
  });

  it("Ctrl+clic abre la garantía en otra ventana con su dirección", () => {
    const { fila, onAbrirDetalle } = pintar();
    fireEvent.click(fila, { ctrlKey: true });
    expect(abrirEnVentanaNueva).toHaveBeenCalledWith("/garantias?garantia=g-7");
    expect(onAbrirDetalle).not.toHaveBeenCalled();
  });
});

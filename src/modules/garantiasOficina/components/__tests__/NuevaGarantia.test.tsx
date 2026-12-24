import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  FakeGarantiasPort,
  makeFakeCatalogosGarantias,
} from "../../application/__tests__/fakeGarantiasPort";
import { DomainError } from "../../domain/errors";
import type { VentasDeClienteGarantia } from "../../domain/garantia";
import { renderConGarantias } from "../../test/renderConGarantias";
import { GarantiasOficinaScreen } from "../GarantiasOficinaScreen";
import { NuevaGarantiaDialog } from "../NuevaGarantiaDialog";

const mocks = vi.hoisted(() => ({ ok: vi.fn(), fail: vi.fn() }));
vi.mock("sonner", () => ({
  toast: { success: mocks.ok, error: mocks.fail },
}));

// El buscador real consulta el padrón por HTTP; aquí basta con elegir uno.
vi.mock("@/modules/ventasLocales", () => ({
  UnderlineTab: () => null,
  SeleccionarClienteMicrosipCombobox: ({
    onChange,
  }: {
    onChange: (id: number | null, nombre?: string) => void;
  }) => (
    <button type="button" onClick={() => onChange(15, "Ana Pérez")}>
      Elegir cliente
    </button>
  ),
}));

const ventas: VentasDeClienteGarantia = {
  cliente_id: 15,
  cliente_nombre: "Ana Pérez",
  requiere_calle: false,
  ventas: [
    {
      venta_id: 100,
      folio: "V-100",
      fecha: "2026-03-01",
      estado_cuenta: { codigo: "liquidada", etiqueta: "Liquidada" },
      vigencia_hasta: "2027-03-01",
      garantia_vigente: true,
      articulos: [
        { articulo_id: 1, clave: "SALA-TOS", nombre: "Sala Toscana", unidades: "1" },
        { articulo_id: 2, nombre: "Mesa de centro", unidades: "1" },
      ],
    },
    {
      venta_id: 200,
      folio: "V-200",
      fecha: "2026-04-01",
      estado_cuenta: { codigo: "saldo_pendiente", etiqueta: "Saldo pendiente" },
      vigencia_hasta: "2027-04-01",
      garantia_vigente: true,
      articulos: [{ articulo_id: 3, nombre: "Lavadora", unidades: "1" }],
      garantia_abierta: { id: "g-otra", folio: "GA-002781" },
    },
  ],
};

function montar(
  port: FakeGarantiasPort,
  { puedeCliente = true }: { puedeCliente?: boolean } = {},
) {
  const onCreada = vi.fn();
  const onVerGarantia = vi.fn();
  const onOpenChange = vi.fn();
  renderConGarantias(
    <NuevaGarantiaDialog
      open
      puedeCliente={puedeCliente}
      onOpenChange={onOpenChange}
      onCreada={onCreada}
      onVerGarantia={onVerGarantia}
    />,
    { port, catalogos: makeFakeCatalogosGarantias() },
  );
  return { onCreada, onVerGarantia, onOpenChange };
}

describe("Nueva garantía", () => {
  beforeEach(() => {
    mocks.ok.mockReset();
    mocks.fail.mockReset();
  });
  afterEach(() => cleanup());

  it("mueble de un cliente: la venta con garantía abierta no se elige y enlaza a la suya", async () => {
    const user = userEvent.setup();
    const port = new FakeGarantiasPort();
    port.listarVentasClienteResponse = ventas;
    const { onVerGarantia, onOpenChange } = montar(port);

    await user.click(screen.getByRole("radio", { name: "Mueble de un cliente" }));
    await user.click(screen.getByRole("button", { name: "Elegir cliente" }));

    const ocupada = await screen.findByRole("radio", { name: "Venta V-200" });
    expect(ocupada).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Ya tiene garantía GA-002781")).toBeInTheDocument();
    // Control positivo: la libre sí es un botón habilitado.
    expect(screen.getByRole("radio", { name: "Venta V-100" })).toBeEnabled();

    await user.click(ocupada);
    expect(screen.queryByText("¿Qué artículos?")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Ver garantía" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onVerGarantia).toHaveBeenCalledWith("g-otra");
    expect(port.abrirGarantiaCalls).toHaveLength(0);
  });

  it("mueble de un cliente: manda cliente, venta y falla; luego cada artículo elegido", async () => {
    const user = userEvent.setup();
    const port = new FakeGarantiasPort();
    port.listarVentasClienteResponse = ventas;
    port.abrirGarantiaResponse = { id: "gar-nueva", folio: "GA-000901" };
    const { onCreada } = montar(port);

    await user.click(screen.getByRole("radio", { name: "Mueble de un cliente" }));
    await user.click(screen.getByRole("button", { name: "Elegir cliente" }));
    await user.click(await screen.findByRole("radio", { name: "Venta V-100" }));
    expect(port.listarVentasClienteCalls[0].clienteId).toBe(15);

    const abrir = screen.getByRole("button", { name: "Abrir garantía" });
    expect(abrir).toBeDisabled();

    await user.click(screen.getByRole("checkbox", { name: /Sala Toscana/ }));
    await user.type(
      screen.getByRole("textbox", { name: "¿Qué le pasó?" }),
      "  Costura abierta en el respaldo ",
    );
    expect(abrir).toBeEnabled();
    await user.click(abrir);

    await waitFor(() => expect(onCreada).toHaveBeenCalledWith("gar-nueva"));
    expect(port.abrirGarantiaCalls).toHaveLength(1);
    expect(port.abrirGarantiaCalls[0].solicitud).toEqual({
      origen: "cliente",
      cliente_id: 15,
      venta_id: 100,
      description: "Costura abierta en el respaldo",
    });
    expect(port.agregarArticuloCalls.map((c) => [c.garantiaId, c.solicitud])).toEqual([
      ["gar-nueva", { articulo_id: 1, clave: "SALA-TOS", description: "Sala Toscana" }],
    ]);
    expect(mocks.ok).toHaveBeenCalledWith("Garantía GA-000901 abierta.");
  });

  it("cliente sin calle en Microsip: la pide y la manda", async () => {
    const user = userEvent.setup();
    const port = new FakeGarantiasPort();
    port.listarVentasClienteResponse = { ...ventas, requiere_calle: true };
    montar(port);

    await user.click(screen.getByRole("radio", { name: "Mueble de un cliente" }));
    await user.click(screen.getByRole("button", { name: "Elegir cliente" }));
    await user.click(await screen.findByRole("radio", { name: "Venta V-100" }));
    await user.click(screen.getByRole("checkbox", { name: /Mesa de centro/ }));
    await user.type(screen.getByRole("textbox", { name: "¿Qué le pasó?" }), "Pata rota");

    const abrir = screen.getByRole("button", { name: "Abrir garantía" });
    expect(abrir).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: "Calle del cliente" }), "Av. Reforma");
    await user.click(abrir);

    await waitFor(() => expect(port.abrirGarantiaCalls).toHaveLength(1));
    expect(port.abrirGarantiaCalls[0].solicitud).toEqual({
      origen: "cliente",
      cliente_id: 15,
      venta_id: 100,
      description: "Pata rota",
      calle: "Av. Reforma",
    });
    await waitFor(() =>
      expect(port.agregarArticuloCalls[0]?.solicitud).toEqual({
        articulo_id: 2,
        clave: "",
        description: "Mesa de centro",
      }),
    );
  });

  it("mueble de la tienda: sin cliente ni venta; clave y mueble van en el artículo", async () => {
    const user = userEvent.setup();
    const port = new FakeGarantiasPort();
    port.abrirGarantiaResponse = { id: "gar-piso", folio: "GA-000902" };
    const { onCreada } = montar(port);

    await user.click(screen.getByRole("radio", { name: "Mueble de la tienda" }));
    await user.type(screen.getByRole("textbox", { name: "Clave del artículo" }), "COM-12");
    await user.type(screen.getByRole("textbox", { name: "Mueble" }), "Comedor 6 sillas");
    await user.type(screen.getByRole("textbox", { name: "¿Qué le pasó?" }), "Llegó rayado");
    await user.click(screen.getByRole("button", { name: "Abrir garantía" }));

    await waitFor(() => expect(onCreada).toHaveBeenCalledWith("gar-piso"));
    expect(port.listarVentasClienteCalls).toHaveLength(0);
    expect(port.abrirGarantiaCalls[0].solicitud).toEqual({
      origen: "piso",
      description: "Llegó rayado",
    });
    expect(port.agregarArticuloCalls[0].solicitud).toEqual({
      clave: "COM-12",
      description: "Comedor 6 sillas",
    });
  });

  it("409 de venta con garantía abierta: mensaje claro, recarga y no navega", async () => {
    const user = userEvent.setup();
    const port = new FakeGarantiasPort();
    port.listarVentasClienteResponse = ventas;
    port.queueError(
      "abrirGarantia",
      new DomainError(
        "warranty_sale_has_open_folio",
        "la venta ya tiene abierta la garantía GA-002790",
      ),
    );
    const { onCreada } = montar(port);

    await user.click(screen.getByRole("radio", { name: "Mueble de un cliente" }));
    await user.click(screen.getByRole("button", { name: "Elegir cliente" }));
    await user.click(await screen.findByRole("radio", { name: "Venta V-100" }));
    await user.click(screen.getByRole("checkbox", { name: /Sala Toscana/ }));
    await user.type(screen.getByRole("textbox", { name: "¿Qué le pasó?" }), "Falla");
    await user.click(screen.getByRole("button", { name: "Abrir garantía" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "La venta ya tiene abierta la garantía GA-002790",
    );
    await waitFor(() => expect(port.listarVentasClienteCalls).toHaveLength(2));
    expect(onCreada).not.toHaveBeenCalled();
    expect(port.agregarArticuloCalls).toHaveLength(0);
  });

  it("reintento tras error de red reutiliza la misma clave de idempotencia", async () => {
    const user = userEvent.setup();
    const port = new FakeGarantiasPort();
    port.queueError(
      "abrirGarantia",
      new DomainError("network_error", "No hay conexión con el servidor."),
    );
    const { onCreada } = montar(port);

    await user.click(screen.getByRole("radio", { name: "Mueble de la tienda" }));
    await user.type(screen.getByRole("textbox", { name: "Clave del artículo" }), "COM-12");
    await user.type(screen.getByRole("textbox", { name: "Mueble" }), "Comedor");
    await user.type(screen.getByRole("textbox", { name: "¿Qué le pasó?" }), "Rayado");
    await user.click(screen.getByRole("button", { name: "Abrir garantía" }));
    await screen.findByRole("alert");
    await user.click(screen.getByRole("button", { name: "Abrir garantía" }));

    await waitFor(() => expect(onCreada).toHaveBeenCalled());
    expect(port.abrirGarantiaCalls).toHaveLength(2);
    expect(port.abrirGarantiaCalls[1].identidad.claveIdempotencia).toBe(
      port.abrirGarantiaCalls[0].identidad.claveIdempotencia,
    );
  });

  it("sin clientes:leer sólo se ofrece el mueble de la tienda", () => {
    montar(new FakeGarantiasPort(), { puedeCliente: false });
    expect(screen.getByRole("radio", { name: /Mueble de un cliente/ })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Mueble de la tienda" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it.each([
    [["garantias:leer", "garantias:crear"], true],
    [["garantias:leer"], false],
  ])("botón Nueva garantía con permisos %j: %s", async (permisos, visible) => {
    const port = new FakeGarantiasPort();
    port.obtenerPermisosResponse = permisos;
    renderConGarantias(<GarantiasOficinaScreen />, {
      port,
      catalogos: makeFakeCatalogosGarantias(),
    });
    await screen.findByRole("heading", { name: "Garantías" });
    expect(screen.queryByRole("button", { name: "Nueva garantía" }) !== null).toBe(
      visible,
    );
  });
});

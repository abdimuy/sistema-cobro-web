import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  FakeGarantiasPort,
  makeFakeCatalogosGarantias,
  makeFakeDetalleGarantia,
  makeFakeGarantia,
} from "../../application/__tests__/fakeGarantiasPort";
import { DomainError } from "../../domain/errors";
import type { VentasDeClienteGarantia } from "../../domain/garantia";
import { GarantiasProvider } from "../../presentation/context/GarantiasProvider";
import { GarantiaAuditoriaTab } from "../GarantiaAuditoriaTab";
import { GarantiaDetalleModal } from "../GarantiaDetalleModal";
import { GarantiasTabla } from "../GarantiasTabla";
import { makeFakeAuditoriaEntrega } from "../../application/__tests__/fakeGarantiasPort";

const mocks = vi.hoisted(() => ({ ok: vi.fn(), fail: vi.fn() }));
vi.mock("sonner", () => ({
  toast: { success: mocks.ok, error: mocks.fail },
}));

const catalogos = makeFakeCatalogosGarantias();

const ventas: VentasDeClienteGarantia = {
  cliente_id: 15,
  cliente_nombre: "Ana Pérez",
  ventas: [
    {
      venta_id: 100,
      folio: "V-100",
      fecha: "2026-03-01",
      estado_cuenta: { codigo: "liquidada", etiqueta: "Liquidada" },
      vigencia_hasta: "2027-03-01",
      garantia_vigente: true,
      articulos: [{ articulo_id: 1, nombre: "Sala", unidades: "1" }],
    },
    {
      venta_id: 300,
      folio: "V-300",
      fecha: "2026-05-01",
      estado_cuenta: { codigo: "liquidada", etiqueta: "Liquidada" },
      vigencia_hasta: "2027-05-01",
      garantia_vigente: true,
      articulos: [],
    },
    {
      venta_id: 200,
      folio: "V-200",
      fecha: "2026-04-01",
      estado_cuenta: { codigo: "saldo_pendiente", etiqueta: "Saldo pendiente" },
      vigencia_hasta: "2027-04-01",
      garantia_vigente: true,
      articulos: [],
      garantia_abierta: { id: "g-otro", folio: "G-777" },
    },
  ],
};

const folioPorVincular = makeFakeGarantia({
  id: "gar-pv",
  folio: "GA-500",
  venta_por_vincular: true,
  venta_folio_capturado: "X-55",
  acciones_disponibles: [
    { accion: "vincular_venta", etiqueta: "Vincular venta" },
  ],
});

function montar(
  port: FakeGarantiasPort,
  permisos: string[],
  onSuccess = vi.fn(),
) {
  render(
    <GarantiasProvider port={port} catalogosIniciales={catalogos}>
      <GarantiaDetalleModal
        garantiaId="gar-pv"
        revision={0}
        permisos={permisos}
        onClose={vi.fn()}
        onSuccess={onSuccess}
      />
    </GarantiasProvider>,
  );
  return onSuccess;
}

function puertoConFolio(garantia = folioPorVincular) {
  const port = new FakeGarantiasPort();
  port.obtenerResponse = makeFakeDetalleGarantia({ garantia });
  port.listarVentasClienteResponse = ventas;
  return port;
}

describe("Venta por vincular (UI)", () => {
  beforeEach(() => {
    mocks.ok.mockReset();
    mocks.fail.mockReset();
  });
  afterEach(() => cleanup());

  it("detalle: badge y Folio capturado; nulos no rompen", async () => {
    montar(puertoConFolio(), ["garantias:leer"]);
    expect(await screen.findByText("Venta por vincular")).toBeInTheDocument();
    expect(screen.getByText("Venta capturada: X-55")).toBeInTheDocument();
    expect(screen.queryByText("Vigencia")).toBeNull();
    expect(screen.queryByText("Cuenta")).toBeNull();
  });

  it("detalle de folio normal: sin badge ni Folio capturado", async () => {
    montar(
      puertoConFolio(makeFakeGarantia({ id: "gar-pv", folio: "GA-1" })),
      ["garantias:leer"],
    );
    await screen.findByTitle("Copiar número de garantía");
    expect(screen.queryByText("Venta por vincular")).toBeNull();
    expect(screen.queryByText(/Venta capturada/)).toBeNull();
  });

  it("bandeja: badge sólo en folios por vincular", () => {
    render(
      <GarantiasProvider port={new FakeGarantiasPort()} catalogosIniciales={catalogos}>
        <GarantiasTabla
          items={[
            folioPorVincular,
            makeFakeGarantia({ id: "g2", folio: "G-2" }),
          ]}
          catalogos={catalogos}
          etiqueta={(_c, cod) => cod}
          columnasVisibles={["cliente", "folio"]}
          densidad="normal"
          permisos={["garantias:leer"]}
          seleccionadoId={null}
          onAbrirDetalle={vi.fn()}
          onSolicitarCancelar={vi.fn()}
          tieneMas={false}
          cargandoMas={false}
          errorPaginacion={false}
          onCargarMas={vi.fn()}
        />
      </GarantiasProvider>,
    );
    expect(screen.getAllByText("Venta por vincular")).toHaveLength(1);
  });

  it.each([
    ["con acción y permisos", true, ["garantias:leer", "garantias:crear", "clientes:leer"], true],
    ["con acción sin permiso", true, ["garantias:leer"], false],
    ["con acción, sin clientes:leer", true, ["garantias:leer", "garantias:crear"], false],
    ["con acción, sin garantias:crear", true, ["garantias:leer", "clientes:leer"], false],
    ["sin acción con permiso", false, ["garantias:leer", "garantias:crear", "clientes:leer"], false],
  ])("botón Vincular venta: %s", async (_n, conAccion, permisos, visible) => {
    const g = makeFakeGarantia({
      id: "gar-pv",
      folio: "GA-500",
      venta_por_vincular: true,
      acciones_disponibles: conAccion
        ? [{ accion: "vincular_venta", etiqueta: "Vincular venta" }]
        : [],
    });
    montar(puertoConFolio(g), permisos);
    await screen.findByText("GA-500");
    const boton = screen.queryByRole("button", { name: "Vincular venta" });
    expect(Boolean(boton)).toBe(visible);
  });

  it("picker: deshabilita ventas con garantía abierta; confirmar envía payload y refresca", async () => {
    const user = userEvent.setup();
    const port = puertoConFolio();
    const onSuccess = montar(port, ["garantias:leer", "garantias:crear", "clientes:leer"]);

    await user.click(await screen.findByRole("button", { name: "Vincular venta" }));
    const libre = await screen.findByRole("radio", { name: "Venta V-100" });
    const ocupada = screen.getByRole("radio", { name: "Venta V-200" });
    expect(port.listarVentasClienteCalls[0].clienteId).toBe(15);
    expect(ocupada).toBeDisabled();
    expect(screen.getByText(/Ya tiene garantía abierta: G-777/)).toBeInTheDocument();

    const confirmar = screen.getByRole("button", { name: "Vincular" });
    expect(confirmar).toBeDisabled();
    await user.click(libre);
    await user.click(confirmar);

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(port.ejecutarComandoFolioCalls).toHaveLength(1);
    const llamada = port.ejecutarComandoFolioCalls[0];
    expect(llamada.garantiaId).toBe("gar-pv");
    expect(llamada.comando).toEqual({ tipo: "vincular-venta", venta_id: 100 });
    expect(llamada.identidad.claveIdempotencia).toMatch(/^[0-9a-f-]{36}$/);
    expect(llamada.identidad.deviceCreatedAt).toMatch(/Z$/);
  });

  it.each([
    ["warranty_sale_already_linked", "Esta garantía ya tiene una venta vinculada."],
    ["warranty_sale_not_of_client", "La venta no pertenece a este cliente."],
  ])("error %s: no refresca (salvo ya vinculada) y reintento con otra venta usa otra clave", async (codigo, mensaje) => {
    const user = userEvent.setup();
    const port = puertoConFolio();
    port.queueError("ejecutarComandoFolio", new DomainError(codigo, mensaje));
    const onSuccess = montar(port, ["garantias:leer", "garantias:crear", "clientes:leer"]);

    await user.click(await screen.findByRole("button", { name: "Vincular venta" }));
    await user.click(await screen.findByRole("radio", { name: "Venta V-100" }));
    await user.click(screen.getByRole("button", { name: "Vincular" }));

    if (codigo === "warranty_sale_already_linked") {
      // Ya vinculada: cierra el diálogo y recarga.
      await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
      expect(screen.queryByRole("radio", { name: "Venta V-100" })).toBeNull();
      return;
    }
    expect(await screen.findByRole("alert")).toHaveTextContent(mensaje);
    expect(onSuccess).not.toHaveBeenCalled();

    // Misma venta: misma clave. Otra venta: clave distinta.
    await user.click(screen.getByRole("button", { name: "Vincular" }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(port.ejecutarComandoFolioCalls[1].identidad.claveIdempotencia).toBe(
      port.ejecutarComandoFolioCalls[0].identidad.claveIdempotencia,
    );
  });

  it("error de V-100 y se elige otra venta libre: la clave de idempotencia cambia", async () => {
    const user = userEvent.setup();
    const port = puertoConFolio();
    port.queueError(
      "ejecutarComandoFolio",
      new DomainError("warranty_sale_not_of_client", "x"),
    );
    montar(port, ["garantias:leer", "garantias:crear", "clientes:leer"]);

    await user.click(await screen.findByRole("button", { name: "Vincular venta" }));
    await user.click(await screen.findByRole("radio", { name: "Venta V-100" }));
    await user.click(screen.getByRole("button", { name: "Vincular" }));
    await screen.findByRole("alert");
    await user.click(screen.getByRole("radio", { name: "Venta V-300" }));
    await user.click(screen.getByRole("button", { name: "Vincular" }));

    await waitFor(() => expect(port.ejecutarComandoFolioCalls).toHaveLength(2));
    const [a, b] = port.ejecutarComandoFolioCalls;
    expect(b.comando).toEqual({ tipo: "vincular-venta", venta_id: 300 });
    expect(b.identidad.claveIdempotencia).not.toBe(a.identidad.claveIdempotencia);
  });

  it("warranty_sale_already_linked cierra el diálogo y llama onSuccess", async () => {
    const user = userEvent.setup();
    const port = puertoConFolio();
    port.queueError(
      "ejecutarComandoFolio",
      new DomainError("warranty_sale_already_linked", "ya"),
    );
    const onSuccess = montar(port, ["garantias:leer", "garantias:crear", "clientes:leer"]);
    await user.click(await screen.findByRole("button", { name: "Vincular venta" }));
    await user.click(await screen.findByRole("radio", { name: "Venta V-100" }));
    await user.click(screen.getByRole("button", { name: "Vincular" }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("dialog", { name: /Vincular venta/ })).toBeNull();
  });

  it("warranty_sale_has_open_folio mantiene el diálogo, recarga ventas y la deja ocupada", async () => {
    const user = userEvent.setup();
    const port = puertoConFolio();
    port.queueError(
      "ejecutarComandoFolio",
      new DomainError("warranty_sale_has_open_folio", "la venta ya tiene abierta la garantía G-123"),
    );
    const onSuccess = montar(port, ["garantias:leer", "garantias:crear", "clientes:leer"]);
    await user.click(await screen.findByRole("button", { name: "Vincular venta" }));
    await user.click(await screen.findByRole("radio", { name: "Venta V-100" }));

    // La recarga ya trae V-100 ocupada.
    port.listarVentasClienteResponse = {
      ...ventas,
      ventas: ventas.ventas.map((v) =>
        v.venta_id === 100
          ? { ...v, garantia_abierta: { id: "g-x", folio: "G-123" } }
          : v,
      ),
    };
    await user.click(screen.getByRole("button", { name: "Vincular" }));

    await waitFor(() => expect(port.listarVentasClienteCalls).toHaveLength(2));
    await waitFor(() =>
      expect(screen.getByRole("radio", { name: "Venta V-100" })).toBeDisabled(),
    );
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "la venta ya tiene abierta la garantía G-123",
    );
  });

  it("folio con venta: vigencia y cuenta sí se pintan (control positivo)", async () => {
    montar(
      puertoConFolio(
        makeFakeGarantia({
          id: "gar-pv",
          folio: "GA-9",
          venta_id: 100,
          estado_cuenta: "liquidada",
          vigencia_hasta: "2027-03-01",
        }),
      ),
      ["garantias:leer"],
    );
    expect(await screen.findByText("Vigencia")).toBeInTheDocument();
    expect(screen.getByText("Cuenta")).toBeInTheDocument();
    expect(screen.getByText("Liquidada")).toBeInTheDocument();
  });

  it("con folio capturado: prellena la búsqueda y busca solo al abrir", async () => {
    const user = userEvent.setup();
    const port = puertoConFolio();
    montar(port, ["garantias:leer", "garantias:crear", "clientes:leer"]);
    await user.click(await screen.findByRole("button", { name: "Vincular venta" }));
    const campo = await screen.findByRole("textbox", { name: "Buscar venta" });
    expect(campo).toHaveValue("X-55");
    await screen.findByRole("radio", { name: "Venta V-100" });
    expect(port.listarVentasClienteCalls).toHaveLength(1);
    expect(port.listarVentasClienteCalls[0].folio).toBe("X-55");
  });

  it("sin folio capturado: lista reciente; búsqueda manual consulta con el folio y vaciar vuelve a la lista", async () => {
    const user = userEvent.setup();
    const port = puertoConFolio(
      makeFakeGarantia({
        id: "gar-pv",
        folio: "GA-500",
        venta_por_vincular: true,
        acciones_disponibles: [{ accion: "vincular_venta", etiqueta: "Vincular venta" }],
      }),
    );
    montar(port, ["garantias:leer", "garantias:crear", "clientes:leer"]);
    await user.click(await screen.findByRole("button", { name: "Vincular venta" }));
    const campo = await screen.findByRole("textbox", { name: "Buscar venta" });
    expect(campo).toHaveValue("");
    await screen.findByRole("radio", { name: "Venta V-100" });
    expect(port.listarVentasClienteCalls[0].folio).toBeUndefined();

    await user.type(campo, "V-100");
    await user.click(screen.getByRole("button", { name: "Buscar" }));
    await waitFor(() => expect(port.listarVentasClienteCalls).toHaveLength(2));
    expect(port.listarVentasClienteCalls[1].folio).toBe("V-100");

    await user.clear(campo);
    await user.click(screen.getByRole("button", { name: "Buscar" }));
    await waitFor(() => expect(port.listarVentasClienteCalls).toHaveLength(3));
    expect(port.listarVentasClienteCalls[2].folio).toBeUndefined();
  });

  it("búsqueda sin resultado muestra el aviso; la venta con garantía abierta sigue deshabilitada", async () => {
    const user = userEvent.setup();
    const port = puertoConFolio();
    port.listarVentasClienteResponse = { ...ventas, ventas: [] };
    montar(port, ["garantias:leer", "garantias:crear", "clientes:leer"]);
    await user.click(await screen.findByRole("button", { name: "Vincular venta" }));
    expect(
      await screen.findByText("No se encontró esa venta del cliente"),
    ).toBeInTheDocument();

    port.listarVentasClienteResponse = {
      ...ventas,
      ventas: [ventas.ventas.find((v) => v.venta_id === 200)!],
    };
    await user.click(screen.getByRole("button", { name: "Buscar" }));
    expect(await screen.findByRole("radio", { name: "Venta V-200" })).toBeDisabled();
  });
});

describe("Auditoría: distancia redondeada", () => {
  afterEach(() => cleanup());

  it("767.2449938474358 se muestra como 767 m", () => {
    render(
      <GarantiasProvider port={new FakeGarantiasPort()} catalogosIniciales={catalogos}>
        <GarantiaAuditoriaTab
          garantia={makeFakeGarantia({ estado: "entregado" })}
          eventos={[]}
          auditoriaEntrega={makeFakeAuditoriaEntrega({
            distancia_m: 767.2449938474358,
          })}
          permisos={["garantias:leer"]}
          etiqueta={(_c, codigo) => codigo}
          domicilio={null}
          onSuccess={vi.fn()}
        />
      </GarantiasProvider>,
    );
    expect(screen.getByText(/Distancia de entrega: 767 m/)).toBeInTheDocument();
    expect(screen.queryByText(/767\.24/)).toBeNull();
  });
});

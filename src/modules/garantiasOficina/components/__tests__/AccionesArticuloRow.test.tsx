import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  FakeGarantiasPort,
  makeFakeCatalogosGarantias,
} from "../../application/__tests__/fakeGarantiasPort";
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
  acciones_disponibles: [],
};

function seleccionarOpcion(label: string, opcionLabel: string) {
  fireEvent.click(screen.getByRole("combobox", { name: label }));
  fireEvent.click(screen.getByRole("option", { name: opcionLabel }));
}

function ultimoBoton(nombre: string): HTMLElement {
  const botones = screen.getAllByRole("button", { name: nombre });
  return botones[botones.length - 1];
}

async function abrirComandoArticulo(
  user: ReturnType<typeof userEvent.setup>,
  botonPrincipal: string,
  itemMenu: string,
) {
  const directo = screen.queryByRole("button", { name: botonPrincipal });
  if (directo) {
    await user.click(directo);
    return;
  }
  await user.click(screen.getByRole("button", { name: "Más acciones" }));
  await user.click(screen.getByRole("menuitem", { name: itemMenu }));
}

describe("AccionesArticuloRow", () => {
  beforeEach(() => {
    mocks.toastSuccess.mockReset();
    mocks.toastError.mockReset();
  });

  it("toma la acción principal exclusivamente desde articulo.siguiente_paso y oculta acciones en artículos cerrados", async () => {
    const onSuccess = vi.fn();

    const { port, unmount } = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          siguiente_paso: {
            accion: "avanzar_articulo",
            etiqueta: "Avanzar a etapa inventada",
            articulo_id: "art-1",
            etapa_destino: "etapa_inventada_fin",
          },
        }}
        permisos={["garantias:actualizar"]}
        onSuccess={onSuccess}
      />,
      { catalogos: makeFakeCatalogosGarantias() },
    );

    expect(screen.queryByText(/etapa_inventada_fin/)).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Avanzar a etapa inventada" }),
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

    unmount();

    // Un artículo cerrado nunca ofrece diagnóstico ni Más acciones (evita 422 por etapa terminal).
    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          cerrado_en: "2026-12-01T12:00:00Z",
        }}
        permisos={["garantias:actualizar", "garantias:autorizar"]}
        onSuccess={vi.fn()}
      />,
      { catalogos: makeFakeCatalogosGarantias() },
    );

    expect(screen.queryByRole("button")).toBeNull();
  });

  it("arma el menú Más acciones desde acciones_disponibles (con etiqueta del servidor, permisos y oculto si queda vacío)", async () => {
    const user = userEvent.setup();
    const catalogos = makeFakeCatalogosGarantias();
    const { unmount, port } = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          etapa: "en_revision",
          siguiente_paso: {
            accion: "avanzar_articulo",
            etiqueta: "Enviar a proveedor",
            articulo_id: "art-1",
            etapa_destino: "enviado_proveedor",
          },
          acciones_disponibles: [
            {
              accion: "avanzar_articulo",
              etiqueta: "Enviar a proveedor",
              etapa_destino: "enviado_proveedor",
            },
            {
              accion: "avanzar_articulo",
              etiqueta: "Recibir dictamen",
              etapa_destino: "dictamen_recibido",
            },
            {
              accion: "registrar_diagnostico",
              etiqueta: "Diagnóstico servidor",
            },
            {
              accion: "cambio_fisico",
              etiqueta: "Cambio físico servidor",
            },
            {
              accion: "mover_articulo",
              etiqueta: "Mover de ubicación",
            },
            {
              accion: "accion_futura",
              etiqueta: "Acción futura desconocida",
            },
          ],
        }}
        permisos={["garantias:actualizar"]}
        onSuccess={vi.fn()}
      />,
      { catalogos },
    );

    expect(
      screen.getByRole("button", { name: "Enviar a proveedor" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Más acciones" }));
    // No duplica la acción ya mostrada en el botón principal.
    expect(
      screen.queryByRole("menuitem", { name: "Enviar a proveedor" }),
    ).toBeNull();
    // Oculta acciones sin permiso (garantias:autorizar) o desconocidas.
    expect(
      screen.queryByRole("menuitem", { name: "Cambio físico servidor" }),
    ).toBeNull();
    expect(
      screen.queryByRole("menuitem", { name: "Acción futura desconocida" }),
    ).toBeNull();
    // Muestra únicamente las acciones permitidas con su etiqueta del servidor.
    expect(
      screen.getByRole("menuitem", { name: "Diagnóstico servidor" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Mover de ubicación" }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("menuitem", { name: "Recibir dictamen" }),
    );
    await waitFor(() => {
      expect(port.avanzarArticuloCalls).toHaveLength(1);
    });
    expect(port.avanzarArticuloCalls[0].solicitud).toEqual({
      etapa_destino: "dictamen_recibido",
    });

    unmount();

    // Si acciones_disponibles viene vacío (folio cerrado o sin acciones), oculta "Más acciones".
    const segunda = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          etapa: "entregado",
          ubicacion: "entregado",
          acciones_disponibles: [],
        }}
        permisos={["garantias:actualizar", "garantias:autorizar", "garantias:crear"]}
        onSuccess={vi.fn()}
        onAgregarArticulo={vi.fn()}
      />,
      { catalogos },
    );
    expect(screen.queryByRole("button", { name: "Más acciones" })).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();

    segunda.unmount();

    // Si solo trae acciones no soportadas o sin permiso, también se oculta.
    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          etapa: "entregado",
          acciones_disponibles: [
            { accion: "no_devuelto", etiqueta: "Marcar no devuelto" },
            { accion: "accion_futura", etiqueta: "Acción futura desconocida" },
          ],
        }}
        permisos={["garantias:actualizar"]}
        onSuccess={vi.fn()}
      />,
      { catalogos },
    );
    expect(screen.queryByRole("button", { name: "Más acciones" })).toBeNull();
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
        articulo={{
          ...articuloBase,
          siguiente_paso: {
            accion: "avanzar_articulo",
            etiqueta: "Avanzar a Otra etapa",
            articulo_id: "art-1",
            etapa_destino: "etapa_inventada_fin",
          },
        }}
        permisos={["garantias:actualizar"]}
        onSuccess={vi.fn()}
      />,
      { port, catalogos: makeFakeCatalogosGarantias() },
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

  it("exige elegir Quién decide antes de enviar diagnóstico y usa acciones concretas", async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();

    const { port } = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          etapa: "en_revision",
          siguiente_paso: {
            accion: "registrar_diagnostico",
            etiqueta: "Registrar diagnóstico",
            articulo_id: "art-1",
          },
        }}
        permisos={["garantias:actualizar"]}
        onSuccess={onSuccess}
      />,
      { catalogos: makeFakeCatalogosGarantias() },
    );

    await user.click(
      screen.getByRole("button", { name: "Registrar diagnóstico" }),
    );
    expect(
      screen.getByRole("combobox", { name: "Quién decide" }),
    ).toHaveTextContent("Seleccionar rol");
    expect(screen.queryByRole("button", { name: "Guardar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancelar" })).toBeNull();

    seleccionarOpcion("A dónde va", "Taller");
    await user.click(ultimoBoton("Registrar diagnóstico"));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Selecciona las opciones requeridas para continuar.",
    );
    expect(port.ejecutarComandoArticuloCalls).toHaveLength(0);

    seleccionarOpcion("Quién decide", "Oficina");
    await user.click(ultimoBoton("Registrar diagnóstico"));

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

  it("en el panel de desenlace ofrece únicamente los 3 desenlaces registrables", async () => {
    const user = userEvent.setup();
    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          etapa: "standby",
          siguiente_paso: {
            accion: "registrar_desenlace",
            etiqueta: "Registrar destino",
            articulo_id: "art-1",
          },
        }}
        permisos={["garantias:autorizar"]}
        onSuccess={vi.fn()}
      />,
      { catalogos: makeFakeCatalogosGarantias() },
    );

    await user.click(screen.getByRole("button", { name: "Registrar destino" }));
    fireEvent.click(
      screen.getByRole("combobox", { name: "Destino del original" }),
    );

    const opciones = screen
      .getAllByRole("option")
      .map((o) => o.textContent ?? "");

    expect(opciones).toEqual(["Segunda mano", "Desarmado", "Merma"]);
    expect(opciones).not.toContain("Reparado");
    expect(opciones).not.toContain("Reemplazado");
    expect(opciones).not.toContain("Devuelto");
  });

  it("evita doble clic mientras una operación de artículo está en curso", async () => {
    const user = userEvent.setup();
    let resolver: ((value: unknown) => void) | undefined;
    const port = new FakeGarantiasPort();
    port.ejecutarComandoArticuloResponse = () =>
      new Promise((resolve) => {
        resolver = resolve;
      });

    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          acciones_disponibles: [
            { accion: "cambio_fisico", etiqueta: "Cambio físico" },
          ],
        }}
        permisos={["garantias:autorizar"]}
        onSuccess={vi.fn()}
      />,
      { port, catalogos: makeFakeCatalogosGarantias() },
    );

    await abrirComandoArticulo(user, "Autorizar cambio físico", "Cambio físico");
    seleccionarOpcion("Quién decide", "Técnica");

    const botonEnviar = ultimoBoton("Autorizar cambio físico");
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

  it("cierra el panel inline con el botón Cerrar sin enviar operación", async () => {
    const user = userEvent.setup();
    const { port } = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          etapa: "standby",
          siguiente_paso: {
            accion: "registrar_desenlace",
            etiqueta: "Registrar destino",
            articulo_id: "art-1",
          },
        }}
        permisos={["garantias:autorizar"]}
        onSuccess={vi.fn()}
      />,
      { catalogos: makeFakeCatalogosGarantias() },
    );

    await user.click(screen.getByRole("button", { name: "Registrar destino" }));
    expect(
      screen.getByRole("combobox", { name: "Destino del original" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(
      screen.queryByRole("combobox", { name: "Destino del original" }),
    ).toBeNull();
    expect(port.ejecutarComandoArticuloCalls).toHaveLength(0);
  });

  it("muestra Cambio físico y Registrar destino con permiso garantias:autorizar y los oculta sin él (F5)", async () => {
    const user = userEvent.setup();
    const catalogos = makeFakeCatalogosGarantias();
    const articuloConAcciones = {
      ...articuloBase,
      acciones_disponibles: [
        { accion: "registrar_diagnostico", etiqueta: "Registrar diagnóstico" },
        { accion: "registrar_dictamen", etiqueta: "Registrar dictamen" },
        { accion: "mover_articulo", etiqueta: "Mover de ubicación" },
        { accion: "cambio_fisico", etiqueta: "Cambio físico" },
        { accion: "registrar_desenlace", etiqueta: "Registrar destino" },
      ],
    };
    const vistaConAutorizar = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={articuloConAcciones}
        permisos={["garantias:autorizar"]}
        onSuccess={vi.fn()}
      />,
      { catalogos },
    );

    expect(
      screen.queryByRole("button", { name: "Autorizar cambio físico" }),
    ).toBeNull();
    await user.click(screen.getByRole("button", { name: "Más acciones" }));
    expect(
      screen.getByRole("menuitem", { name: "Cambio físico" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Registrar destino" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Registrar diagnóstico" }),
    ).toBeNull();
    expect(
      screen.queryByRole("menuitem", { name: "Registrar dictamen" }),
    ).toBeNull();
    expect(
      screen.queryByRole("menuitem", { name: "Mover de ubicación" }),
    ).toBeNull();

    vistaConAutorizar.unmount();

    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={articuloConAcciones}
        permisos={["garantias:actualizar"]}
        onSuccess={vi.fn()}
      />,
      { catalogos },
    );

    await user.click(screen.getByRole("button", { name: "Más acciones" }));
    expect(
      screen.getByRole("menuitem", { name: "Registrar diagnóstico" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Registrar dictamen" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Mover de ubicación" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Cambio físico" }),
    ).toBeNull();
    expect(
      screen.queryByRole("menuitem", { name: "Registrar destino" }),
    ).toBeNull();
  });

  it("ejecuta Agregar artículo desde siguiente_paso cuando hay permiso garantias:crear y no lo mete en Más acciones", async () => {
    const user = userEvent.setup();
    const onAgregarArticulo = vi.fn();

    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          etapa: "en_revision",
          siguiente_paso: {
            accion: "agregar_articulo",
            etiqueta: "Agregar artículo",
            articulo_id: "art-1",
          },
          acciones_disponibles: [],
        }}
        permisos={["garantias:actualizar", "garantias:crear"]}
        onSuccess={vi.fn()}
        onAgregarArticulo={onAgregarArticulo}
      />,
      { catalogos: makeFakeCatalogosGarantias() },
    );

    expect(screen.queryByRole("button", { name: "Más acciones" })).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Agregar artículo" }),
    );

    expect(onAgregarArticulo).toHaveBeenCalledTimes(1);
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
          articulo={{
            ...articuloBase,
            siguiente_paso: {
              accion: "avanzar_articulo",
              etiqueta: "Avanzar a Otra etapa",
              articulo_id: "art-1",
              etapa_destino: "etapa_inventada_fin",
            },
          }}
          permisos={["garantias:actualizar"]}
          onSuccess={onSuccess}
        />,
        { port, catalogos: makeFakeCatalogosGarantias() },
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
    const user = userEvent.setup();
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
      const port = new FakeGarantiasPort();
      port.queueError(
        "avanzarArticulo",
        new DomainError("http_422", "Transición rechazada."),
      );
      const onSuccess = vi.fn();
      const catalogos = makeFakeCatalogosGarantias({
        etapas_detalle: [
          { codigo: "etapa_inv_1", etiqueta: "Etapa inventada 1" },
          { codigo: "etapa_inv_2", etiqueta: "Etapa inventada 2" },
        ],
      });

      renderConGarantias(
        <AccionesArticuloRow
          garantiaId="gar-1"
          articulo={{
            ...articuloBase,
            etapa: "etapa_inv_a",
            siguiente_paso: {
              accion: "respuesta_cliente",
              etiqueta: "Elegir siguiente etapa",
              articulo_id: "art-1",
            },
            acciones_disponibles: [
              {
                accion: "avanzar_articulo",
                etiqueta: "Etapa inventada 1",
                etapa_destino: "etapa_inv_1",
              },
              {
                accion: "avanzar_articulo",
                etiqueta: "Etapa inventada 2",
                etapa_destino: "etapa_inv_2",
              },
            ],
          }}
          permisos={["garantias:actualizar"]}
          onSuccess={onSuccess}
        />,
        { port, catalogos },
      );

      await user.click(
        screen.getByRole("button", { name: "Elegir siguiente etapa" }),
      );
      await user.click(
        screen.getByRole("menuitem", { name: "Etapa inventada 2" }),
      );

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

  it("respuesta_cliente sale únicamente de acciones_disponibles y no duplica opciones en Más acciones", async () => {
    const user = userEvent.setup();
    const port = new FakeGarantiasPort();

    const { container, unmount } = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          etapa: "espera_respuesta_cliente",
          siguiente_paso: {
            accion: "respuesta_cliente",
            etiqueta: "Registrar respuesta del cliente",
            articulo_id: "art-1",
          },
          acciones_disponibles: [],
        }}
        permisos={["garantias:actualizar", "garantias:autorizar"]}
        onSuccess={vi.fn()}
      />,
      { port, catalogos: makeFakeCatalogosGarantias() },
    );

    expect(container).toBeEmptyDOMElement();
    unmount();

    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          etapa: "espera_respuesta_cliente",
          siguiente_paso: {
            accion: "respuesta_cliente",
            etiqueta: "Registrar respuesta del cliente",
            articulo_id: "art-1",
          },
          acciones_disponibles: [
            {
              accion: "avanzar_articulo",
              etiqueta: "Marcar listo para entrega",
              etapa_destino: "listo_entrega",
            },
            {
              accion: "cambio_fisico",
              etiqueta: "Autorizar cambio físico",
            },
            {
              accion: "no_devuelto",
              etiqueta: "Marcar no devuelto",
            },
            {
              accion: "mover_articulo",
              etiqueta: "Mover de ubicación",
            },
          ],
        }}
        permisos={["garantias:actualizar", "garantias:autorizar"]}
        onSuccess={vi.fn()}
      />,
      { port, catalogos: makeFakeCatalogosGarantias() },
    );

    await user.click(
      screen.getByRole("button", { name: "Registrar respuesta del cliente" }),
    );
    expect(
      screen.getByRole("menuitem", { name: "Marcar listo para entrega" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Autorizar cambio físico" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Marcar no devuelto" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Mover de ubicación" }),
    ).toBeNull();

    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Más acciones" }));
    expect(
      screen.getByRole("menuitem", { name: "Mover de ubicación" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Autorizar cambio físico" }),
    ).toBeNull();
    expect(
      screen.queryByRole("menuitem", { name: "Marcar no devuelto" }),
    ).toBeNull();
  });

  it("respuesta_cliente con una sola opción permitida usa la etiqueta concreta de esa opción en el botón", async () => {
    const user = userEvent.setup();
    const portAvance = new FakeGarantiasPort();
    const { unmount } = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          etapa: "espera_respuesta_cliente",
          siguiente_paso: {
            accion: "respuesta_cliente",
            etiqueta: "Registrar respuesta del cliente",
            articulo_id: "art-1",
          },
          acciones_disponibles: [
            {
              accion: "avanzar_articulo",
              etiqueta: "Marcar listo para entrega",
              etapa_destino: "listo_entrega",
            },
            {
              accion: "cambio_fisico",
              etiqueta: "Autorizar cambio físico",
            },
          ],
        }}
        permisos={["garantias:actualizar"]}
        onSuccess={vi.fn()}
      />,
      { port: portAvance, catalogos: makeFakeCatalogosGarantias() },
    );

    expect(
      screen.queryByRole("button", { name: "Registrar respuesta del cliente" }),
    ).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Marcar listo para entrega" }),
    );
    await waitFor(() => {
      expect(portAvance.avanzarArticuloCalls).toHaveLength(1);
    });
    expect(portAvance.avanzarArticuloCalls[0].solicitud).toEqual({
      etapa_destino: "listo_entrega",
    });

    unmount();

    const portComando = new FakeGarantiasPort();
    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          etapa: "espera_respuesta_cliente",
          siguiente_paso: {
            accion: "respuesta_cliente",
            etiqueta: "Registrar respuesta del cliente",
            articulo_id: "art-1",
          },
          acciones_disponibles: [
            {
              accion: "cambio_fisico",
              etiqueta: "Autorizar cambio físico",
            },
          ],
        }}
        permisos={["garantias:autorizar"]}
        onSuccess={vi.fn()}
      />,
      { port: portComando, catalogos: makeFakeCatalogosGarantias() },
    );

    expect(
      screen.queryByRole("button", { name: "Registrar respuesta del cliente" }),
    ).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Autorizar cambio físico" }),
    );
    expect(
      screen.getByRole("combobox", { name: "Quién decide" }),
    ).toBeInTheDocument();
  });

  it.each([
    {
      tipo: "diagnostico",
      botonPrincipal: "Registrar diagnóstico",
      itemMenu: "Registrar diagnóstico",
      campoLabel: "A dónde va",
      valorEtiqueta: "Taller",
      requiereRol: true,
      botonEnviar: "Registrar diagnóstico",
      botonReintentar: "Reintentar diagnóstico",
    },
    {
      tipo: "dictamen",
      botonPrincipal: "Registrar dictamen",
      itemMenu: "Registrar dictamen",
      campoLabel: "Dictamen",
      valorEtiqueta: "Aceptada",
      requiereRol: false,
      botonEnviar: "Registrar dictamen",
      botonReintentar: "Reintentar dictamen",
    },
    {
      tipo: "cambio-fisico",
      botonPrincipal: "Autorizar cambio físico",
      itemMenu: "Cambio físico",
      campoLabel: null,
      valorEtiqueta: null,
      requiereRol: true,
      botonEnviar: "Autorizar cambio físico",
      botonReintentar: "Reintentar cambio físico",
    },
    {
      tipo: "desenlace",
      botonPrincipal: "Registrar destino",
      itemMenu: "Registrar destino",
      campoLabel: "Destino del original",
      valorEtiqueta: "Merma",
      requiereRol: true,
      botonEnviar: "Registrar destino",
      botonReintentar: "Reintentar destino",
    },
    {
      tipo: "mover",
      botonPrincipal: "Mover de ubicación",
      itemMenu: "Mover de ubicación",
      campoLabel: "Nueva ubicación",
      valorEtiqueta: "Proveedor",
      requiereRol: false,
      botonEnviar: "Mover de ubicación",
      botonReintentar: "Reintentar movimiento",
    },
  ] as const)(
    "conserva Idempotency-Key y deviceCreatedAt al reintentar comando $tipo tras 422",
    async ({
      tipo,
      botonPrincipal,
      itemMenu,
      campoLabel,
      valorEtiqueta,
      requiereRol,
      botonEnviar,
      botonReintentar,
    }) => {
      const user = userEvent.setup();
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
            articulo={{
              ...articuloBase,
              acciones_disponibles: [
                {
                  accion: "registrar_diagnostico",
                  etiqueta: "Registrar diagnóstico",
                },
                {
                  accion: "registrar_dictamen",
                  etiqueta: "Registrar dictamen",
                },
                { accion: "cambio_fisico", etiqueta: "Cambio físico" },
                { accion: "registrar_desenlace", etiqueta: "Registrar destino" },
                { accion: "mover_articulo", etiqueta: "Mover de ubicación" },
              ],
            }}
            permisos={["garantias:actualizar", "garantias:autorizar"]}
            onSuccess={onSuccess}
          />,
          { port, catalogos: makeFakeCatalogosGarantias() },
        );

        await abrirComandoArticulo(user, botonPrincipal, itemMenu);
        if (campoLabel && valorEtiqueta) {
          seleccionarOpcion(campoLabel, valorEtiqueta);
        }
        if (requiereRol) {
          seleccionarOpcion("Quién decide", "Oficina");
        }
        fireEvent.click(ultimoBoton(botonEnviar));
        if (tipo === "desenlace") {
          const dialogo = screen.getByRole("dialog");
          expect(
            within(dialogo).getByText("Confirmar destino del artículo"),
          ).toBeInTheDocument();
          fireEvent.click(
            within(dialogo).getByRole("button", { name: "Confirmar destino" }),
          );
        }

        expect(await screen.findByRole("alert")).toHaveTextContent("Error 422.");

        vi.setSystemTime(new Date("2026-11-15T10:05:00.000Z"));
        fireEvent.click(screen.getByRole("button", { name: botonReintentar }));
        expect(screen.queryByRole("dialog")).toBeNull();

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

  it("mover_articulo ofrece únicamente las ubicaciones manuales válidas distintas a la actual", async () => {
    const user = userEvent.setup();
    const { port } = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          ubicacion: "taller",
          acciones_disponibles: [
            { accion: "mover_articulo", etiqueta: "Mover de ubicación" },
          ],
        }}
        permisos={["garantias:actualizar"]}
        onSuccess={vi.fn()}
      />,
      { catalogos: makeFakeCatalogosGarantias() },
    );

    await user.click(screen.getByRole("button", { name: "Más acciones" }));
    await user.click(
      screen.getByRole("menuitem", { name: "Mover de ubicación" }),
    );
    fireEvent.click(screen.getByRole("combobox", { name: "Nueva ubicación" }));

    const opciones = screen
      .getAllByRole("option")
      .map((o) => o.textContent ?? "");

    expect(opciones).toEqual([
      "En tránsito",
      "Almacén de revisión",
      "Proveedor",
      "Almacén de segunda mano",
    ]);
    expect(opciones).not.toContain("Taller");
    expect(opciones).not.toContain("Domicilio del cliente");
    expect(opciones).not.toContain("Entregado al cliente");
    expect(opciones).not.toContain("Dado de baja");

    fireEvent.click(screen.getByRole("option", { name: "Almacén de segunda mano" }));
    fireEvent.click(ultimoBoton("Mover de ubicación"));

    await waitFor(() => {
      expect(port.ejecutarComandoArticuloCalls).toHaveLength(1);
    });
    expect(port.ejecutarComandoArticuloCalls[0].comando).toEqual({
      tipo: "mover",
      ubicacion: "almacen_segunda_mano",
    });
  });

  it("no_devuelto exige rol_decisor, pide confirmación antes de enviar y conserva clave al reintentar 422", async () => {
    const user = userEvent.setup();
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
      const port = new FakeGarantiasPort();
      port.queueError(
        "ejecutarComandoArticulo",
        new DomainError("http_422", "Error de transición."),
      );
      const onSuccess = vi.fn();

      renderConGarantias(
        <AccionesArticuloRow
          garantiaId="gar-1"
          articulo={{
            ...articuloBase,
            etapa: "espera_respuesta_cliente",
            acciones_disponibles: [
              { accion: "no_devuelto", etiqueta: "Marcar no devuelto" },
            ],
          }}
          permisos={["garantias:autorizar"]}
          onSuccess={onSuccess}
        />,
        { port, catalogos: makeFakeCatalogosGarantias() },
      );

      await user.click(screen.getByRole("button", { name: "Más acciones" }));
      await user.click(
        screen.getByRole("menuitem", { name: "Marcar no devuelto" }),
      );

      expect(
        screen.getByText(/quedará en espera de destino sin reemplazo/i),
      ).toBeInTheDocument();
      expect(screen.queryByText(/pasará a en/i)).toBeNull();
      expect(screen.queryByText(/standby/i)).toBeNull();

      // Sin rol_decisor no abre confirmación ni envía el comando.
      fireEvent.click(ultimoBoton("Marcar no devuelto"));
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Selecciona las opciones requeridas para continuar.",
      );
      expect(screen.queryByText("Confirmar artículo no devuelto")).toBeNull();
      expect(port.ejecutarComandoArticuloCalls).toHaveLength(0);

      // Seleccionando rol decisor abre diálogo de confirmación sin enviar aún.
      seleccionarOpcion("Quién decide", "Oficina");
      fireEvent.click(ultimoBoton("Marcar no devuelto"));
      const dialogo = screen.getByRole("dialog");
      expect(
        within(dialogo).getByText("Confirmar artículo no devuelto"),
      ).toBeInTheDocument();
      expect(
        within(dialogo).getByText(/quedará en espera de destino sin reemplazo/i),
      ).toBeInTheDocument();
      expect(within(dialogo).queryByText(/pasará a en/i)).toBeNull();
      expect(screen.queryByText(/standby/i)).toBeNull();
      expect(port.ejecutarComandoArticuloCalls).toHaveLength(0);

      // Volver cierra el diálogo sin disparar el comando.
      fireEvent.click(screen.getByRole("button", { name: "Volver" }));
      expect(port.ejecutarComandoArticuloCalls).toHaveLength(0);

      // Confirmar envía el comando con rol_decisor obligatorio.
      fireEvent.click(ultimoBoton("Marcar no devuelto"));
      fireEvent.click(
        screen.getByRole("button", { name: "Confirmar no devuelto" }),
      );
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Error de transición.",
      );
      expect(port.ejecutarComandoArticuloCalls).toHaveLength(1);
      expect(port.ejecutarComandoArticuloCalls[0].comando).toEqual({
        tipo: "no-devuelto",
        rol_decisor: "oficina",
      });

      // Reintento tras 422 conserva la misma clave y deviceCreatedAt.
      vi.setSystemTime(new Date("2026-11-15T10:05:00.000Z"));
      fireEvent.click(
        screen.getByRole("button", { name: "Reintentar no devuelto" }),
      );

      await waitFor(() => {
        expect(port.ejecutarComandoArticuloCalls).toHaveLength(2);
        expect(onSuccess).toHaveBeenCalledTimes(1);
      });
      expect(port.ejecutarComandoArticuloCalls[1].identidad).toEqual(
        port.ejecutarComandoArticuloCalls[0].identidad,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("exige permiso garantias:actualizar para mostrar mover_articulo como siguiente_paso", () => {
    const catalogos = makeFakeCatalogosGarantias();
    const articuloConMover: ArticuloGarantia = {
      ...articuloBase,
      ubicacion: "taller",
      siguiente_paso: {
        accion: "mover_articulo",
        etiqueta: "Mover de ubicación",
        articulo_id: "art-1",
      },
      acciones_disponibles: [],
    };

    const sinPermiso = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={articuloConMover}
        permisos={["garantias:leer", "garantias:autorizar"]}
        onSuccess={vi.fn()}
      />,
      { catalogos },
    );
    expect(
      screen.queryByRole("button", { name: "Mover de ubicación" }),
    ).toBeNull();
    sinPermiso.unmount();

    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={articuloConMover}
        permisos={["garantias:actualizar"]}
        onSuccess={vi.fn()}
      />,
      { catalogos },
    );
    expect(
      screen.getByRole("button", { name: "Mover de ubicación" }),
    ).toBeInTheDocument();
  });

  it("desenlace pide confirmación irreversible antes de enviar y Volver cancela sin llamar al servidor", async () => {
    const user = userEvent.setup();
    const { port } = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          etapa: "standby",
          siguiente_paso: {
            accion: "registrar_desenlace",
            etiqueta: "Registrar destino",
            articulo_id: "art-1",
          },
        }}
        permisos={["garantias:autorizar"]}
        onSuccess={vi.fn()}
      />,
      { catalogos: makeFakeCatalogosGarantias() },
    );

    await user.click(screen.getByRole("button", { name: "Registrar destino" }));
    seleccionarOpcion("Destino del original", "Merma");
    seleccionarOpcion("Quién decide", "Oficina");
    fireEvent.click(ultimoBoton("Registrar destino"));

    const dialogo = screen.getByRole("dialog");
    expect(
      within(dialogo).getByText("Confirmar destino del artículo"),
    ).toBeInTheDocument();
    expect(within(dialogo).getByText(/Merma/)).toBeInTheDocument();
    expect(port.ejecutarComandoArticuloCalls).toHaveLength(0);

    fireEvent.click(within(dialogo).getByRole("button", { name: "Volver" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(port.ejecutarComandoArticuloCalls).toHaveLength(0);

    fireEvent.click(ultimoBoton("Registrar destino"));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Confirmar destino",
      }),
    );

    await waitFor(() => {
      expect(port.ejecutarComandoArticuloCalls).toHaveLength(1);
    });
    expect(port.ejecutarComandoArticuloCalls[0].comando).toEqual({
      tipo: "desenlace",
      desenlace: "merma",
      rol_decisor: "oficina",
    });
  });

  it("avance terminal reingresado_inventario pide confirmación, Volver cancela y Reintentar tras 422 conserva clave y fecha", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
      const port = new FakeGarantiasPort();
      port.queueError(
        "avanzarArticulo",
        new DomainError("http_422", "Reingreso rechazado."),
      );
      const onSuccess = vi.fn();

      renderConGarantias(
        <AccionesArticuloRow
          garantiaId="gar-1"
          articulo={{
            ...articuloBase,
            etapa: "listo_entrega",
            siguiente_paso: {
              accion: "avanzar_articulo",
              etiqueta: "Reingresar a inventario",
              articulo_id: "art-1",
              etapa_destino: "reingresado_inventario",
            },
            acciones_disponibles: [
              {
                accion: "avanzar_articulo",
                etiqueta: "Reingresar a inventario",
                etapa_destino: "reingresado_inventario",
              },
            ],
            ruta_articulo: {
              tipo: "reingreso",
              tipo_etiqueta: "Reingreso a inventario",
              pasos: [
                {
                  codigo: "listo_entrega",
                  etiqueta: "Listo para entrega",
                  fecha: "2026-11-15T09:00:00Z",
                  estado: "actual",
                },
                {
                  codigo: "reingresado_inventario",
                  etiqueta: "Reingresado a inventario",
                  estado: "pendiente",
                },
              ],
            },
          }}
          permisos={["garantias:actualizar"]}
          onSuccess={onSuccess}
        />,
        { port, catalogos: makeFakeCatalogosGarantias() },
      );

      fireEvent.click(
        screen.getByRole("button", { name: "Reingresar a inventario" }),
      );
      const dialogo = screen.getByRole("dialog");
      expect(
        within(dialogo).getByText("Confirmar cierre del artículo"),
      ).toBeInTheDocument();
      expect(port.avanzarArticuloCalls).toHaveLength(0);

      fireEvent.click(within(dialogo).getByRole("button", { name: "Volver" }));
      expect(port.avanzarArticuloCalls).toHaveLength(0);

      fireEvent.click(
        screen.getByRole("button", { name: "Reingresar a inventario" }),
      );
      fireEvent.click(
        within(screen.getByRole("dialog")).getByRole("button", {
          name: "Confirmar avance",
        }),
      );

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Reingreso rechazado.",
      );
      expect(port.avanzarArticuloCalls).toHaveLength(1);
      expect(port.avanzarArticuloCalls[0].solicitud).toEqual({
        etapa_destino: "reingresado_inventario",
      });

      vi.setSystemTime(new Date("2026-11-15T10:05:00.000Z"));
      fireEvent.click(
        screen.getByRole("button", { name: "Reintentar avance" }),
      );
      expect(screen.queryByRole("dialog")).toBeNull();

      await waitFor(() => {
        expect(port.avanzarArticuloCalls).toHaveLength(2);
        expect(onSuccess).toHaveBeenCalledTimes(1);
      });
      expect(port.avanzarArticuloCalls[1].identidad).toEqual(
        port.avanzarArticuloCalls[0].identidad,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("genera nueva Idempotency-Key y deviceCreatedAt si el usuario cambia un campo tras 422", async () => {
    const user = userEvent.setup();
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-11-15T10:00:00.000Z"));
      const port = new FakeGarantiasPort();
      port.queueError(
        "ejecutarComandoArticulo",
        new DomainError("http_422", "Ruta inválida."),
      );

      renderConGarantias(
        <AccionesArticuloRow
          garantiaId="gar-1"
          articulo={{
            ...articuloBase,
            etapa: "en_revision",
            siguiente_paso: {
              accion: "registrar_diagnostico",
              etiqueta: "Registrar diagnóstico",
              articulo_id: "art-1",
            },
          }}
          permisos={["garantias:actualizar"]}
          onSuccess={vi.fn()}
        />,
        { port, catalogos: makeFakeCatalogosGarantias() },
      );

      await user.click(
        screen.getByRole("button", { name: "Registrar diagnóstico" }),
      );
      seleccionarOpcion("A dónde va", "Taller");
      seleccionarOpcion("Quién decide", "Oficina");
      fireEvent.click(ultimoBoton("Registrar diagnóstico"));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Ruta inválida.",
      );
      expect(port.ejecutarComandoArticuloCalls).toHaveLength(1);

      vi.setSystemTime(new Date("2026-11-15T10:05:00.000Z"));
      seleccionarOpcion("A dónde va", "Proveedor");
      fireEvent.click(ultimoBoton("Registrar diagnóstico"));

      await waitFor(() => {
        expect(port.ejecutarComandoArticuloCalls).toHaveLength(2);
      });

      const [primera, segunda] = port.ejecutarComandoArticuloCalls;
      expect(primera.comando).toEqual({
        tipo: "diagnostico",
        ruta: "taller",
        rol_decisor: "oficina",
      });
      expect(segunda.comando).toEqual({
        tipo: "diagnostico",
        ruta: "proveedor",
        rol_decisor: "oficina",
      });
      expect(segunda.identidad.claveIdempotencia).not.toBe(
        primera.identidad.claveIdempotencia,
      );
      expect(segunda.identidad.deviceCreatedAt).toBe(
        "2026-11-15T10:05:00.000Z",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("deriva la confirmación de cierre desde ruta_articulo y acciones_disponibles del servidor y evita doble envío", async () => {
    const port = new FakeGarantiasPort();
    let resolverAvance: (() => void) | undefined;
    port.avanzarArticulo = async (garantiaId, articuloId, solicitud, identidad) => {
      port.avanzarArticuloCalls.push({
        garantiaId,
        articuloId,
        solicitud,
        identidad,
      });
      await new Promise<void>((resolve) => {
        resolverAvance = resolve;
      });
      return { ok: true };
    };
    const onSuccess = vi.fn();

    const { unmount } = renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          etapa: "listo_entrega",
          siguiente_paso: {
            accion: "avanzar_articulo",
            etiqueta: "Cerrar con etapa servidor",
            articulo_id: "art-1",
            etapa_destino: "etapa_cierre_servidor",
          },
          acciones_disponibles: [
            {
              accion: "avanzar_articulo",
              etiqueta: "Cerrar con etapa servidor",
              etapa_destino: "etapa_cierre_servidor",
            },
          ],
          ruta_articulo: {
            tipo: "taller",
            tipo_etiqueta: "Taller",
            pasos: [
              {
                codigo: "listo_entrega",
                etiqueta: "Listo para entrega",
                fecha: "2026-11-15T09:00:00Z",
                estado: "actual",
              },
              {
                codigo: "etapa_cierre_servidor",
                etiqueta: "Cierre dictado por servidor",
                estado: "pendiente",
              },
            ],
          },
        }}
        permisos={["garantias:actualizar"]}
        onSuccess={onSuccess}
      />,
      { port, catalogos: makeFakeCatalogosGarantias() },
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Cerrar con etapa servidor" }),
    );
    const dialogo = screen.getByRole("dialog");
    expect(
      within(dialogo).getByText("Confirmar cierre del artículo"),
    ).toBeInTheDocument();
    expect(
      within(dialogo).getByText(/Cierre dictado por servidor/),
    ).toBeInTheDocument();
    expect(port.avanzarArticuloCalls).toHaveLength(0);

    const botonConfirmar = within(dialogo).getByRole("button", {
      name: "Confirmar avance",
    });
    // Doble clic rápido antes del re-render debe disparar una sola llamada.
    fireEvent.click(botonConfirmar);
    fireEvent.click(botonConfirmar);

    expect(port.avanzarArticuloCalls).toHaveLength(1);
    expect(port.avanzarArticuloCalls[0].solicitud).toEqual({
      etapa_destino: "etapa_cierre_servidor",
    });

    resolverAvance?.();
    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
    unmount();

    // Un avance intermedio que no es el último paso pendiente se envía directo sin diálogo.
    const portIntermedio = new FakeGarantiasPort();
    const onSuccessIntermedio = vi.fn();
    renderConGarantias(
      <AccionesArticuloRow
        garantiaId="gar-1"
        articulo={{
          ...articuloBase,
          etapa: "en_taller",
          siguiente_paso: {
            accion: "avanzar_articulo",
            etiqueta: "Marcar reparado",
            articulo_id: "art-1",
            etapa_destino: "reparado_taller",
          },
          acciones_disponibles: [
            {
              accion: "avanzar_articulo",
              etiqueta: "Marcar reparado",
              etapa_destino: "reparado_taller",
            },
          ],
          ruta_articulo: {
            tipo: "taller",
            tipo_etiqueta: "Taller",
            pasos: [
              {
                codigo: "en_taller",
                etiqueta: "En taller",
                fecha: "2026-11-15T09:00:00Z",
                estado: "actual",
              },
              {
                codigo: "reparado_taller",
                etiqueta: "Reparado en taller",
                estado: "pendiente",
              },
              {
                codigo: "listo_entrega",
                etiqueta: "Listo para entrega",
                estado: "pendiente",
              },
              {
                codigo: "entregado",
                etiqueta: "Entregado",
                estado: "pendiente",
              },
            ],
          },
        }}
        permisos={["garantias:actualizar"]}
        onSuccess={onSuccessIntermedio}
      />,
      { port: portIntermedio, catalogos: makeFakeCatalogosGarantias() },
    );

    fireEvent.click(screen.getByRole("button", { name: "Marcar reparado" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    await waitFor(() => {
      expect(portIntermedio.avanzarArticuloCalls).toHaveLength(1);
      expect(onSuccessIntermedio).toHaveBeenCalledTimes(1);
    });
    expect(portIntermedio.avanzarArticuloCalls[0].solicitud).toEqual({
      etapa_destino: "reparado_taller",
    });
  });
});

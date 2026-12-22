import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  FakeGarantiasPort,
  makeFakeArticulo,
  makeFakeAuditoriaEntrega,
  makeFakeCatalogosGarantias,
  makeFakeDetalleGarantia,
  makeFakeEvento,
  makeFakeGarantia,
  makeFakeImagen,
  makeFakeRutaArticulo,
  makeFakeSeguimiento,
} from "../../application/__tests__/fakeGarantiasPort";
import { DomainError } from "../../domain/errors";
import { GarantiasProvider } from "../../presentation/context/GarantiasProvider";
import { renderConGarantias } from "../../test/renderConGarantias";
import { CancelarGarantiaDialog } from "../CancelarGarantiaDialog";
import { GarantiaAuditoriaTab } from "../GarantiaAuditoriaTab";
import { GarantiaDetalleModal } from "../GarantiaDetalleModal";
import { GarantiaWorkflowTimeline } from "../GarantiaWorkflowTimeline";
import { RutaArticuloTimeline } from "../RutaArticuloTimeline";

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

describe("Detalle modal, timelines, auditoría sin firma y diálogo cancelar", () => {
  const catalogos = makeFakeCatalogosGarantias();

  beforeEach(() => {
    mocks.toastSuccess.mockReset();
    mocks.toastError.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("GarantiaWorkflowTimeline pinta los 5 pasos del folio y el estado actual/cerrado/cancelado", () => {
    const enProceso = makeFakeGarantia({ estado: "en_proceso" });
    const { rerender } = renderConGarantias(
      <GarantiaWorkflowTimeline garantia={enProceso} catalogos={catalogos} />,
      { catalogos },
    );

    const flujo = screen.getByRole("region", { name: "Flujo de la garantía" });
    expect(flujo).toHaveTextContent("Paso actual");
    for (const nombre of [
      "Abierto",
      "En proceso",
      "Listo para entrega",
      "Entregado",
      "Cerrado",
    ]) {
      expect(within(flujo).getAllByText(nombre).length).toBeGreaterThanOrEqual(
        1,
      );
    }

    rerender(
      <GarantiaWorkflowTimeline
        garantia={makeFakeGarantia({
          estado: "cerrado",
          created_at: "2026-11-15T18:00:00Z",
          cerrado_en: "2026-12-03T18:00:00Z",
          seguimiento: makeFakeSeguimiento({ hitos: [] }),
        })}
        catalogos={catalogos}
      />,
    );
    expect(screen.getByText("Completada")).toBeInTheDocument();
    // Fallback sin hitos: paso 1 usa created_at y paso 5 usa cerrado_en.
    const flujoCerrado = screen.getByRole("region", {
      name: "Flujo de la garantía",
    });
    expect(within(flujoCerrado).getByText("15/11")).toBeInTheDocument();
    expect(within(flujoCerrado).getByText("03/12")).toBeInTheDocument();

    rerender(
      <GarantiaWorkflowTimeline
        garantia={makeFakeGarantia({
          estado: "cancelado",
          seguimiento: makeFakeSeguimiento({
            fase: undefined,
            fase_etiqueta: "Cancelado",
            en_fase_desde: "2026-12-03T18:00:00Z",
          }),
        })}
        catalogos={catalogos}
      />,
    );
    expect(screen.getByText("Cancelada")).toBeInTheDocument();
  });

  it("GarantiaWorkflowTimeline toma las fechas de los 5 hitos desde seguimiento.hitos", () => {
    const cerradaConHitos = makeFakeGarantia({
      estado: "cerrado",
      created_at: "2026-11-01T18:00:00Z",
      cerrado_en: "2026-11-29T18:00:00Z",
      seguimiento: makeFakeSeguimiento({
        fase: 5,
        fase_etiqueta: "Cerrado",
        hitos: [
          {
            codigo: "folio_abierto",
            etiqueta: "Folio abierto",
            fecha: "2026-11-15T18:00:00Z",
            estado: "hecho",
          },
          {
            codigo: "folio_en_proceso",
            etiqueta: "En proceso",
            fecha: "2026-11-16T18:00:00Z",
            estado: "hecho",
          },
          {
            codigo: "listo_entrega",
            etiqueta: "Listo para entrega",
            fecha: "2026-11-17T18:00:00Z",
            estado: "hecho",
          },
          {
            codigo: "entregado",
            etiqueta: "Entregado",
            fecha: "2026-11-18T18:00:00Z",
            estado: "hecho",
          },
          {
            codigo: "folio_cerrado",
            etiqueta: "Folio cerrado",
            fecha: "2026-11-19T18:00:00Z",
            estado: "hecho",
          },
        ],
      }),
    });

    renderConGarantias(
      <GarantiaWorkflowTimeline
        garantia={cerradaConHitos}
        catalogos={catalogos}
      />,
      { catalogos },
    );

    const flujo = screen.getByRole("region", { name: "Flujo de la garantía" });
    for (const fecha of ["15/11", "16/11", "17/11", "18/11", "19/11"]) {
      expect(within(flujo).getByText(fecha)).toBeInTheDocument();
    }
    expect(within(flujo).queryByText("01/11")).toBeNull();
    expect(within(flujo).queryByText("29/11")).toBeNull();
  });

  it("RutaArticuloTimeline pinta 'Según el diagnóstico' antes de diagnosticar y la ruta elegida después desde ruta_articulo", () => {
    const sinDiag = makeFakeArticulo({
      clave: "REF-11",
      etapa: "en_revision",
      ruta_articulo: makeFakeRutaArticulo({
        tipo: "antes_del_diagnostico",
        tipo_etiqueta: "Según el diagnóstico",
        pasos: [
          {
            codigo: "registrado",
            etiqueta: "Registrado",
            fecha: "2026-12-07T16:00:00Z",
            estado: "hecho",
          },
          {
            codigo: "en_revision",
            etiqueta: "En revisión",
            fecha: "2026-12-08T16:00:00Z",
            estado: "actual",
          },
          {
            codigo: "segun_diagnostico",
            etiqueta: "Según el diagnóstico",
            estado: "pendiente",
          },
        ],
      }),
    });

    const { rerender } = renderConGarantias(
      <RutaArticuloTimeline articulo={sinDiag} />,
      { catalogos },
    );

    const lista = screen.getByRole("list", { name: "Ruta del artículo REF-11" });
    expect(lista).toHaveTextContent("Según el diagnóstico");
    expect(
      screen.getAllByText("Según el diagnóstico").length,
    ).toBeGreaterThanOrEqual(2);

    const enProveedor = makeFakeArticulo({
      id: "art-prov",
      clave: "LAV-19",
      ruta: "proveedor",
      etapa: "enviado_proveedor",
      ruta_articulo: makeFakeRutaArticulo({
        tipo: "proveedor",
        tipo_etiqueta: "Proveedor",
        pasos: [
          {
            codigo: "registrado",
            etiqueta: "Registrado",
            fecha: "2026-12-07T16:00:00Z",
            estado: "hecho",
          },
          {
            codigo: "enviado_proveedor",
            etiqueta: "Enviado a proveedor",
            fecha: "2026-12-08T16:00:00Z",
            estado: "actual",
          },
        ],
      }),
    });
    rerender(<RutaArticuloTimeline articulo={enProveedor} />);

    expect(screen.getByText("Proveedor")).toBeInTheDocument();
    expect(
      screen.getByRole("list", { name: "Ruta del artículo LAV-19" }),
    ).toHaveTextContent("Enviado a proveedor");
  });

  it("GarantiaDetalleModal controla permisos, Listo para entrega, pestaña Imágenes y reintentos con misma clave", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-09T12:00:00.000Z"));

    const user = userEvent.setup();
    const port = new FakeGarantiasPort();
    const gEnProcesoNoListo = makeFakeGarantia({
      id: "gar-modal",
      folio: "GA-1001",
      estado: "en_proceso",
      articulos: [makeFakeArticulo({ etapa: "en_taller", ruta: "taller" })],
      acciones_disponibles: [
        { accion: "agregar_articulo", etiqueta: "Agregar artículo" },
        { accion: "cancelar", etiqueta: "Cancelar garantía" },
      ],
    });
    port.obtenerResponse = makeFakeDetalleGarantia({
      garantia: gEnProcesoNoListo,
      eventos: [
        makeFakeEvento({
          id: "evt-img",
          tipo: "evidencia_adjuntada",
          imagenes: [
            makeFakeImagen({ id: "img-1", descripcion: "Foto frontal" }),
          ],
        }),
        makeFakeEvento({
          id: "evt-fallo",
          tipo: "entrega_fallida",
          description: "La vecina indicó que regresan el lunes",
          motivo: "no_habia_nadie",
        }),
      ],
    });

    const { rerender } = render(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <GarantiaDetalleModal
          garantiaId="gar-modal"
          revision={0}
          permisos={["garantias:leer", "garantias:actualizar", "garantias:crear"]}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </GarantiasProvider>,
    );

    const botonListoDeshabilitado = await screen.findByRole("button", {
      name: "Listo para entrega",
    });
    expect((botonListoDeshabilitado as HTMLButtonElement).disabled).toBe(true);

    // Pestaña Historial muestra motivo etiquetado en eventos entrega_fallida.
    await user.click(screen.getByRole("tab", { name: /Historial/ }));
    expect(screen.getByText("No se pudo entregar")).toBeInTheDocument();
    expect(screen.getByText("Motivo: No había nadie")).toBeInTheDocument();
    expect(screen.queryByText("no_habia_nadie")).toBeNull();

    // Pestaña Imágenes muestra todas las imágenes del folio.
    await user.click(screen.getByRole("tab", { name: /Imágenes/ }));
    expect(screen.getByText(/Foto frontal/)).toBeInTheDocument();

    // Volver a Artículos y probar Agregar artículo con 422 -> reintento conserva Idempotency-Key.
    await user.click(screen.getByRole("tab", { name: /Artículos/ }));
    await user.click(screen.getByRole("button", { name: "Agregar artículo" }));
    fireEvent.change(
      screen.getByRole("textbox", { name: "Clave del artículo" }),
      { target: { value: "COL-01" } },
    );
    fireEvent.change(
      screen.getByRole("textbox", { name: "Descripción del artículo" }),
      { target: { value: "Colchón extra" } },
    );

    port.queueError(
      "agregarArticulo",
      new DomainError("http_422", "Error de validación."),
    );
    await user.click(screen.getByRole("button", { name: "Guardar artículo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Error de validación.",
    );

    vi.setSystemTime(new Date("2026-12-09T12:05:00.000Z"));
    await user.click(
      screen.getByRole("button", { name: "Reintentar agregar artículo" }),
    );
    await waitFor(() => expect(port.agregarArticuloCalls).toHaveLength(2));
    expect(port.agregarArticuloCalls[1].identidad).toEqual(
      port.agregarArticuloCalls[0].identidad,
    );

    // Cuando el servidor incluye marcar_listo_entrega en acciones_disponibles, se habilita y conserva clave en 422.
    port.obtenerResponse = makeFakeDetalleGarantia({
      garantia: {
        ...gEnProcesoNoListo,
        articulos: [makeFakeArticulo({ etapa: "listo_entrega" })],
        acciones_disponibles: [
          { accion: "agregar_articulo", etiqueta: "Agregar artículo" },
          {
            accion: "marcar_listo_entrega",
            etiqueta: "Marcar listo para entrega",
          },
          { accion: "cancelar", etiqueta: "Cancelar garantía" },
        ],
        seguimiento: makeFakeSeguimiento({
          fase: 2,
          siguiente_paso: {
            accion: "marcar_listo_entrega",
            etiqueta: "Marcar listo para entrega",
          },
        }),
      },
      eventos: [],
    });
    port.queueError(
      "ejecutarComandoFolio",
      new DomainError("http_422", "Aún no puede avanzar."),
    );

    rerender(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <GarantiaDetalleModal
          garantiaId="gar-modal"
          revision={1}
          permisos={["garantias:leer", "garantias:actualizar"]}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </GarantiasProvider>,
    );

    const botonListo = await screen.findByRole("button", {
      name: "Listo para entrega",
    });
    await waitFor(() =>
      expect((botonListo as HTMLButtonElement).disabled).toBe(false),
    );

    await user.click(botonListo);
    expect(
      screen.getByText("Confirmar listo para entrega", {
        selector: "h2",
      }),
    ).toBeInTheDocument();
    expect(port.ejecutarComandoFolioCalls).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "Volver" }));
    expect(
      screen.queryByRole("button", { name: "Confirmar listo para entrega" }),
    ).toBeNull();
    expect(port.ejecutarComandoFolioCalls).toHaveLength(0);

    await user.click(botonListo);
    await user.click(
      screen.getByRole("button", { name: "Confirmar listo para entrega" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Aún no puede avanzar.",
    );

    vi.setSystemTime(new Date("2026-12-09T12:10:00.000Z"));
    await user.click(
      screen.getByRole("button", { name: "Reintentar listo para entrega" }),
    );
    expect(
      screen.queryByRole("button", { name: "Confirmar listo para entrega" }),
    ).toBeNull();
    await waitFor(() =>
      expect(port.ejecutarComandoFolioCalls).toHaveLength(2),
    );
    expect(port.ejecutarComandoFolioCalls[1].identidad).toEqual(
      port.ejecutarComandoFolioCalls[0].identidad,
    );
  });

  it("GarantiaAuditoriaTab lee auditoria_entrega, muestra 'Sin ubicación', regenera clave al editar justificación tras 422 y la conserva al reintentar sin cambios", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-09T15:00:00.000Z"));

    const user = userEvent.setup();
    const port = new FakeGarantiasPort();
    const onSuccess = vi.fn();

    // 1) Sin ubicación cuando auditoria_entrega.resultado === "sin_ubicacion"
    //    y un evento folio_abierto previo no debe pintarse como entrega.
    const garantiaSinUbic = makeFakeGarantia({
      id: "gar-sin-ubic",
      estado: "entregado",
      acciones_disponibles: [
        { accion: "cerrar", etiqueta: "Cerrar garantía" },
      ],
    });
    const { rerender } = render(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <GarantiaAuditoriaTab
          garantia={garantiaSinUbic}
          eventos={[
            makeFakeEvento({
              tipo: "folio_abierto",
              gps_lat: 19.4,
              gps_lon: -102.05,
            }),
            makeFakeEvento({ id: "evt-ent", tipo: "folio_entregado" }),
          ]}
          auditoriaEntrega={makeFakeAuditoriaEntrega({
            resultado: "sin_ubicacion",
            resultado_etiqueta: "Sin ubicación",
            requiere_justificacion: false,
          })}
          permisos={["garantias:leer"]}
          etiqueta={(cat) =>
            cat === "tipo_evento" ? "Folio entregado" : "Entregado"
          }
          domicilio={null}
          onSuccess={onSuccess}
        />
      </GarantiasProvider>,
    );

    expect(
      screen.getByText("Auditoría por hora y ubicación (sin firma)"),
    ).toBeInTheDocument();
    expect(screen.getByText("Sin ubicación")).toBeInTheDocument();
    expect(screen.queryByText("Folio abierto")).toBeNull();
    expect(screen.queryByRole("button", { name: "Cerrar garantía" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Confirmar cierre" }),
    ).toBeNull();

    // 2) Folio entregado con permiso de cierre + 422 warranty_deviation_justification_required -> misma clave al reenviar.
    port.queueError(
      "ejecutarComandoFolio",
      new DomainError(
        "warranty_deviation_justification_required",
        "La entrega requiere justificación de desvío.",
      ),
    );

    rerender(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <GarantiaAuditoriaTab
          garantia={makeFakeGarantia({
            id: "gar-cerrar",
            estado: "entregado",
            acciones_disponibles: [
              { accion: "cerrar", etiqueta: "Cerrar garantía" },
            ],
          })}
          eventos={[]}
          auditoriaEntrega={makeFakeAuditoriaEntrega({
            resultado: "sin_desvio",
            resultado_etiqueta: "Sin desvío",
            distancia_m: 420,
            requiere_justificacion: false,
          })}
          permisos={["garantias:cerrar"]}
          etiqueta={(cat, cod) =>
            cat === "auditoria_gps" ? "Sin desvío" : cod
          }
          domicilio="Av. Madero 420"
          onSuccess={onSuccess}
        />
      </GarantiasProvider>,
    );

    expect(
      screen.getByText(/Distancia de entrega: 420 m \(ubicación aproximada\)/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cerrar garantía" }));

    const textarea = screen.getByRole("textbox", {
      name: "Justificación de desvío",
    });
    expect(textarea.getAttribute("maxlength")).toBe("500");

    await user.click(screen.getByRole("button", { name: "Confirmar cierre" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "La entrega requiere justificación de desvío.",
    );

    // Tras 422 se vuelve obligatoria la justificación y al editarla se genera nueva clave y deviceCreatedAt.
    expect(
      screen.getByText("Justificación de desvío (requerida)"),
    ).toBeInTheDocument();

    port.queueError(
      "ejecutarComandoFolio",
      new DomainError("http_500", "Error temporal al cerrar."),
    );
    fireEvent.change(textarea, {
      target: { value: "Cliente pidió entrega en domicilio alterno." },
    });
    vi.setSystemTime(new Date("2026-12-09T15:05:00.000Z"));
    await user.click(screen.getByRole("button", { name: "Confirmar cierre" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Error temporal al cerrar.",
    );
    expect(port.ejecutarComandoFolioCalls).toHaveLength(2);
    expect(
      port.ejecutarComandoFolioCalls[1].identidad.claveIdempotencia,
    ).not.toBe(port.ejecutarComandoFolioCalls[0].identidad.claveIdempotencia);
    expect(
      port.ejecutarComandoFolioCalls[1].identidad.deviceCreatedAt,
    ).not.toBe(port.ejecutarComandoFolioCalls[0].identidad.deviceCreatedAt);

    // Reintentar sin editar conserva exactamente la misma clave y deviceCreatedAt.
    port.queueError(
      "ejecutarComandoFolio",
      new DomainError("http_500", "Error temporal persistente."),
    );
    vi.setSystemTime(new Date("2026-12-09T15:07:00.000Z"));
    await user.click(screen.getByRole("button", { name: "Reintentar cierre" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Error temporal persistente.",
    );
    expect(port.ejecutarComandoFolioCalls).toHaveLength(3);
    expect(port.ejecutarComandoFolioCalls[2].identidad).toEqual(
      port.ejecutarComandoFolioCalls[1].identidad,
    );

    // Editar la justificación de nuevo genera otra clave y deviceCreatedAt.
    fireEvent.change(textarea, {
      target: { value: "Cliente confirmó entrega en domicilio alterno." },
    });
    vi.setSystemTime(new Date("2026-12-09T15:09:00.000Z"));
    await user.click(screen.getByRole("button", { name: "Confirmar cierre" }));

    await waitFor(() => {
      expect(port.ejecutarComandoFolioCalls).toHaveLength(4);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
    expect(
      port.ejecutarComandoFolioCalls[3].identidad.claveIdempotencia,
    ).not.toBe(port.ejecutarComandoFolioCalls[2].identidad.claveIdempotencia);
    expect(
      port.ejecutarComandoFolioCalls[3].identidad.deviceCreatedAt,
    ).not.toBe(port.ejecutarComandoFolioCalls[2].identidad.deviceCreatedAt);
    expect(port.ejecutarComandoFolioCalls[3].comando).toEqual({
      tipo: "cerrar",
      justificacion_desvio: "Cliente confirmó entrega en domicilio alterno.",
    });
  });

  it("GarantiaAuditoriaTab bloquea el cierre si auditoria_entrega exige justificación y está vacía", async () => {
    const user = userEvent.setup();
    const port = new FakeGarantiasPort();
    const onSuccess = vi.fn();

    render(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <GarantiaAuditoriaTab
          garantia={makeFakeGarantia({
            id: "gar-desvio",
            estado: "entregado",
            acciones_disponibles: [
              { accion: "cerrar", etiqueta: "Cerrar garantía" },
            ],
          })}
          eventos={[]}
          auditoriaEntrega={makeFakeAuditoriaEntrega({
            resultado: "con_desvio",
            resultado_etiqueta: "Con desvío",
            distancia_m: 620,
            requiere_justificacion: true,
          })}
          permisos={["garantias:cerrar"]}
          etiqueta={(cat, cod) =>
            cat === "auditoria_gps" ? "Con desvío" : cod
          }
          domicilio="Av. Madero 420"
          onSuccess={onSuccess}
        />
      </GarantiasProvider>,
    );

    expect(
      screen.getByText("Justificación de desvío (requerida)"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Confirmar cierre" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "La justificación de desvío es obligatoria para cerrar la garantía.",
    );
    expect(port.ejecutarComandoFolioCalls).toHaveLength(0);

    const textarea = screen.getByRole("textbox", {
      name: "Justificación de desvío",
    });
    fireEvent.change(textarea, { target: { value: "   " } });
    await user.click(screen.getByRole("button", { name: "Confirmar cierre" }));
    expect(port.ejecutarComandoFolioCalls).toHaveLength(0);

    fireEvent.change(textarea, {
      target: { value: "Entrega autorizada en tienda." },
    });
    await user.click(screen.getByRole("button", { name: "Confirmar cierre" }));

    await waitFor(() => {
      expect(port.ejecutarComandoFolioCalls).toHaveLength(1);
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
    expect(port.ejecutarComandoFolioCalls[0].comando).toEqual({
      tipo: "cerrar",
      justificacion_desvio: "Entrega autorizada en tienda.",
    });
  });

  it("CancelarGarantiaDialog exige motivo (maxLength 500), conserva clave en reintento y la cambia al cerrar/reabrir", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-09T16:00:00.000Z"));

    const user = userEvent.setup();
    const port = new FakeGarantiasPort();
    port.queueError(
      "ejecutarComandoFolio",
      new DomainError("http_422", "No se pudo cancelar."),
    );
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();

    const { rerender } = render(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <CancelarGarantiaDialog
          garantiaId="gar-cancel"
          folio="GA-002799"
          open
          onOpenChange={onOpenChange}
          onSuccess={onSuccess}
        />
      </GarantiasProvider>,
    );

    const textarea = screen.getByRole("textbox", {
      name: "Motivo de cancelación",
    });
    expect(textarea.getAttribute("maxlength")).toBe("500");

    // Motivo vacío bloquea envío.
    await user.click(screen.getByRole("button", { name: "Cancelar garantía" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "La cancelación requiere un motivo.",
    );
    expect(port.ejecutarComandoFolioCalls).toHaveLength(0);

    // Envía con motivo, recibe 422 y reintenta conservando Idempotency-Key y deviceCreatedAt.
    port.queueError(
      "ejecutarComandoFolio",
      new DomainError("http_500", "Error temporal."),
    );
    fireEvent.change(textarea, {
      target: { value: "Cliente desistió de la garantía." },
    });
    await user.click(screen.getByRole("button", { name: "Cancelar garantía" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo cancelar.",
    );

    vi.setSystemTime(new Date("2026-12-09T16:05:00.000Z"));
    await user.click(
      screen.getByRole("button", { name: "Reintentar cancelación" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Error temporal.",
    );
    expect(port.ejecutarComandoFolioCalls).toHaveLength(2);
    expect(port.ejecutarComandoFolioCalls[1].identidad).toEqual(
      port.ejecutarComandoFolioCalls[0].identidad,
    );

    // Editar el motivo tras el fallo genera nueva Idempotency-Key y deviceCreatedAt.
    port.queueError(
      "ejecutarComandoFolio",
      new DomainError("http_422", "Motivo insuficiente."),
    );
    fireEvent.change(textarea, {
      target: { value: "Cliente cambió de opinión." },
    });
    vi.setSystemTime(new Date("2026-12-09T16:07:00.000Z"));
    await user.click(screen.getByRole("button", { name: "Cancelar garantía" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Motivo insuficiente.",
    );
    expect(port.ejecutarComandoFolioCalls).toHaveLength(3);
    expect(
      port.ejecutarComandoFolioCalls[2].identidad.claveIdempotencia,
    ).not.toBe(port.ejecutarComandoFolioCalls[1].identidad.claveIdempotencia);
    expect(
      port.ejecutarComandoFolioCalls[2].identidad.deviceCreatedAt,
    ).not.toBe(port.ejecutarComandoFolioCalls[1].identidad.deviceCreatedAt);

    // Cerrar con "Volver" y reabrir genera una clave nueva.
    await user.click(screen.getByRole("button", { name: "Volver" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);

    rerender(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <CancelarGarantiaDialog
          garantiaId="gar-cancel"
          folio="GA-002799"
          open={false}
          onOpenChange={onOpenChange}
          onSuccess={onSuccess}
        />
      </GarantiasProvider>,
    );
    rerender(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <CancelarGarantiaDialog
          garantiaId="gar-cancel"
          folio="GA-002799"
          open
          onOpenChange={onOpenChange}
          onSuccess={onSuccess}
        />
      </GarantiasProvider>,
    );

    fireEvent.change(
      screen.getByRole("textbox", { name: "Motivo de cancelación" }),
      { target: { value: "Cliente cambió de opinión." } },
    );
    vi.setSystemTime(new Date("2026-12-09T16:10:00.000Z"));
    await user.click(screen.getByRole("button", { name: "Cancelar garantía" }));

    await waitFor(() => expect(port.ejecutarComandoFolioCalls).toHaveLength(4));
    expect(
      port.ejecutarComandoFolioCalls[3].identidad.claveIdempotencia,
    ).not.toBe(port.ejecutarComandoFolioCalls[2].identidad.claveIdempotencia);
  });

  it("GarantiaDetalleModal toma Agregar artículo, Listo para entrega, Iniciar proceso, Cerrar y Cancelar de acciones_disponibles del folio", async () => {
    const user = userEvent.setup();
    const port = new FakeGarantiasPort();

    // 1) Folio de piso con artículo en listo_entrega y en proveedor: acciones_disponibles no trae marcar_listo_entrega ni cancelar.
    port.obtenerResponse = makeFakeDetalleGarantia({
      garantia: makeFakeGarantia({
        id: "gar-reglas",
        folio: "GA-2001",
        origen: "piso",
        estado: "en_proceso",
        articulos: [
          makeFakeArticulo({ etapa: "listo_entrega", ubicacion: "proveedor" }),
        ],
        acciones_disponibles: [
          { accion: "agregar_articulo", etiqueta: "Agregar artículo" },
        ],
        seguimiento: makeFakeSeguimiento({
          fase: 2,
          siguiente_paso: {
            accion: "avanzar_articulo",
            etiqueta: "Reingresar a inventario",
            etapa_destino: "reingresado_inventario",
          },
        }),
      }),
      eventos: [],
    });

    const { rerender } = render(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <GarantiaDetalleModal
          garantiaId="gar-reglas"
          revision={0}
          permisos={[
            "garantias:leer",
            "garantias:crear",
            "garantias:actualizar",
            "garantias:cerrar",
          ]}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </GarantiasProvider>,
    );

    const botonListoPiso = await screen.findByRole("button", {
      name: "Listo para entrega",
    });
    expect((botonListoPiso as HTMLButtonElement).disabled).toBe(true);
    expect(
      screen.queryByRole("button", { name: "Cancelar garantía" }),
    ).toBeNull();

    // 2) Folio en proceso con artículo en standby (no devuelto):
    //    siguiente_paso sugiere registrar_desenlace, pero acciones_disponibles del folio SÍ incluye marcar_listo_entrega y cancelar.
    port.obtenerResponse = makeFakeDetalleGarantia({
      garantia: makeFakeGarantia({
        id: "gar-reglas",
        folio: "GA-2001",
        origen: "cliente",
        estado: "en_proceso",
        articulos: [
          makeFakeArticulo({ etapa: "standby", ubicacion: "almacen_revision" }),
        ],
        acciones_disponibles: [
          { accion: "agregar_articulo", etiqueta: "Agregar artículo" },
          {
            accion: "marcar_listo_entrega",
            etiqueta: "Marcar listo para entrega",
          },
          { accion: "cancelar", etiqueta: "Cancelar garantía" },
        ],
        seguimiento: makeFakeSeguimiento({
          fase: 2,
          siguiente_paso: {
            accion: "registrar_desenlace",
            etiqueta: "Registrar destino",
            articulo_id: "articulo-1",
          },
        }),
      }),
      eventos: [],
    });

    rerender(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <GarantiaDetalleModal
          garantiaId="gar-reglas"
          revision={1}
          permisos={[
            "garantias:leer",
            "garantias:crear",
            "garantias:actualizar",
            "garantias:cerrar",
          ]}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </GarantiasProvider>,
    );

    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "Listo para entrega",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
    expect(
      screen.getByRole("button", { name: "Cancelar garantía" }),
    ).toBeInTheDocument();

    // 3) Folio abierto sin artículos: acciones_disponibles solo trae agregar_articulo y cancelar (no iniciar_proceso).
    port.obtenerResponse = makeFakeDetalleGarantia({
      garantia: makeFakeGarantia({
        id: "gar-reglas",
        folio: "GA-2001",
        estado: "abierto",
        articulos: [],
        acciones_disponibles: [
          { accion: "agregar_articulo", etiqueta: "Agregar artículo" },
          { accion: "cancelar", etiqueta: "Cancelar garantía" },
        ],
        seguimiento: makeFakeSeguimiento({
          fase: 1,
          siguiente_paso: {
            accion: "agregar_articulo",
            etiqueta: "Agregar artículo",
          },
        }),
      }),
      eventos: [],
    });

    rerender(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <GarantiaDetalleModal
          garantiaId="gar-reglas"
          revision={2}
          permisos={[
            "garantias:leer",
            "garantias:crear",
            "garantias:actualizar",
            "garantias:cerrar",
          ]}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </GarantiasProvider>,
    );

    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Iniciar proceso" }),
      ).toBeNull(),
    );

    await user.click(screen.getByRole("button", { name: "Agregar artículo" }));
    fireEvent.change(
      screen.getByRole("textbox", { name: "Clave del artículo" }),
      { target: { value: "MESA-01" } },
    );
    await user.click(screen.getByRole("button", { name: "Guardar artículo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Revisa la clave y la descripción del artículo.",
    );
    expect(port.agregarArticuloCalls).toHaveLength(0);

    // 4) Folio abierto con iniciar_proceso en acciones_disponibles: sí muestra Iniciar proceso.
    port.obtenerResponse = makeFakeDetalleGarantia({
      garantia: makeFakeGarantia({
        id: "gar-reglas",
        folio: "GA-2001",
        estado: "abierto",
        articulos: [makeFakeArticulo()],
        acciones_disponibles: [
          { accion: "agregar_articulo", etiqueta: "Agregar artículo" },
          { accion: "iniciar_proceso", etiqueta: "Iniciar proceso" },
          { accion: "cancelar", etiqueta: "Cancelar garantía" },
        ],
        seguimiento: makeFakeSeguimiento({
          fase: 1,
          siguiente_paso: {
            accion: "iniciar_proceso",
            etiqueta: "Iniciar proceso",
          },
        }),
      }),
      eventos: [],
    });

    rerender(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <GarantiaDetalleModal
          garantiaId="gar-reglas"
          revision={3}
          permisos={[
            "garantias:leer",
            "garantias:crear",
            "garantias:actualizar",
            "garantias:cerrar",
          ]}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </GarantiasProvider>,
    );

    expect(
      await screen.findByRole("button", { name: "Iniciar proceso" }),
    ).toBeInTheDocument();

    // 5) Folio entregado sin "cerrar" en acciones_disponibles: oculta "Ir a cerrar garantía" y "Cerrar garantía".
    port.obtenerResponse = makeFakeDetalleGarantia({
      garantia: makeFakeGarantia({
        id: "gar-reglas",
        folio: "GA-2001",
        estado: "entregado",
        articulos: [makeFakeArticulo({ etapa: "entregado" })],
        acciones_disponibles: [],
      }),
      eventos: [],
    });

    rerender(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <GarantiaDetalleModal
          garantiaId="gar-reglas"
          revision={4}
          permisos={[
            "garantias:leer",
            "garantias:crear",
            "garantias:actualizar",
            "garantias:cerrar",
          ]}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </GarantiasProvider>,
    );

    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Ir a cerrar garantía" }),
      ).toBeNull(),
    );
    await user.click(screen.getByRole("tab", { name: "Auditoría" }));
    expect(screen.queryByRole("button", { name: "Cerrar garantía" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Confirmar cierre" })).toBeNull();
  });

  it("GarantiaDetalleModal mantiene el folio visible sin esqueleto al refrescar por revision y reinicia error del footer al cambiar de folio", async () => {
    const user = userEvent.setup();
    const port = new FakeGarantiasPort();
    let resolverRefresco:
      | ((valor: ReturnType<typeof makeFakeDetalleGarantia>) => void)
      | undefined;

    const detalleInicial = makeFakeDetalleGarantia({
      garantia: makeFakeGarantia({
        id: "gar-refresh-1",
        folio: "GA-3001",
        estado: "en_proceso",
        cliente_nombre: "Cliente original",
        acciones_disponibles: [
          {
            accion: "marcar_listo_entrega",
            etiqueta: "Marcar listo para entrega",
          },
        ],
      }),
      eventos: [],
    });

    port.obtenerResponse = detalleInicial;

    const { rerender } = render(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <GarantiaDetalleModal
          garantiaId="gar-refresh-1"
          revision={0}
          permisos={["garantias:leer", "garantias:actualizar"]}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </GarantiasProvider>,
    );

    expect(await screen.findByText("GA-3001")).toBeInTheDocument();
    expect(screen.getByText("Cliente original")).toBeInTheDocument();

    port.obtenerResponse = () =>
      new Promise((resolve) => {
        resolverRefresco = resolve;
      });

    rerender(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <GarantiaDetalleModal
          garantiaId="gar-refresh-1"
          revision={1}
          permisos={["garantias:leer", "garantias:actualizar"]}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </GarantiasProvider>,
    );

    expect(screen.getByText("GA-3001")).toBeInTheDocument();
    expect(
      screen.queryByRole("status", { name: "Cargando detalle" }),
    ).toBeNull();

    resolverRefresco?.(
      makeFakeDetalleGarantia({
        garantia: makeFakeGarantia({
          id: "gar-refresh-1",
          folio: "GA-3001",
          estado: "en_proceso",
          cliente_nombre: "Cliente actualizado",
          acciones_disponibles: [
            {
              accion: "marcar_listo_entrega",
              etiqueta: "Marcar listo para entrega",
            },
          ],
        }),
        eventos: [],
      }),
    );

    expect(await screen.findByText("Cliente actualizado")).toBeInTheDocument();

    // Provocar error en footer de gar-refresh-1 y verificar que al cambiar garantiaId se reinicia.
    port.queueError(
      "ejecutarComandoFolio",
      new DomainError("http_422", "Error en folio 1."),
    );
    await user.click(
      screen.getByRole("button", { name: "Listo para entrega" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Confirmar listo para entrega" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Error en folio 1.",
    );
    expect(
      screen.getByRole("button", { name: "Reintentar listo para entrega" }),
    ).toBeInTheDocument();

    port.obtenerResponse = makeFakeDetalleGarantia({
      garantia: makeFakeGarantia({
        id: "gar-refresh-2",
        folio: "GA-3002",
        estado: "en_proceso",
        acciones_disponibles: [
          {
            accion: "marcar_listo_entrega",
            etiqueta: "Marcar listo para entrega",
          },
        ],
      }),
      eventos: [],
    });

    rerender(
      <GarantiasProvider port={port} catalogosIniciales={catalogos}>
        <GarantiaDetalleModal
          garantiaId="gar-refresh-2"
          revision={1}
          permisos={["garantias:leer", "garantias:actualizar"]}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </GarantiasProvider>,
    );

    expect(await screen.findByText("GA-3002")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Listo para entrega" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reintentar listo para entrega" }),
    ).toBeNull();
  });

  it("evita envíos duplicados ante doble clic rápido en confirmaciones de listo para entrega, cierre y cancelación", async () => {
    // 1) Confirmar listo para entrega (GarantiaDetalleModal)
    let resolverListo: ((valor: unknown) => void) | undefined;
    const portListo = new FakeGarantiasPort();
    const onSuccessListo = vi.fn();
    portListo.obtenerResponse = makeFakeDetalleGarantia({
      garantia: makeFakeGarantia({
        id: "gar-dc-listo",
        folio: "GA-4001",
        estado: "en_proceso",
        acciones_disponibles: [
          {
            accion: "marcar_listo_entrega",
            etiqueta: "Marcar listo para entrega",
          },
        ],
      }),
      eventos: [],
    });
    portListo.ejecutarComandoFolioResponse = () =>
      new Promise((resolve) => {
        resolverListo = resolve;
      });

    const { unmount: unmountListo } = render(
      <GarantiasProvider port={portListo} catalogosIniciales={catalogos}>
        <GarantiaDetalleModal
          garantiaId="gar-dc-listo"
          revision={0}
          permisos={["garantias:leer", "garantias:actualizar"]}
          onClose={vi.fn()}
          onSuccess={onSuccessListo}
        />
      </GarantiasProvider>,
    );

    const botonListo = await screen.findByRole("button", {
      name: "Listo para entrega",
    });
    fireEvent.click(botonListo);
    const botonConfirmarListo = screen.getByRole("button", {
      name: "Confirmar listo para entrega",
    });
    fireEvent.click(botonConfirmarListo);
    fireEvent.click(botonConfirmarListo);

    expect(portListo.ejecutarComandoFolioCalls).toHaveLength(1);
    resolverListo?.({ ok: true });
    await waitFor(() => {
      expect(onSuccessListo).toHaveBeenCalledTimes(1);
    });
    unmountListo();

    // 2) Confirmar cierre (GarantiaAuditoriaTab)
    let resolverCierre: ((valor: unknown) => void) | undefined;
    const portCierre = new FakeGarantiasPort();
    const onSuccessCierre = vi.fn();
    portCierre.ejecutarComandoFolioResponse = () =>
      new Promise((resolve) => {
        resolverCierre = resolve;
      });

    const { unmount: unmountCierre } = render(
      <GarantiasProvider port={portCierre} catalogosIniciales={catalogos}>
        <GarantiaAuditoriaTab
          garantia={makeFakeGarantia({
            id: "gar-dc-cierre",
            estado: "entregado",
            acciones_disponibles: [
              { accion: "cerrar", etiqueta: "Cerrar garantía" },
            ],
          })}
          eventos={[]}
          auditoriaEntrega={makeFakeAuditoriaEntrega({
            resultado: "sin_desvio",
            resultado_etiqueta: "Sin desvío",
            requiere_justificacion: false,
          })}
          permisos={["garantias:cerrar"]}
          etiqueta={(cat, cod) =>
            cat === "auditoria_gps" ? "Sin desvío" : cod
          }
          domicilio="Av. Madero 420"
          onSuccess={onSuccessCierre}
        />
      </GarantiasProvider>,
    );

    const botonConfirmarCierre = screen.getByRole("button", {
      name: "Confirmar cierre",
    });
    fireEvent.click(botonConfirmarCierre);
    fireEvent.click(botonConfirmarCierre);

    expect(portCierre.ejecutarComandoFolioCalls).toHaveLength(1);
    resolverCierre?.({ ok: true });
    await waitFor(() => {
      expect(onSuccessCierre).toHaveBeenCalledTimes(1);
    });
    unmountCierre();

    // 3) Cancelar garantía (CancelarGarantiaDialog)
    let resolverCancelar: ((valor: unknown) => void) | undefined;
    const portCancelar = new FakeGarantiasPort();
    const onSuccessCancelar = vi.fn();
    portCancelar.ejecutarComandoFolioResponse = () =>
      new Promise((resolve) => {
        resolverCancelar = resolve;
      });

    render(
      <GarantiasProvider port={portCancelar} catalogosIniciales={catalogos}>
        <CancelarGarantiaDialog
          garantiaId="gar-dc-cancel"
          folio="GA-4003"
          open
          onOpenChange={vi.fn()}
          onSuccess={onSuccessCancelar}
        />
      </GarantiasProvider>,
    );

    fireEvent.change(
      screen.getByRole("textbox", { name: "Motivo de cancelación" }),
      { target: { value: "Cliente solicitó cancelar." } },
    );
    const botonConfirmarCancelar = screen.getByRole("button", {
      name: "Cancelar garantía",
    });
    fireEvent.click(botonConfirmarCancelar);
    fireEvent.click(botonConfirmarCancelar);

    expect(portCancelar.ejecutarComandoFolioCalls).toHaveLength(1);
    resolverCancelar?.({ ok: true });
    await waitFor(() => {
      expect(onSuccessCancelar).toHaveBeenCalledTimes(1);
    });
  });
});

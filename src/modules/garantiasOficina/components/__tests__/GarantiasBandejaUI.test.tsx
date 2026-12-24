import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  makeFakeCatalogosGarantias,
  makeFakeContadoresGarantias,
  makeFakeGarantia,
} from "../../application/__tests__/fakeGarantiasPort";
import { renderConGarantias } from "../../test/renderConGarantias";
import {
  COLUMNAS_BANDEJA,
  COLUMNAS_VISIBLES_POR_DEFECTO,
} from "../columnasBandeja";
import {
  GarantiasEmptyState,
  GarantiasErrorState,
  GarantiasLoadingSkeleton,
} from "../GarantiasBandejaEstados";
import { GarantiasBandejaToolbar } from "../GarantiasBandejaToolbar";
import { GarantiasTabla } from "../GarantiasTabla";

describe("Componentes de bandeja (Toolbar, Tabla y Estados)", () => {
  const catalogos = makeFakeCatalogosGarantias();

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("GarantiasBandejaToolbar muestra título Garantías, envía búsqueda con Enter y maneja vistas dinámicas, densidad y columnas", async () => {
    const user = userEvent.setup();
    const onBusquedaChange = vi.fn();
    const onBuscarSubmit = vi.fn();
    const onLimpiarBusqueda = vi.fn();
    const onOrigenChange = vi.fn();
    const onVistaChange = vi.fn();
    const onDensidadChange = vi.fn();
    const onColumnasVisiblesChange = vi.fn();
    const onActualizar = vi.fn();

    renderConGarantias(
      <GarantiasBandejaToolbar
        busqueda="GA-002"
        onBusquedaChange={onBusquedaChange}
        onBuscarSubmit={onBuscarSubmit}
        onLimpiarBusqueda={onLimpiarBusqueda}
        origen=""
        onOrigenChange={onOrigenChange}
        opcionesOrigen={catalogos.origenes}
        vista=""
        onVistaChange={onVistaChange}
        contadores={makeFakeContadoresGarantias({
          todas: 21,
          vistas: [
            { codigo: "por_recibir", etiqueta: "Por recibir", total: 3 },
            { codigo: "en_revision", etiqueta: "En revisión", total: 5 },
            {
              codigo: "proveedor_taller",
              etiqueta: "Proveedor y taller",
              total: 7,
            },
            { codigo: "por_entregar", etiqueta: "Por entregar", total: 2 },
            { codigo: "por_cerrar", etiqueta: "Por cerrar", total: 4 },
          ],
        })}
        estado=""
        onEstadoChange={vi.fn()}
        opcionesEstado={catalogos.estados_detalle}
        etapa=""
        onEtapaChange={vi.fn()}
        opcionesEtapa={catalogos.etapas_detalle}
        ubicacion=""
        onUbicacionChange={vi.fn()}
        opcionesUbicacion={catalogos.ubicaciones_detalle}
        cliente=""
        onClienteChange={vi.fn()}
        clienteInvalido={false}
        desdeDia=""
        hastaDia=""
        onRangoFechasChange={vi.fn()}
        rangoValido
        filtrosAvanzadosActivos={0}
        onLimpiarFiltros={vi.fn()}
        cargandoCatalogos={false}
        catalogosDisponibles
        cargandoBandeja={false}
        onActualizar={onActualizar}
        densidad="normal"
        onDensidadChange={onDensidadChange}
        columnasVisibles={COLUMNAS_VISIBLES_POR_DEFECTO}
        onColumnasVisiblesChange={onColumnasVisiblesChange}
      />,
      { catalogos },
    );

    expect(
      screen.getByRole("heading", { name: "Garantías" }),
    ).toBeInTheDocument();

    const inputBuscar = screen.getByRole("textbox", {
      name: "Buscar garantías",
    });
    expect(inputBuscar.getAttribute("maxlength")).toBe("60");
    fireEvent.change(inputBuscar, { target: { value: "GA-0028" } });
    expect(onBusquedaChange).toHaveBeenCalledWith("GA-0028");
    expect(onBuscarSubmit).not.toHaveBeenCalled();

    fireEvent.submit(inputBuscar.closest("form") as HTMLFormElement);
    expect(onBuscarSubmit).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Limpiar búsqueda" }));
    expect(onLimpiarBusqueda).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "De un cliente" }));
    expect(onOrigenChange).toHaveBeenCalledWith("cliente");

    await user.click(
      screen.getByRole("button", { name: "Vistas de pendientes" }),
    );
    expect(
      screen.getByRole("menuitem", { name: /Por recibir.*3/ }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("menuitem", { name: /Proveedor y taller.*7/ }),
    );
    expect(onVistaChange).toHaveBeenCalledWith("proveedor_taller");

    await user.click(screen.getByRole("button", { name: "Compacta" }));
    expect(onDensidadChange).toHaveBeenCalledWith("compact");

    await user.click(screen.getByRole("button", { name: /Columnas/ }));
    expect(
      screen.getByText(
        `${COLUMNAS_VISIBLES_POR_DEFECTO.length} de ${COLUMNAS_BANDEJA.length}`,
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: "Ciudad" }));
    expect(onColumnasVisiblesChange).toHaveBeenCalledWith(
      COLUMNAS_VISIBLES_POR_DEFECTO.filter((c) => c !== "ciudad"),
    );

    await user.click(screen.getByRole("button", { name: "Restablecer" }));
    expect(onColumnasVisiblesChange).toHaveBeenCalledWith([
      ...COLUMNAS_VISIBLES_POR_DEFECTO,
    ]);

    await user.click(screen.getByRole("button", { name: "Actualizar" }));
    expect(onActualizar).toHaveBeenCalledTimes(1);
  });

  it("GarantiasBandejaToolbar impide ocultar la última columna visible", async () => {
    const user = userEvent.setup();
    const onColumnasVisiblesChange = vi.fn();

    renderConGarantias(
      <GarantiasBandejaToolbar
        busqueda=""
        onBusquedaChange={vi.fn()}
        onBuscarSubmit={vi.fn()}
        onLimpiarBusqueda={vi.fn()}
        origen=""
        onOrigenChange={vi.fn()}
        opcionesOrigen={catalogos.origenes}
        vista=""
        onVistaChange={vi.fn()}
        contadores={null}
        estado=""
        onEstadoChange={vi.fn()}
        opcionesEstado={catalogos.estados_detalle}
        etapa=""
        onEtapaChange={vi.fn()}
        opcionesEtapa={catalogos.etapas_detalle}
        ubicacion=""
        onUbicacionChange={vi.fn()}
        opcionesUbicacion={catalogos.ubicaciones_detalle}
        cliente=""
        onClienteChange={vi.fn()}
        clienteInvalido={false}
        desdeDia=""
        hastaDia=""
        onRangoFechasChange={vi.fn()}
        rangoValido
        filtrosAvanzadosActivos={0}
        onLimpiarFiltros={vi.fn()}
        cargandoCatalogos={false}
        catalogosDisponibles
        cargandoBandeja={false}
        onActualizar={vi.fn()}
        densidad="normal"
        onDensidadChange={vi.fn()}
        columnasVisibles={["folio"]}
        onColumnasVisiblesChange={onColumnasVisiblesChange}
      />,
      { catalogos },
    );

    await user.click(screen.getByRole("button", { name: /Columnas/ }));
    await user.click(screen.getByRole("checkbox", { name: "Garantía" }));
    expect(onColumnasVisiblesChange).not.toHaveBeenCalled();
  });

  it("GarantiasTabla pinta fecha DD/MM/AAAA, chip azul en Cliente y condiciona Cancelar garantía al permiso y estado", async () => {
    const user = userEvent.setup();
    const onAbrirDetalle = vi.fn();
    const onSolicitarCancelar = vi.fn();

    const gAbierta = makeFakeGarantia({
      id: "g-1",
      folio: "GA-002799",
      estado: "abierto",
      origen: "cliente",
      cliente_nombre: "José Luis Ramírez",
      ciudad: "Uruapan",
      created_at: "2026-11-15T18:00:00Z",
      acciones_disponibles: [
        { accion: "agregar_articulo", etiqueta: "Agregar artículo" },
        { accion: "cancelar", etiqueta: "Cancelar garantía" },
      ],
    });
    const gCerrada = makeFakeGarantia({
      id: "g-2",
      folio: "GA-002750",
      estado: "cerrado",
      origen: "piso",
      cliente_id: undefined,
      ciudad: "Uruapan",
      created_at: "2026-11-10T18:00:00Z",
      cerrado_en: "2026-12-03T18:00:00Z",
      acciones_disponibles: [],
    });
    const gEnProveedor = makeFakeGarantia({
      id: "g-3",
      folio: "GA-002760",
      estado: "en_proceso",
      origen: "cliente",
      created_at: "2026-11-12T18:00:00Z",
      articulos: [
        {
          id: "art-prov",
          garantia_id: "g-3",
          rol: "original",
          clave: "SOF-01",
          description: "Sofá en proveedor",
          etapa: "enviado_proveedor",
          ubicacion: "proveedor",
          created_at: "2026-11-12T18:00:00Z",
          updated_at: "2026-11-12T18:00:00Z",
          acciones_disponibles: [],
        },
      ],
      acciones_disponibles: [
        { accion: "agregar_articulo", etiqueta: "Agregar artículo" },
      ],
    });

    renderConGarantias(
      <GarantiasTabla
        items={[gAbierta, gCerrada, gEnProveedor]}
        catalogos={catalogos}
        etiqueta={(cat, cod) =>
          cat === "estado"
            ? cod === "abierto"
              ? "Abierto"
              : "Cerrado"
            : cod === "cliente"
              ? "Cliente"
              : "Piso"
        }
        columnasVisibles={COLUMNAS_VISIBLES_POR_DEFECTO}
        densidad="normal"
        permisos={["garantias:leer", "garantias:cerrar"]}
        seleccionadoId={null}
        onAbrirDetalle={onAbrirDetalle}
        onSolicitarCancelar={onSolicitarCancelar}
        tieneMas={false}
        cargandoMas={false}
        errorPaginacion={false}
        onCargarMas={vi.fn()}
      />,
      { catalogos },
    );

    expect(screen.getByText("15/11/2026")).toBeInTheDocument();
    const filas = screen.getAllByRole("row");
    const filaAbierta = filas[1];
    const chipCliente = within(filaAbierta).getByText("De un cliente");
    expect(chipCliente.className).toContain("text-sky-700");

    // Garantía de piso sin cliente_nombre: "Mueble de la tienda" en la columna
    // Cliente (nunca la ciudad) y "De la tienda" en el origen.
    const filaPiso = filas[2];
    expect(within(filaPiso).getByText("Mueble de la tienda")).toBeInTheDocument();
    expect(within(filaPiso).getByText("De la tienda")).toBeInTheDocument();
    expect(within(filaPiso).getByText("Uruapan")).toBeInTheDocument();

    await user.click(screen.getByText("GA-002799"));
    expect(onAbrirDetalle).toHaveBeenCalledWith("g-1");

    // Folio abierto + permiso garantias:cerrar => muestra Cancelar garantía.
    await user.click(
      screen.getByRole("button", { name: "Acciones de la garantía GA-002799" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Cancelar garantía" }),
    );
    expect(onSolicitarCancelar).toHaveBeenCalledWith(gAbierta);

    // Folio cerrado => no ofrece Cancelar garantía.
    await user.click(
      screen.getByRole("button", { name: "Acciones de la garantía GA-002750" }),
    );
    expect(
      screen.getByRole("menuitem", { name: "Ver detalle" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Cancelar garantía" }),
    ).toBeNull();

    // Folio en proceso con artículo en proveedor => no ofrece Cancelar garantía.
    await user.keyboard("{Escape}");
    await user.click(
      screen.getByRole("button", { name: "Acciones de la garantía GA-002760" }),
    );
    expect(
      screen.getByRole("menuitem", { name: "Ver detalle" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("menuitem", { name: "Cancelar garantía" }),
    ).toBeNull();
  });

  it("GarantiasBandejaEstados renderiza esqueleto, vacío (con/sin filtros) y error con Reintentar", () => {
    const onClearFilters = vi.fn();
    const onRetry = vi.fn();

    const { rerender } = renderConGarantias(
      <GarantiasLoadingSkeleton rows={4} />,
      { catalogos },
    );
    expect(
      screen.getByRole("status", { name: "Cargando garantías" }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("table")).getAllByRole("row"),
    ).toHaveLength(5); // 1 header + 4 filas

    rerender(
      <GarantiasEmptyState hasFilters onClearFilters={onClearFilters} />,
    );
    expect(screen.getByText("Sin resultados")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    expect(onClearFilters).toHaveBeenCalledTimes(1);

    rerender(
      <GarantiasErrorState message="Sin conexión" onRetry={onRetry} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "No se pudieron cargar las garantías",
    );
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

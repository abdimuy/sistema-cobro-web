import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  makeFakeCatalogosGarantias,
  makeFakeGarantia,
} from "../../application/__tests__/fakeGarantiasPort";
import { renderConGarantias } from "../../test/renderConGarantias";
import { COLUMNAS_BANDEJA, COLUMNAS_VISIBLES_POR_DEFECTO } from "../columnasBandeja";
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

  it("GarantiasBandejaToolbar controla búsqueda, origen, vistas con contadores, densidad y columnas", async () => {
    const user = userEvent.setup();
    const onBusquedaChange = vi.fn();
    const onOrigenChange = vi.fn();
    const onVistaChange = vi.fn();
    const onDensidadChange = vi.fn();
    const onColumnasVisiblesChange = vi.fn();
    const onActualizar = vi.fn();

    renderConGarantias(
      <GarantiasBandejaToolbar
        busqueda="GA-002"
        onBusquedaChange={onBusquedaChange}
        origen=""
        onOrigenChange={onOrigenChange}
        opcionesOrigen={catalogos.origenes}
        vista="todas"
        onVistaChange={onVistaChange}
        contadoresVistas={{
          todas: 21,
          por_recibir: 3,
          en_revision: 5,
          proveedor_y_taller: 7,
          por_entregar: 2,
          por_cerrar: 4,
        }}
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

    await user.click(screen.getByRole("button", { name: "Limpiar búsqueda" }));
    expect(onBusquedaChange).toHaveBeenCalledWith("");

    await user.click(screen.getByRole("button", { name: "Cliente" }));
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
    expect(onVistaChange).toHaveBeenCalledWith("proveedor_y_taller");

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
        origen=""
        onOrigenChange={vi.fn()}
        opcionesOrigen={catalogos.origenes}
        vista="todas"
        onVistaChange={vi.fn()}
        contadoresVistas={{
          todas: 0,
          por_recibir: 0,
          en_revision: 0,
          proveedor_y_taller: 0,
          por_entregar: 0,
          por_cerrar: 0,
        }}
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
    await user.click(screen.getByRole("checkbox", { name: "Folio" }));
    expect(onColumnasVisiblesChange).not.toHaveBeenCalled();
  });

  it("GarantiasTabla abre detalle al hacer clic y condiciona Cancelar garantía en el menú ⋯ al permiso y estado", async () => {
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
    });
    const gCerrada = makeFakeGarantia({
      id: "g-2",
      folio: "GA-002750",
      estado: "cerrado",
      origen: "piso",
      cerrado_en: "2026-12-03T18:00:00Z",
    });

    renderConGarantias(
      <GarantiasTabla
        items={[gAbierta, gCerrada]}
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

    await user.click(screen.getByText("GA-002799"));
    expect(onAbrirDetalle).toHaveBeenCalledWith("g-1");

    // Folio abierto + permiso garantias:cerrar => muestra Cancelar garantía.
    await user.click(
      screen.getByRole("button", { name: "Acciones del folio GA-002799" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Cancelar garantía" }),
    );
    expect(onSolicitarCancelar).toHaveBeenCalledWith(gAbierta);

    // Folio cerrado => no ofrece Cancelar garantía.
    await user.click(
      screen.getByRole("button", { name: "Acciones del folio GA-002750" }),
    );
    expect(screen.getByRole("menuitem", { name: "Ver detalle" })).toBeInTheDocument();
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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  makeFakeCatalogosGarantias,
  makeFakeContadoresGarantias,
  makeFakeRutaArticulo,
} from "../../application/__tests__/fakeGarantiasPort";
import { rangoFiltroGarantias } from "../../domain/fechas";
import { renderConGarantias } from "../../test/renderConGarantias";
import { GarantiasOficinaScreen } from "../GarantiasOficinaScreen";

const mocks = vi.hoisted(() => ({
  permisos: vi.fn(),
  bandeja: vi.fn(),
  contadores: vi.fn(),
  detalle: vi.fn(),
  catalogos: vi.fn(),
}));

vi.mock("../../presentation/hooks/usePermisosGarantias", () => ({
  usePermisosGarantias: mocks.permisos,
}));

vi.mock("../../presentation/hooks/useGarantias", () => ({
  useBandejaGarantias: mocks.bandeja,
  useDetalleGarantia: mocks.detalle,
}));

vi.mock("../../presentation/hooks/useContadoresGarantias", () => ({
  useContadoresGarantias: mocks.contadores,
}));

vi.mock("../../presentation/hooks/useCatalogosGarantias", () => ({
  useCatalogosGarantias: mocks.catalogos,
}));

vi.mock("../AccionesArticuloRow", () => ({
  AccionesArticuloRow: () => <div>Acciones de artículo</div>,
}));

vi.mock("../VisorImagenGarantia", () => ({
  VisorImagenGarantia: ({ esFirma }: { esFirma?: boolean }) => (
    <div>{esFirma ? "Visor de firma" : "Visor de evidencia"}</div>
  ),
}));

const garantia = {
  id: "garantia-1",
  folio: "G-001",
  origen: "cliente",
  cliente_id: 15,
  cliente_nombre: "Luis Torres",
  ciudad: "Morelia",
  estado: "abierto",
  description: "Garantía de prueba",
  abierto_por: "usuario-1",
  created_at: "2026-11-13T14:00:00Z",
  updated_at: "2026-11-13T14:00:00Z",
  articulos: [],
  acciones_disponibles: [],
};

const garantia2 = {
  ...garantia,
  id: "garantia-2",
  folio: "G-002",
  estado: "cerrado",
  cerrado_en: "2026-11-15T18:00:00Z",
  description: "Segunda garantía",
};

const detalle = {
  garantia,
  eventos: [],
};

function montarPantalla() {
  const { catalogos } = mocks.catalogos();
  mocks.catalogos.mockClear();
  return renderConGarantias(<GarantiasOficinaScreen />, {
    catalogos: catalogos ?? null,
  });
}

function seleccionarFiltro(label: string, opcionLabel: string) {
  fireEvent.click(screen.getByRole("combobox", { name: label }));
  fireEvent.click(screen.getByRole("option", { name: opcionLabel }));
}

describe("GarantiasOficinaScreen", () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    window.localStorage.clear();

    mocks.permisos.mockReturnValue({
      permisos: ["garantias:leer"],
      cargando: false,
      error: null,
    });

    mocks.catalogos.mockReturnValue({
      catalogos: makeFakeCatalogosGarantias(),
      cargando: false,
      error: null,
    });

    mocks.bandeja.mockReturnValue({
      pagina: {
        items: [garantia],
        next_cursor: "cursor-2",
        has_more: true,
      },
      cargando: false,
      error: null,
    });

    mocks.contadores.mockReturnValue({
      contadores: makeFakeContadoresGarantias(),
      cargando: false,
      error: null,
    });

    mocks.detalle.mockImplementation((id: string | null) => ({
      detalle: id === "garantia-1" ? detalle : null,
      cargando: false,
      error: null,
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("espera los permisos antes de montar la bandeja", () => {
    mocks.permisos.mockReturnValue({
      permisos: [],
      cargando: true,
      error: null,
    });

    montarPantalla();

    expect(
      screen.getByText("Comprobando permisos de Garantías..."),
    ).toBeInTheDocument();
    expect(mocks.bandeja).not.toHaveBeenCalled();
    expect(mocks.catalogos).not.toHaveBeenCalled();
  });

  it("bloquea la bandeja si falla la consulta de permisos", () => {
    mocks.permisos.mockReturnValue({
      permisos: [],
      cargando: false,
      error: "HTTP 401",
    });

    montarPantalla();

    expect(screen.getByRole("alert").textContent).toContain("HTTP 401");
    expect(mocks.bandeja).not.toHaveBeenCalled();
  });

  it("impide consultar garantías sin permiso de lectura", () => {
    mocks.permisos.mockReturnValue({
      permisos: ["garantias:crear"],
      cargando: false,
      error: null,
    });

    montarPantalla();

    expect(
      screen.getByText("No tienes permiso para consultar garantías."),
    ).toBeInTheDocument();
    expect(mocks.bandeja).not.toHaveBeenCalled();
  });

  it("muestra la bandeja en tabla con un folio autorizado y responde al filtro Estado", async () => {
    const user = userEvent.setup();
    const respAbierto = {
      pagina: {
        items: [garantia],
        next_cursor: "",
        has_more: false,
      },
      cargando: false,
      error: null,
    };
    const respCerrado = {
      pagina: {
        items: [garantia2],
        next_cursor: "",
        has_more: false,
      },
      cargando: false,
      error: null,
    };

    mocks.bandeja.mockImplementation((filtros: Record<string, unknown>) =>
      filtros.estado === "cerrado" ? respCerrado : respAbierto,
    );

    montarPantalla();

    expect(screen.getByRole("heading", { name: "Garantías" })).toBeInTheDocument();
    expect(screen.getByText("G-001")).toBeInTheDocument();
    expect(mocks.bandeja).toHaveBeenCalledWith({}, undefined, 0);

    await user.click(screen.getByRole("button", { name: /^Filtros/ }));
    seleccionarFiltro("Estado", "Cerrado");

    expect(mocks.bandeja).toHaveBeenLastCalledWith(
      { estado: "cerrado" },
      undefined,
      0,
    );
    expect(screen.getByText("G-002")).toBeInTheDocument();
    expect(screen.queryByText("G-001")).toBeNull();
  });

  it("abre el detalle modal al hacer clic en un folio con artículos, ruta e historial", async () => {
    const user = userEvent.setup();
    const respConContenido = {
      detalle: {
        garantia: {
          ...garantia,
          articulos: [
            {
              id: "art-1",
              garantia_id: "garantia-1",
              rol: "original",
              clave: "SAL-01",
              description: "Sillón gris",
              etapa: "registrado",
              ubicacion: "domicilio_cliente",
              created_at: "2026-11-13T14:00:00Z",
              updated_at: "2026-11-13T14:00:00Z",
              ruta_articulo: makeFakeRutaArticulo(),
            },
          ],
        },
        eventos: [
          {
            id: "evt-1",
            garantia_id: "garantia-1",
            tipo: "folio_abierto",
            description: "Folio registrado en oficina",
            usuario: "usuario-1",
            created_at: "2026-11-13T14:05:00Z",
            device_created_at: "2026-11-13T14:05:00Z",
            clave_idempotencia: "idem-creacion",
            imagenes: [],
          },
        ],
      },
      cargando: false,
      error: null,
    };
    const respVacio = {
      detalle: null,
      cargando: false,
      error: null,
    };

    mocks.detalle.mockImplementation((id: string | null) =>
      id === "garantia-1" ? respConContenido : respVacio,
    );

    montarPantalla();

    await user.click(screen.getByText("G-001"));

    expect(mocks.detalle).toHaveBeenLastCalledWith("garantia-1", 0);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("SAL-01")).toBeInTheDocument();
    expect(within(dialog).getAllByText("Sillón gris").length).toBeGreaterThanOrEqual(
      1,
    );
    expect(within(dialog).getByText("Ruta del artículo")).toBeInTheDocument();
    expect(within(dialog).getByText("Acciones de artículo")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("tab", { name: /Historial/ }));
    expect(
      within(dialog).getByText("Folio registrado en oficina"),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("tab", { name: "Auditoría" }));
    expect(within(dialog).getByText("Cierre y auditoría")).toBeInTheDocument();
  });

  it("filtra por búsqueda q y menú Vistas de pendientes con contadores", async () => {
    const user = userEvent.setup();
    const folioTaller = {
      ...garantia,
      id: "gar-taller",
      folio: "G-900",
      estado: "en_proceso",
      seguimiento: {
        fase: 2,
        fase_etiqueta: "En proceso",
        en_fase_desde: "2026-11-13T14:00:00Z",
        dias_en_fase: 2,
        detenido: false,
        ultimo_movimiento: "2026-11-13T14:00:00Z",
        dias_sin_movimiento: 2,
        vista: { codigo: "proveedor_taller", etiqueta: "Proveedor y taller" },
        grupo_app: { codigo: "en_oficina", etiqueta: "En la oficina" },
        hitos: [],
      },
      articulos: [
        {
          id: "art-taller",
          garantia_id: "gar-taller",
          rol: "original",
          clave: "LAV-19",
          description: "Lavadora 19 kg",
          ruta: "taller",
          etapa: "en_taller",
          ubicacion: "taller",
          created_at: "2026-11-13T14:00:00Z",
          updated_at: "2026-11-13T14:00:00Z",
        },
      ],
    };

    const contadores = {
      todas: 10,
      vistas: [
        { codigo: "por_recibir", etiqueta: "Por recibir", total: 2 },
        { codigo: "en_revision", etiqueta: "En revisión", total: 1 },
        { codigo: "proveedor_taller", etiqueta: "Proveedor y taller", total: 4 },
        { codigo: "por_entregar", etiqueta: "Por entregar", total: 2 },
        { codigo: "por_cerrar", etiqueta: "Por cerrar", total: 1 },
      ],
    };
    mocks.contadores.mockReturnValue({
      contadores,
      cargando: false,
      error: null,
    });

    const respTodas = {
      pagina: {
        items: [garantia, folioTaller],
        next_cursor: "",
        has_more: false,
      },
      cargando: false,
      error: null,
    };
    const respTaller = {
      pagina: {
        items: [folioTaller],
        next_cursor: "",
        has_more: false,
      },
      cargando: false,
      error: null,
    };

    mocks.bandeja.mockImplementation((filtros: Record<string, unknown>) =>
      filtros.vista === "proveedor_taller" ? respTaller : respTodas,
    );

    montarPantalla();

    await user.click(
      screen.getByRole("button", { name: "Vistas de pendientes" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: /Proveedor y taller.*4/ }),
    );

    expect(mocks.bandeja).toHaveBeenLastCalledWith(
      expect.objectContaining({ vista: "proveedor_taller" }),
      undefined,
      0,
    );
    expect(screen.getByText("G-900")).toBeInTheDocument();
    expect(screen.queryByText("G-001")).toBeNull();

    const inputBuscar = screen.getByRole("textbox", {
      name: "Buscar garantías",
    });
    expect(inputBuscar.getAttribute("maxlength")).toBe("60");

    vi.useFakeTimers();
    try {
      // Escribir reinicia el temporizador y no envía `q` en cada tecla (antes de 300 ms).
      fireEvent.change(inputBuscar, { target: { value: "LAV" } });
      act(() => {
        vi.advanceTimersByTime(200);
      });
      fireEvent.change(inputBuscar, { target: { value: "LAV-19" } });
      act(() => {
        vi.advanceTimersByTime(299);
      });

      expect(mocks.bandeja).toHaveBeenLastCalledWith(
        expect.not.objectContaining({ q: expect.anything() }),
        undefined,
        0,
      );
      expect(mocks.contadores).toHaveBeenLastCalledWith(
        expect.not.objectContaining({ q: expect.anything() }),
        0,
      );

      // A los 300 ms tras la última tecla envía el mismo `q` a bandeja y contadores.
      act(() => {
        vi.advanceTimersByTime(1);
      });

      expect(mocks.bandeja).toHaveBeenLastCalledWith(
        expect.objectContaining({ vista: "proveedor_taller", q: "LAV-19" }),
        undefined,
        0,
      );
      expect(mocks.contadores).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: "LAV-19" }),
        0,
      );

      // Enter envía de inmediato sin esperar 300 ms y Limpiar limpia ambos de inmediato.
      fireEvent.change(inputBuscar, { target: { value: "Salas" } });
      fireEvent.submit(inputBuscar.closest("form") as HTMLFormElement);
      expect(mocks.bandeja).toHaveBeenLastCalledWith(
        expect.objectContaining({ vista: "proveedor_taller", q: "Salas" }),
        undefined,
        0,
      );
      expect(mocks.contadores).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: "Salas" }),
        0,
      );

      fireEvent.click(screen.getByRole("button", { name: "Limpiar búsqueda" }));
      expect(mocks.bandeja).toHaveBeenLastCalledWith(
        expect.not.objectContaining({ q: expect.anything() }),
        undefined,
        0,
      );
      expect(mocks.contadores).toHaveBeenLastCalledWith(
        expect.not.objectContaining({ q: expect.anything() }),
        0,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("envía el cursor al presionar Cargar más", () => {
    montarPantalla();

    fireEvent.click(screen.getByRole("button", { name: "Cargar más" }));

    expect(mocks.bandeja).toHaveBeenLastCalledWith(
      expect.any(Object),
      "cursor-2",
      0,
    );
  });

  it("muestra estado vacío sin filtros y con filtros activos permite limpiarlos", async () => {
    const user = userEvent.setup();
    mocks.bandeja.mockReturnValue({
      pagina: {
        items: [],
        next_cursor: "",
        has_more: false,
      },
      cargando: false,
      error: null,
    });

    montarPantalla();

    expect(screen.getByText("No hay garantías")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Limpiar filtros" })).toBeNull();

    const grupoOrigen = screen.getByRole("group", {
      name: "Filtrar por origen",
    });
    await user.click(within(grupoOrigen).getByRole("button", { name: "De la tienda" }));

    expect(screen.getByText("Sin resultados")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    expect(mocks.bandeja).toHaveBeenLastCalledWith({}, undefined, 0);
  });

  it("acumula folios sin duplicar al presionar Cargar más", () => {
    const pagina1 = {
      pagina: {
        items: [garantia],
        next_cursor: "cursor-2",
        has_more: true,
      },
      cargando: false,
      error: null,
    };
    const pagina2 = {
      pagina: {
        items: [garantia, garantia2],
        next_cursor: "",
        has_more: false,
      },
      cargando: false,
      error: null,
    };

    mocks.bandeja.mockImplementation((_filtros, cursor?: string) =>
      cursor === "cursor-2" ? pagina2 : pagina1,
    );

    montarPantalla();

    expect(screen.getByText("Mostrando 1 garantía")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cargar más" }));

    expect(screen.getByText("G-001")).toBeInTheDocument();
    expect(screen.getByText("G-002")).toBeInTheDocument();
    expect(screen.getByText("Mostrando 2 garantías")).toBeInTheDocument();
    expect(
      (screen.getByRole("button", { name: "Cargar más" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it("reinicia la paginación al cambiar el origen desde el switch rápido", async () => {
    const user = userEvent.setup();
    montarPantalla();

    fireEvent.click(screen.getByRole("button", { name: "Cargar más" }));

    expect(mocks.bandeja).toHaveBeenLastCalledWith(
      expect.any(Object),
      "cursor-2",
      0,
    );

    const grupoOrigen = screen.getByRole("group", {
      name: "Filtrar por origen",
    });
    await user.click(within(grupoOrigen).getByRole("button", { name: "De la tienda" }));

    expect(mocks.bandeja).toHaveBeenLastCalledWith(
      expect.objectContaining({ origen: "piso" }),
      undefined,
      0,
    );
  });

  it("aplica filtros de etapa, ubicación, cliente y rango de fechas dentro del popover Filtros y los reenvía a contadores sin vista", async () => {
    const user = userEvent.setup();
    montarPantalla();

    await user.click(
      screen.getByRole("button", { name: "Vistas de pendientes" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: /Por recibir/ }),
    );

    await user.click(screen.getByRole("button", { name: /^Filtros/ }));

    seleccionarFiltro("Estado", "En proceso");
    seleccionarFiltro("Etapa", "Registrado");
    seleccionarFiltro("Ubicación", "Taller");

    fireEvent.change(screen.getByLabelText("ID cliente"), {
      target: { value: "15" },
    });

    fireEvent.change(screen.getByLabelText("Desde"), {
      target: { value: "2026-11-10" },
    });
    fireEvent.change(screen.getByLabelText("Hasta"), {
      target: { value: "2026-11-12" },
    });

    const filtrosEsperados = {
      estado: "en_proceso",
      etapa: "registrado",
      ubicacion: "taller",
      cliente_id: 15,
      ...rangoFiltroGarantias("2026-11-10", "2026-11-12"),
    };

    expect(mocks.bandeja).toHaveBeenLastCalledWith(
      expect.objectContaining({
        vista: "por_recibir",
        ...filtrosEsperados,
      }),
      undefined,
      0,
    );
    expect(mocks.contadores).toHaveBeenLastCalledWith(
      expect.objectContaining(filtrosEsperados),
      0,
    );
    expect(mocks.contadores).toHaveBeenLastCalledWith(
      expect.not.objectContaining({ vista: expect.anything() }),
      0,
    );

    fireEvent.change(screen.getByLabelText("Hasta"), {
      target: { value: "2026-11-05" },
    });

    expect(screen.getByRole("alert").textContent).toContain(
      "Verifica que «Desde» no sea posterior a «Hasta».",
    );
  });

  it("no pinta filas ni 'Otro estado' mientras no hay catálogo en el contexto", () => {
    mocks.catalogos.mockReturnValue({
      catalogos: null,
      cargando: true,
      error: null,
    });

    montarPantalla();

    expect(
      screen.getByRole("status", { name: "Cargando garantías" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("G-001")).toBeNull();
    expect(screen.queryByText("Otro estado")).toBeNull();
  });

  it("muestra estado de error de la bandeja con botón Reintentar", () => {
    mocks.bandeja.mockReturnValue({
      pagina: null,
      cargando: false,
      error: "Error 500",
    });

    montarPantalla();

    const alerta = screen.getByRole("alert");
    expect(alerta).toHaveTextContent("No se pudieron cargar las garantías");
    expect(alerta).toHaveTextContent("Error 500");
    expect(
      screen.getByRole("button", { name: "Reintentar" }),
    ).toBeInTheDocument();
  });

  it("pinta únicamente las opciones del catálogo inventado recibido del servidor", async () => {
    const user = userEvent.setup();
    mocks.catalogos.mockReturnValue({
      catalogos: makeFakeCatalogosGarantias({
        estados: ["estado_inventado_x"],
        etapas: ["etapa_inventada_y"],
        ubicaciones: ["ubicacion_inventada_z"],
        tipos_evento: ["evento_inventado"],
        transiciones: [
          {
            origen: "origen_inventado_w",
            etapa: "etapa_inventada_y",
            siguientes: ["etapa_inventada_2"],
          },
        ],
        estados_detalle: [
          { codigo: "estado_inventado_x", etiqueta: "Estado inventado X" },
        ],
        etapas_detalle: [
          { codigo: "etapa_inventada_y", etiqueta: "Etapa inventada Y" },
        ],
        ubicaciones_detalle: [
          { codigo: "ubicacion_inventada_z", etiqueta: "Ubicación inventada Z" },
        ],
        origenes: [
          { codigo: "origen_inventado_w", etiqueta: "Origen inventado W" },
        ],
      }),
      cargando: false,
      error: null,
    });

    montarPantalla();

    const grupoOrigen = screen.getByRole("group", {
      name: "Filtrar por origen",
    });
    const botonesOrigen = within(grupoOrigen)
      .getAllByRole("button")
      .map((b) => b.textContent ?? "");
    expect(botonesOrigen).toEqual(["Todos", "Origen inventado W"]);
    expect(botonesOrigen).not.toContain("De un cliente");
    expect(botonesOrigen).not.toContain("De la tienda");

    await user.click(screen.getByRole("button", { name: /^Filtros/ }));

    const leerOpcionesFiltro = (label: string) => {
      fireEvent.click(screen.getByRole("combobox", { name: label }));
      const opciones = screen
        .getAllByRole("option")
        .map((o) => o.textContent ?? "");
      fireEvent.click(screen.getByRole("option", { name: "Todos" }));
      return opciones;
    };

    const opcionesEstado = leerOpcionesFiltro("Estado");
    const opcionesEtapa = leerOpcionesFiltro("Etapa");
    const opcionesUbicacion = leerOpcionesFiltro("Ubicación");

    expect(opcionesEstado).toEqual(["Todos", "Estado inventado X"]);
    expect(opcionesEtapa).toEqual(["Todos", "Etapa inventada Y"]);
    expect(opcionesUbicacion).toEqual(["Todos", "Ubicación inventada Z"]);
    expect(opcionesEstado).not.toContain("Abierto");
    expect(opcionesEstado).not.toContain("estado_inventado_x");
  });

  it("muestra el detalle completo con firma, distancia de entrega, auditoría GPS y ruta del artículo", async () => {
    const user = userEvent.setup();
    const detalleCompleto = {
      garantia: {
        ...garantia,
        calle: "Av. Reforma",
        numero_exterior: "123",
        colonia: "Centro",
        ciudad: "León",
        codigo_postal: "37000",
        vigencia_hasta: "2026-12-31",
        gps_lat: 21.1234,
        gps_lon: -101.6789,
        cerrado_en: "2026-11-15T18:00:00Z",
        articulos: [
          {
            id: "art-1",
            garantia_id: "garantia-1",
            rol: "reemplazo",
            reemplaza_a: "art-0",
            clave: "SAL-100",
            description: "Sala modular",
            ruta: "taller",
            etapa: "reparado_taller",
            ubicacion: "taller",
            dictamen: "aceptada",
            desenlace: "reemplazado",
            created_at: "2026-11-13T14:00:00Z",
            updated_at: "2026-11-14T10:00:00Z",
            ruta_articulo: makeFakeRutaArticulo({
              tipo: "taller",
              tipo_etiqueta: "Taller",
            }),
          },
        ],
      },
      auditoria_entrega: {
        resultado: "con_desvio",
        resultado_etiqueta: "Con desvío",
        distancia_m: 42,
        entregado_en: "2026-11-15T17:30:00Z",
        requiere_justificacion: true,
      },
      eventos: [
        {
          id: "evt-1",
          garantia_id: "garantia-1",
          articulo_ref: "art-1",
          tipo: "folio_entregado",
          description: "Entrega en domicilio",
          usuario: "chofer-1",
          created_at: "2026-11-15T17:30:00Z",
          device_created_at: "2026-11-15T17:29:00Z",
          clave_idempotencia: "idem-1",
          distancia_entrega_m: 42,
          auditoria_gps: "con_desvio",
          gps_lat: 21.1235,
          gps_lon: -101.6788,
          imagenes: [
            {
              id: "img-1",
              tipo: "evidencia",
              descripcion: "Fachada",
              subida_por: "chofer-1",
              created_at: "2026-11-15T17:29:00Z",
              url: "/garantias/garantia-1/eventos/evt-1/imagenes/img-1",
            },
            {
              id: "img-2",
              tipo: "firma",
              descripcion: "Firma cliente",
              subida_por: "chofer-1",
              created_at: "2026-11-15T17:29:30Z",
              url: "/garantias/garantia-1/eventos/evt-1/imagenes/img-2",
            },
          ],
        },
      ],
    };

    mocks.detalle.mockImplementation((id: string | null) => ({
      detalle: id === "garantia-1" ? detalleCompleto : null,
      cargando: false,
      error: null,
    }));

    montarPantalla();
    await user.click(screen.getByText("G-001"));

    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByText("Av. Reforma 123, Centro, León, CP 37000"),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Ruta").parentElement?.textContent).toContain(
      "Taller",
    );

    await user.click(within(dialog).getByRole("tab", { name: /Historial/ }));
    expect(
      within(dialog).getByText(/Distancia de entrega: 42 m/),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Auditoría GPS:.*ubicación aproximada/i),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        /GPS \(ubicación aproximada\): 21\.1235, -101\.6788/i,
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Imágenes del evento (2)")).toBeInTheDocument();
    expect(within(dialog).getByText("Visor de evidencia")).toBeInTheDocument();
    expect(within(dialog).getByText("Visor de firma")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("tab", { name: "Auditoría" }));
    expect(
      within(dialog).getByText("Auditoría GPS de entregas"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Auditoría GPS:.*ubicación aproximada/i),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Distancia de entrega: 42 m/i),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("GPS de referencia (ubicación aproximada)"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("21.1234, -101.6789"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Consulta de folios, artículos y seguimiento de eventos."),
    ).toBeNull();
  });

  it("muestra Registro de folio cerrado, Cambio físico y Estado de cuenta etiquetado", async () => {
    const user = userEvent.setup();
    const detalleCerrado = {
      garantia: {
        ...garantia,
        estado: "cerrado",
        estado_cuenta: "saldo_pendiente",
        cerrado_en: "2026-11-15T18:00:00Z",
        articulos: [
          {
            id: "art-1",
            garantia_id: "garantia-1",
            rol: "original",
            clave: "SAL-100",
            description: "Sala modular",
            etapa: "cambio_autorizado",
            ubicacion: "almacen_revision",
            created_at: "2026-11-13T14:00:00Z",
            updated_at: "2026-11-14T10:00:00Z",
            ruta_articulo: makeFakeRutaArticulo({
              tipo: "taller",
              tipo_etiqueta: "Taller",
            }),
          },
        ],
      },
      auditoria_entrega: {
        resultado: "con_desvio",
        resultado_etiqueta: "Con desvío",
        distancia_m: 42,
        entregado_en: "2026-11-15T17:30:00Z",
        requiere_justificacion: true,
      },
      eventos: [
        {
          id: "evt-cambio",
          garantia_id: "garantia-1",
          articulo_ref: "art-1",
          tipo: "cambio_autorizado",
          description: "Cambio autorizado por oficina",
          usuario: "usuario-1",
          rol_decisor: "oficina",
          created_at: "2026-11-14T11:00:00Z",
          device_created_at: "2026-11-14T11:00:00Z",
          clave_idempotencia: "idem-cambio",
          imagenes: [],
        },
        {
          id: "evt-cierre",
          garantia_id: "garantia-1",
          tipo: "folio_cerrado",
          description: "Folio cerrado correctamente",
          usuario: "usuario-1",
          created_at: "2026-11-15T18:00:00Z",
          device_created_at: "2026-11-15T18:00:00Z",
          clave_idempotencia: "idem-cierre",
          imagenes: [],
        },
      ],
    };

    mocks.detalle.mockImplementation((id: string | null) => ({
      detalle: id === "garantia-1" ? detalleCerrado : null,
      cargando: false,
      error: null,
    }));

    montarPantalla();
    await user.click(screen.getByText("G-001"));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Saldo pendiente")).toBeInTheDocument();
    expect(within(dialog).queryByText("saldo_pendiente")).toBeNull();
    expect(
      within(dialog).getByText("Sustitución de artículo"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Cambio autorizado por oficina/),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("tab", { name: "Auditoría" }));
    expect(
      within(dialog).getByText("Registro de folio cerrado"),
    ).toBeInTheDocument();
  });

  it("conserva el orden exacto de eventos recibido en detalle.eventos", async () => {
    const user = userEvent.setup();
    mocks.detalle.mockImplementation((id: string | null) => ({
      detalle:
        id === "garantia-1"
          ? {
              garantia,
              auditoria_entrega: {
                resultado: "con_desvio",
                resultado_etiqueta: "Con desvío",
                entregado_en: "2026-11-15T17:30:00Z",
                requiere_justificacion: true,
              },
              eventos: [
                {
                  id: "evt-1",
                  garantia_id: "garantia-1",
                  tipo: "folio_abierto",
                  description: "Primer evento recibido",
                  usuario: "usuario-1",
                  created_at: "2026-11-13T14:00:00Z",
                  device_created_at: "2026-11-13T14:00:00Z",
                  clave_idempotencia: "idem-1",
                  imagenes: [],
                },
                {
                  id: "evt-2",
                  garantia_id: "garantia-1",
                  tipo: "nota",
                  description: "Segundo evento recibido",
                  usuario: "usuario-2",
                  created_at: "2026-11-13T15:00:00Z",
                  device_created_at: "2026-11-13T15:00:00Z",
                  clave_idempotencia: "idem-2",
                  imagenes: [],
                },
              ],
            }
          : null,
      cargando: false,
      error: null,
    }));

    montarPantalla();
    await user.click(screen.getByText("G-001"));

    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("tab", { name: /Historial/ }));

    const primero = within(dialog).getByText("Primer evento recibido");
    const segundo = within(dialog).getByText("Segundo evento recibido");

    expect(
      Boolean(
        primero.compareDocumentPosition(segundo) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
  });

  it("muestra ubicación aproximada en auditoría GPS aunque el evento no incluya gps_lat ni gps_lon", async () => {
    const user = userEvent.setup();
    mocks.detalle.mockImplementation((id: string | null) => ({
      detalle:
        id === "garantia-1"
          ? {
              garantia,
              auditoria_entrega: {
                resultado: "con_desvio",
                resultado_etiqueta: "Con desvío",
                entregado_en: "2026-11-15T17:30:00Z",
                requiere_justificacion: true,
              },
              eventos: [
                {
                  id: "evt-aud",
                  garantia_id: "garantia-1",
                  tipo: "folio_entregado",
                  description: "Entrega auditada sin coordenadas",
                  usuario: "chofer-1",
                  created_at: "2026-11-15T17:30:00Z",
                  device_created_at: "2026-11-15T17:29:00Z",
                  clave_idempotencia: "idem-aud",
                  auditoria_gps: "con_desvio",
                  imagenes: [],
                },
              ],
            }
          : null,
      cargando: false,
      error: null,
    }));

    montarPantalla();
    await user.click(screen.getByText("G-001"));

    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("tab", { name: /Historial/ }));
    expect(
      within(dialog).getByText(/Auditoría GPS:.*ubicación aproximada/i),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("tab", { name: "Auditoría" }));
    expect(
      within(dialog).getByText(/Auditoría GPS:.*ubicación aproximada/i),
    ).toBeInTheDocument();
  });
});

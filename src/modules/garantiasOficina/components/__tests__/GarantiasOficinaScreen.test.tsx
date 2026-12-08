import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { makeFakeCatalogosGarantias } from "../../application/__tests__/fakeGarantiasPort";
import { rangoFiltroGarantias } from "../../domain/fechas";
import { renderConGarantias } from "../../test/renderConGarantias";
import { GarantiasOficinaScreen } from "../GarantiasOficinaScreen";

const mocks = vi.hoisted(() => ({
  permisos: vi.fn(),
  bandeja: vi.fn(),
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

vi.mock("../../presentation/hooks/useCatalogosGarantias", () => ({
  useCatalogosGarantias: mocks.catalogos,
}));

vi.mock("../AccionesFolioHeader", () => ({
  AccionesFolioHeader: () => <div>Acciones de folio</div>,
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
  estado: "abierto",
  description: "Garantía de prueba",
  abierto_por: "usuario-1",
  created_at: "2026-11-13T14:00:00Z",
  updated_at: "2026-11-13T14:00:00Z",
  articulos: [],
};

const garantia2 = {
  ...garantia,
  id: "garantia-2",
  folio: "G-002",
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
    vi.clearAllMocks();

    mocks.permisos.mockReturnValue({
      permisos: ["garantias:leer"],
      cargando: false,
      error: null,
    });

    mocks.catalogos.mockReturnValue({
      catalogos: makeFakeCatalogosGarantias({
        estados: ["abierto", "cerrado"],
        etapas: ["registrado"],
        ubicaciones: ["taller"],
        tipos_evento: [],
        transiciones: [
          {
            origen: "cliente",
            etapa: "registrado",
            siguientes: ["en_revision"],
          },
          {
            origen: "piso",
            etapa: "registrado",
            siguientes: ["en_taller"],
          },
        ],
      }),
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

    mocks.detalle.mockImplementation((id: string | null) => ({
      detalle: id === "garantia-1" ? detalle : null,
      cargando: false,
      error: null,
    }));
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

  it("muestra la bandeja con un folio autorizado y responde al cambiar filtros", () => {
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

    expect(screen.getByText("Garantías de oficina")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /G-001/ })).toBeInTheDocument();
    expect(mocks.bandeja).toHaveBeenCalledWith({}, undefined, 0);

    seleccionarFiltro("Estado", "Cerrado");

    expect(mocks.bandeja).toHaveBeenLastCalledWith(
      { estado: "cerrado" },
      undefined,
      0,
    );
    expect(screen.getByRole("button", { name: /G-002/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /G-001/ })).toBeNull();
  });

  it("muestra el detalle al seleccionar un folio con artículos e historial", () => {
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
            },
          ],
        },
        eventos: [
          {
            id: "evt-1",
            garantia_id: "garantia-1",
            tipo: "creacion",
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

    fireEvent.click(screen.getByRole("button", { name: /G-001/ }));

    expect(mocks.detalle).toHaveBeenLastCalledWith("garantia-1", 0);
    expect(screen.getByText("Acciones de folio")).toBeInTheDocument();
    expect(screen.getByText(/SAL-01/)).toBeInTheDocument();
    expect(screen.getByText(/Sillón gris/)).toBeInTheDocument();
    expect(screen.getByText("Acciones de artículo")).toBeInTheDocument();
    expect(screen.getByText("Cierre y auditoría")).toBeInTheDocument();
    expect(screen.getByText("Historial de eventos")).toBeInTheDocument();
    expect(
      screen.getByText("Folio registrado en oficina"),
    ).toBeInTheDocument();
  });

  it("aplica los filtros seleccionados a la bandeja", () => {
    montarPantalla();

    seleccionarFiltro("Estado", "Cerrado");

    expect(mocks.bandeja).toHaveBeenLastCalledWith(
      expect.objectContaining({ estado: "cerrado" }),
      undefined,
      0,
    );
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

  it("muestra el mensaje de bandeja vacía", () => {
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

    expect(
      screen.getByText("No se encontraron garantías con esos filtros."),
    ).toBeInTheDocument();

    expect(
      (screen.getByRole("button", { name: "Cargar más" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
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

    expect(screen.getByText("Mostrando 1 folio")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cargar más" }));

    expect(screen.getByRole("button", { name: /G-001/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /G-002/ })).toBeInTheDocument();
    expect(screen.getByText("Mostrando 2 folios")).toBeInTheDocument();
    expect(
      (screen.getByRole("button", { name: "Cargar más" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it("reinicia la paginación al cambiar el origen", () => {
    montarPantalla();

    fireEvent.click(screen.getByRole("button", { name: "Cargar más" }));

    expect(mocks.bandeja).toHaveBeenLastCalledWith(
      expect.any(Object),
      "cursor-2",
      0,
    );

    seleccionarFiltro("Origen", "Piso de tienda");

    expect(mocks.bandeja).toHaveBeenLastCalledWith(
      expect.objectContaining({ origen: "piso" }),
      undefined,
      0,
    );
  });

  it("aplica filtros de etapa, ubicación y cliente", () => {
    montarPantalla();

    seleccionarFiltro("Etapa", "Registrado");
    seleccionarFiltro("Ubicación", "Taller");

    fireEvent.change(screen.getByLabelText("ID cliente"), {
      target: { value: "15" },
    });

    expect(mocks.bandeja).toHaveBeenLastCalledWith(
      expect.objectContaining({
        etapa: "registrado",
        ubicacion: "taller",
        cliente_id: 15,
      }),
      undefined,
      0,
    );
  });

  it("aplica filtros desde y hasta con rango de negocio y valida rangos invertidos", () => {
    montarPantalla();

    fireEvent.change(screen.getByLabelText("Desde"), {
      target: { value: "2026-11-10" },
    });
    fireEvent.change(screen.getByLabelText("Hasta"), {
      target: { value: "2026-11-12" },
    });

    expect(mocks.bandeja).toHaveBeenLastCalledWith(
      expect.objectContaining(rangoFiltroGarantias("2026-11-10", "2026-11-12")),
      undefined,
      0,
    );

    fireEvent.change(screen.getByLabelText("Hasta"), {
      target: { value: "2026-11-05" },
    });

    expect(screen.getByRole("alert").textContent).toContain(
      "El rango de fechas no es válido",
    );
  });

  it("muestra un error de catálogos sin ocultar la bandeja", () => {
    mocks.catalogos.mockReturnValue({
      catalogos: null,
      cargando: false,
      error: "No disponibles",
    });

    montarPantalla();

    expect(
      screen.getByText(/No se pudieron cargar los filtros/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /G-001/ })).toBeInTheDocument();
  });

  it("muestra un error de la bandeja", () => {
    mocks.bandeja.mockReturnValue({
      pagina: null,
      cargando: false,
      error: "Error 500",
    });

    montarPantalla();

    expect(screen.getByText("Error 500")).toBeInTheDocument();
  });

  it("pinta únicamente las opciones del catálogo inventado recibido del servidor", () => {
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

    const leerOpcionesFiltro = (label: string) => {
      fireEvent.click(screen.getByRole("combobox", { name: label }));
      const opciones = screen
        .getAllByRole("option")
        .map((o) => o.textContent ?? "");
      fireEvent.click(screen.getByRole("option", { name: "Todos" }));
      return opciones;
    };

    const opcionesEstado = leerOpcionesFiltro("Estado");
    const opcionesOrigen = leerOpcionesFiltro("Origen");
    const opcionesEtapa = leerOpcionesFiltro("Etapa");
    const opcionesUbicacion = leerOpcionesFiltro("Ubicación");

    expect(opcionesEstado).toEqual(["Todos", "Estado inventado X"]);
    expect(opcionesOrigen).toEqual(["Todos", "Origen inventado W"]);
    expect(opcionesEtapa).toEqual(["Todos", "Etapa inventada Y"]);
    expect(opcionesUbicacion).toEqual(["Todos", "Ubicación inventada Z"]);

    expect(opcionesEstado).not.toContain("Abierto");
    expect(opcionesEstado).not.toContain("estado_inventado_x");
    expect(opcionesOrigen).not.toContain("Cliente");
    expect(opcionesOrigen).not.toContain("Piso de tienda");
    expect(opcionesEtapa).not.toContain("Registrado");
    expect(opcionesUbicacion).not.toContain("Taller");
  });

  it("muestra el detalle completo con firma, distancia de entrega, auditoría GPS y ruta del artículo", () => {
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
          },
        ],
      },
      eventos: [
        {
          id: "evt-1",
          garantia_id: "garantia-1",
          articulo_ref: "art-1",
          tipo: "entrega",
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

    fireEvent.click(screen.getByRole("button", { name: /G-001/ }));

    expect(
      screen.getByText("Av. Reforma 123, Centro, León, CP 37000"),
    ).toBeInTheDocument();
    expect(screen.getByText("Ruta").parentElement?.textContent).toContain(
      "Taller",
    );
    expect(screen.getByText("Acciones de artículo")).toBeInTheDocument();
    expect(
      screen.getAllByText(/Distancia de entrega: 42 m/).length,
    ).toBeGreaterThan(0);
    const historial = screen.getByRole("region", {
      name: "Historial de eventos",
    });
    expect(
      within(historial).getByText(/Auditoría GPS:.*ubicación aproximada/i),
    ).toBeInTheDocument();
    expect(
      within(historial).getByText(
        /GPS \(ubicación aproximada\): 21\.1235, -101\.6788/i,
      ),
    ).toBeInTheDocument();

    const cierreAuditoria = screen.getByRole("region", {
      name: "Información de cierre y auditoría",
    });
    expect(
      within(cierreAuditoria).getByText("Auditoría GPS de entregas"),
    ).toBeInTheDocument();
    expect(
      within(cierreAuditoria).getByText(/Auditoría GPS:.*ubicación aproximada/i),
    ).toBeInTheDocument();
    expect(
      within(cierreAuditoria).getByText(
        /Coordenadas GPS \(ubicación aproximada\): 21\.1235, -101\.6788/i,
      ),
    ).toBeInTheDocument();

    expect(screen.getByText("Imágenes del evento (2)")).toBeInTheDocument();
    expect(screen.getByText("Visor de evidencia")).toBeInTheDocument();
    expect(screen.getByText("Visor de firma")).toBeInTheDocument();
    expect(
      screen.queryByText("Consulta de folios, artículos y seguimiento de eventos."),
    ).toBeNull();
  });

  it("muestra Registro de Folio cerrado, Cambio físico autorizado y Estado de cuenta etiquetado", () => {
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
          },
        ],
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
    fireEvent.click(screen.getByRole("button", { name: /G-001/ }));

    expect(screen.getByText("Saldo pendiente")).toBeInTheDocument();
    expect(screen.queryByText("saldo_pendiente")).toBeNull();
    expect(screen.getByText("Registro de folio cerrado")).toBeInTheDocument();
    expect(screen.getByText("Sustitución de artículo")).toBeInTheDocument();
    expect(
      screen.getByText("Cambio autorizado por oficina"),
    ).toBeInTheDocument();
  });

  it("conserva el orden exacto de eventos recibido en detalle.eventos", () => {
    mocks.detalle.mockImplementation((id: string | null) => ({
      detalle:
        id === "garantia-1"
          ? {
              garantia,
              eventos: [
                {
                  id: "evt-1",
                  garantia_id: "garantia-1",
                  tipo: "creacion",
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
                  tipo: "seguimiento",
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
    fireEvent.click(screen.getByRole("button", { name: /G-001/ }));

    const historial = screen.getByRole("region", {
      name: "Historial de eventos",
    });
    const primero = within(historial).getByText("Primer evento recibido");
    const segundo = within(historial).getByText("Segundo evento recibido");

    expect(
      Boolean(
        primero.compareDocumentPosition(segundo) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
  });

  it("muestra ubicación aproximada en auditoría GPS aunque el evento no incluya gps_lat ni gps_lon", () => {
    mocks.detalle.mockImplementation((id: string | null) => ({
      detalle:
        id === "garantia-1"
          ? {
              garantia,
              eventos: [
                {
                  id: "evt-aud",
                  garantia_id: "garantia-1",
                  tipo: "entrega",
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
    fireEvent.click(screen.getByRole("button", { name: /G-001/ }));

    const historial = screen.getByRole("region", {
      name: "Historial de eventos",
    });
    expect(
      within(historial).getByText(/Auditoría GPS:.*ubicación aproximada/i),
    ).toBeInTheDocument();
  });
});

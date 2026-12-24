import { useEffect, useMemo, useRef, useState } from "react";
import { PARAM_GARANTIA } from "../domain/rutaDeGarantia";
import type {
  ClaveCatalogoEtiquetas,
  OpcionCatalogo,
} from "../domain/catalogos";
import { esRangoFechasValido, rangoFiltroGarantias } from "../domain/fechas";
import type {
  FiltrosContadoresGarantias,
  FiltrosGarantias,
  Garantia,
  PaginaGarantias,
} from "../domain/garantia";
import {
  puedeAbrirGarantia,
  puedeAbrirGarantiaDeCliente,
  puedeLeerGarantias,
} from "../domain/permisos";
import { useCatalogosGarantiasContext } from "../presentation/context/useCatalogosGarantiasContext";
import { useCatalogosGarantias } from "../presentation/hooks/useCatalogosGarantias";
import { useContadoresGarantias } from "../presentation/hooks/useContadoresGarantias";
import { useBandejaGarantias } from "../presentation/hooks/useGarantias";
import { usePermisosGarantias } from "../presentation/hooks/usePermisosGarantias";
import { CancelarGarantiaDialog } from "./CancelarGarantiaDialog";
import { GarantiaDetalleModal } from "./GarantiaDetalleModal";
import {
  GarantiasEmptyState,
  GarantiasErrorState,
  GarantiasLoadingSkeleton,
} from "./GarantiasBandejaEstados";
import { GarantiasBandejaToolbar } from "./GarantiasBandejaToolbar";
import { GarantiasTabla } from "./GarantiasTabla";
import { NuevaGarantiaDialog } from "./NuevaGarantiaDialog";
import {
  cargarColumnasVisibles,
  cargarDensidad,
  guardarColumnasVisibles,
  guardarDensidad,
  type ColumnaGarantiaId,
  type DensidadBandeja,
} from "./columnasBandeja";

const RETARDO_BUSQUEDA_MS = 300;

function parsearClienteId(valor: string): number | undefined {
  const limpio = valor.trim();
  if (!limpio) return undefined;
  const numero = Number(limpio);
  return Number.isInteger(numero) && numero > 0 ? numero : undefined;
}

function deduplicarGarantias(
  existentes: readonly Garantia[],
  nuevas: readonly Garantia[],
): Garantia[] {
  const vistos = new Set(existentes.map((item) => item.id));
  const resultado = [...existentes];
  for (const item of nuevas) {
    if (!vistos.has(item.id)) {
      vistos.add(item.id);
      resultado.push(item);
    }
  }
  return resultado;
}

function construirOpcionesFiltro(
  detalle: readonly OpcionCatalogo[] | undefined,
  codigosRespaldo: readonly string[] | undefined,
  categoria: ClaveCatalogoEtiquetas,
  etiqueta: (categoria: ClaveCatalogoEtiquetas, codigo: string) => string,
): readonly OpcionCatalogo[] {
  const vistos = new Set<string>();
  const resultado: OpcionCatalogo[] = [];

  for (const item of detalle ?? []) {
    const codigo = item.codigo.trim();
    if (!codigo || vistos.has(codigo)) continue;
    vistos.add(codigo);
    const etiquetaLimpia = item.etiqueta.trim();
    resultado.push({
      codigo,
      etiqueta: etiquetaLimpia || etiqueta(categoria, codigo),
    });
  }

  for (const raw of codigosRespaldo ?? []) {
    const codigo = raw.trim();
    if (!codigo || vistos.has(codigo)) continue;
    vistos.add(codigo);
    resultado.push({
      codigo,
      etiqueta: etiqueta(categoria, codigo),
    });
  }

  return resultado;
}

function BandejaGarantiasAutorizada({
  permisos,
}: {
  permisos: readonly string[];
}) {
  useCatalogosGarantias();
  const {
    catalogos,
    cargandoCatalogos,
    errorCatalogos,
    catalogosListos,
    reintentarCatalogos,
    etiqueta,
  } = useCatalogosGarantiasContext();

  const [vista, setVista] = useState("");
  const [busquedaBorrador, setBusquedaBorrador] = useState("");
  const [busquedaAplicada, setBusquedaAplicada] = useState("");
  const [estado, setEstado] = useState("");
  const [origen, setOrigen] = useState("");
  const [etapa, setEtapa] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [cliente, setCliente] = useState("");
  const [clienteIdAplicado, setClienteIdAplicado] = useState<
    number | undefined
  >(undefined);
  const [desdeDia, setDesdeDia] = useState("");
  const [hastaDia, setHastaDia] = useState("");
  const [rangoFechasAplicado, setRangoFechasAplicado] = useState<
    Pick<FiltrosGarantias, "desde" | "hasta">
  >({});

  const [cursorActual, setCursorActual] = useState<string | undefined>(
    undefined,
  );
  const [itemsAcumulados, setItemsAcumulados] = useState<Garantia[]>([]);
  const [ultimoHasMore, setUltimoHasMore] = useState(false);
  const [ultimoNextCursor, setUltimoNextCursor] = useState("");
  // Una ventana abierta con /garantias?garantia=<id> arranca con ese detalle abierto.
  const [seleccionado, setSeleccionado] = useState<string | null>(() =>
    new URLSearchParams(window.location.search).get(PARAM_GARANTIA),
  );
  const [cancelarObjetivo, setCancelarObjetivo] = useState<Garantia | null>(
    null,
  );
  const [nuevaAbierta, setNuevaAbierta] = useState(false);
  const [revision, setRevision] = useState(0);
  const [reintentoBandeja, setReintentoBandeja] = useState(0);
  const ultimaPaginaRef = useRef<PaginaGarantias | null>(null);

  const [densidad, setDensidad] = useState<DensidadBandeja>(cargarDensidad);
  const [columnasVisibles, setColumnasVisibles] = useState<ColumnaGarantiaId[]>(
    cargarColumnasVisibles,
  );

  useEffect(() => {
    guardarDensidad(densidad);
  }, [densidad]);

  useEffect(() => {
    guardarColumnasVisibles(columnasVisibles);
  }, [columnasVisibles]);

  useEffect(() => {
    const limpia = busquedaBorrador.trim();
    if (limpia === busquedaAplicada) return;
    const temporizador = setTimeout(() => {
      setBusquedaAplicada(limpia);
      setCursorActual(undefined);
      setItemsAcumulados([]);
      setUltimoHasMore(false);
      setUltimoNextCursor("");
    }, RETARDO_BUSQUEDA_MS);
    return () => clearTimeout(temporizador);
  }, [busquedaBorrador, busquedaAplicada]);

  const clienteInvalido =
    cliente.trim() !== "" && parsearClienteId(cliente) === undefined;
  const rangoValido = esRangoFechasValido(desdeDia, hastaDia);

  const filtros: FiltrosGarantias = useMemo(
    () => ({
      ...(vista ? { vista } : {}),
      ...(busquedaAplicada ? { q: busquedaAplicada } : {}),
      ...(estado ? { estado } : {}),
      ...(origen ? { origen } : {}),
      ...(etapa ? { etapa } : {}),
      ...(ubicacion ? { ubicacion } : {}),
      ...(clienteIdAplicado !== undefined
        ? { cliente_id: clienteIdAplicado }
        : {}),
      ...rangoFechasAplicado,
    }),
    [
      vista,
      busquedaAplicada,
      estado,
      origen,
      etapa,
      ubicacion,
      clienteIdAplicado,
      rangoFechasAplicado,
    ],
  );

  const filtrosContadores: FiltrosContadoresGarantias = useMemo(
    () => ({
      ...(busquedaAplicada ? { q: busquedaAplicada } : {}),
      ...(estado ? { estado } : {}),
      ...(origen ? { origen } : {}),
      ...(etapa ? { etapa } : {}),
      ...(ubicacion ? { ubicacion } : {}),
      ...(clienteIdAplicado !== undefined
        ? { cliente_id: clienteIdAplicado }
        : {}),
      ...rangoFechasAplicado,
    }),
    [
      busquedaAplicada,
      estado,
      origen,
      etapa,
      ubicacion,
      clienteIdAplicado,
      rangoFechasAplicado,
    ],
  );

  const { pagina, cargando, error } = useBandejaGarantias(
    filtros,
    cursorActual,
    revision + reintentoBandeja,
  );

  const { contadores } = useContadoresGarantias(
    filtrosContadores,
    revision + reintentoBandeja,
  );

  useEffect(() => {
    if (!pagina) {
      ultimaPaginaRef.current = null;
      return;
    }
    if (pagina === ultimaPaginaRef.current) return;
    ultimaPaginaRef.current = pagina;

    setItemsAcumulados((anteriores) =>
      cursorActual === undefined
        ? deduplicarGarantias([], pagina.items)
        : deduplicarGarantias(anteriores, pagina.items),
    );
    setUltimoHasMore(pagina.has_more);
    setUltimoNextCursor(pagina.next_cursor ?? "");
  }, [pagina, cursorActual]);

  const opcionesEstado = useMemo(
    () =>
      construirOpcionesFiltro(
        catalogos?.estados_detalle,
        catalogos?.estados,
        "estado",
        etiqueta,
      ),
    [catalogos, etiqueta],
  );

  const opcionesOrigen = useMemo(
    () =>
      construirOpcionesFiltro(
        catalogos?.origenes,
        catalogos?.transiciones.map((t) => t.origen),
        "origen",
        etiqueta,
      ),
    [catalogos, etiqueta],
  );

  const opcionesEtapa = useMemo(
    () =>
      construirOpcionesFiltro(
        catalogos?.etapas_detalle,
        catalogos?.etapas,
        "etapa",
        etiqueta,
      ),
    [catalogos, etiqueta],
  );

  const opcionesUbicacion = useMemo(
    () =>
      construirOpcionesFiltro(
        catalogos?.ubicaciones_detalle,
        catalogos?.ubicaciones,
        "ubicacion",
        etiqueta,
      ),
    [catalogos, etiqueta],
  );

  function reiniciarPagina() {
    setCursorActual(undefined);
    setItemsAcumulados([]);
    setUltimoHasMore(false);
    setUltimoNextCursor("");
  }

  function cargarMas() {
    if (cargando || !ultimoHasMore || !ultimoNextCursor) return;
    if (cursorActual === ultimoNextCursor) {
      setReintentoBandeja((n) => n + 1);
      return;
    }
    setCursorActual(ultimoNextCursor);
  }

  function actualizarRangoFechas(nuevoDesde: string, nuevoHasta: string) {
    setDesdeDia(nuevoDesde);
    setHastaDia(nuevoHasta);
    if (!esRangoFechasValido(nuevoDesde, nuevoHasta)) {
      return;
    }
    const nuevoRango = rangoFiltroGarantias(nuevoDesde, nuevoHasta);
    if (
      nuevoRango.desde !== rangoFechasAplicado.desde ||
      nuevoRango.hasta !== rangoFechasAplicado.hasta
    ) {
      setRangoFechasAplicado(nuevoRango);
      reiniciarPagina();
    }
  }

  function confirmarBusqueda() {
    const limpia = busquedaBorrador.trim();
    if (limpia === busquedaAplicada) return;
    setBusquedaAplicada(limpia);
    reiniciarPagina();
  }

  function limpiarBusqueda() {
    setBusquedaBorrador("");
    if (busquedaAplicada !== "") {
      setBusquedaAplicada("");
      reiniciarPagina();
    }
  }

  function limpiarFiltros() {
    setVista("");
    setBusquedaBorrador("");
    setBusquedaAplicada("");
    setEstado("");
    setOrigen("");
    setEtapa("");
    setUbicacion("");
    setCliente("");
    setClienteIdAplicado(undefined);
    setDesdeDia("");
    setHastaDia("");
    setRangoFechasAplicado({});
    reiniciarPagina();
  }

  function reintentarCarga() {
    if (errorCatalogos) {
      reintentarCatalogos();
    }
    setReintentoBandeja((n) => n + 1);
  }

  function recargarTrasOperacion() {
    setCursorActual(undefined);
    setRevision((n) => n + 1);
  }

  const filtrosAvanzadosActivos =
    (estado ? 1 : 0) +
    (etapa ? 1 : 0) +
    (ubicacion ? 1 : 0) +
    (clienteIdAplicado !== undefined ? 1 : 0) +
    (rangoFechasAplicado.desde || rangoFechasAplicado.hasta ? 1 : 0);

  const hayFiltrosActivos =
    vista !== "" ||
    busquedaAplicada.length > 0 ||
    origen !== "" ||
    filtrosAvanzadosActivos > 0;

  const errorBloqueante = errorCatalogos ?? error;
  const esperandoCatalogoOBandeja =
    cargandoCatalogos ||
    !catalogosListos ||
    (cargando && itemsAcumulados.length === 0);

  return (
    <div className="flex h-full flex-col bg-background">
      <GarantiasBandejaToolbar
        busqueda={busquedaBorrador}
        onBusquedaChange={setBusquedaBorrador}
        onBuscarSubmit={confirmarBusqueda}
        onLimpiarBusqueda={limpiarBusqueda}
        origen={origen}
        onOrigenChange={(valor) => {
          setOrigen(valor);
          reiniciarPagina();
        }}
        opcionesOrigen={opcionesOrigen}
        vista={vista}
        onVistaChange={(nuevaVista) => {
          setVista(nuevaVista);
          reiniciarPagina();
        }}
        contadores={contadores}
        estado={estado}
        onEstadoChange={(valor) => {
          setEstado(valor);
          reiniciarPagina();
        }}
        opcionesEstado={opcionesEstado}
        etapa={etapa}
        onEtapaChange={(valor) => {
          setEtapa(valor);
          reiniciarPagina();
        }}
        opcionesEtapa={opcionesEtapa}
        ubicacion={ubicacion}
        onUbicacionChange={(valor) => {
          setUbicacion(valor);
          reiniciarPagina();
        }}
        opcionesUbicacion={opcionesUbicacion}
        cliente={cliente}
        onClienteChange={(nuevoValor) => {
          setCliente(nuevoValor);
          if (nuevoValor.trim() === "") {
            if (clienteIdAplicado !== undefined) {
              setClienteIdAplicado(undefined);
              reiniciarPagina();
            }
            return;
          }
          const nuevoId = parsearClienteId(nuevoValor);
          if (nuevoId !== undefined && nuevoId !== clienteIdAplicado) {
            setClienteIdAplicado(nuevoId);
            reiniciarPagina();
          }
        }}
        clienteInvalido={clienteInvalido}
        desdeDia={desdeDia}
        hastaDia={hastaDia}
        onRangoFechasChange={actualizarRangoFechas}
        rangoValido={rangoValido}
        filtrosAvanzadosActivos={filtrosAvanzadosActivos}
        onLimpiarFiltros={limpiarFiltros}
        cargandoCatalogos={cargandoCatalogos}
        catalogosDisponibles={catalogosListos}
        cargandoBandeja={cargando}
        onActualizar={reintentarCarga}
        densidad={densidad}
        onDensidadChange={setDensidad}
        columnasVisibles={columnasVisibles}
        onColumnasVisiblesChange={setColumnasVisibles}
        onNuevaGarantia={
          puedeAbrirGarantia(permisos) ? () => setNuevaAbierta(true) : undefined
        }
      />

      <main className="flex-1 overflow-auto px-4 py-4 sm:px-6 lg:px-8">
        {errorBloqueante && itemsAcumulados.length === 0 ? (
          <GarantiasErrorState
            message={errorBloqueante}
            onRetry={reintentarCarga}
          />
        ) : esperandoCatalogoOBandeja ? (
          <GarantiasLoadingSkeleton rows={10} />
        ) : itemsAcumulados.length === 0 ? (
          <GarantiasEmptyState
            hasFilters={hayFiltrosActivos}
            onClearFilters={limpiarFiltros}
          />
        ) : (
          <div className="space-y-3">
            {error && (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}
            <GarantiasTabla
              items={itemsAcumulados}
              catalogos={catalogos}
              etiqueta={etiqueta}
              columnasVisibles={columnasVisibles}
              densidad={densidad}
              permisos={permisos}
              seleccionadoId={seleccionado}
              onAbrirDetalle={setSeleccionado}
              onSolicitarCancelar={setCancelarObjetivo}
              tieneMas={ultimoHasMore && Boolean(ultimoNextCursor)}
              cargandoMas={cargando && Boolean(cursorActual)}
              errorPaginacion={Boolean(error && cursorActual)}
              onCargarMas={cargarMas}
            />
          </div>
        )}
      </main>

      <GarantiaDetalleModal
        key={seleccionado ?? "ninguna"}
        garantiaId={seleccionado}
        revision={revision}
        permisos={permisos}
        onClose={() => setSeleccionado(null)}
        onSuccess={recargarTrasOperacion}
      />

      <NuevaGarantiaDialog
        open={nuevaAbierta}
        puedeCliente={puedeAbrirGarantiaDeCliente(permisos)}
        onOpenChange={setNuevaAbierta}
        onCreada={(id) => {
          recargarTrasOperacion();
          setSeleccionado(id);
        }}
        onVerGarantia={setSeleccionado}
      />

      <CancelarGarantiaDialog
        garantiaId={cancelarObjetivo?.id ?? null}
        folio={cancelarObjetivo?.folio}
        open={cancelarObjetivo !== null}
        onOpenChange={(abierto) => {
          if (!abierto) setCancelarObjetivo(null);
        }}
        onSuccess={recargarTrasOperacion}
      />
    </div>
  );
}

export function GarantiasOficinaScreen() {
  const { permisos, cargando, error } = usePermisosGarantias();

  if (cargando) {
    return (
      <main className="p-6" role="status">
        Comprobando permisos de Garantías...
      </main>
    );
  }

  if (error) {
    return (
      <main className="p-6">
        <h1 className="text-xl font-semibold">Garantías</h1>
        <p role="alert" className="mt-3 text-destructive">
          No se pudieron verificar los permisos: {error}
        </p>
      </main>
    );
  }

  if (!puedeLeerGarantias(permisos)) {
    return (
      <main className="p-6">
        <h1 className="text-xl font-semibold">Garantías</h1>
        <p role="alert" className="mt-3">
          No tienes permiso para consultar garantías.
        </p>
      </main>
    );
  }

  return <BandejaGarantiasAutorizada permisos={permisos} />;
}

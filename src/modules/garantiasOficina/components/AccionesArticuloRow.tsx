import { ChevronDown } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  avanzarArticuloGarantia,
  ejecutarComandoArticuloGarantia,
} from "../application/usecases/comandos";
import type { OpcionCatalogo } from "../domain/catalogos";
import {
  nuevaIdentidadComando,
  type IdentidadComando,
  type SolicitudComandoArticulo,
  type TipoComandoArticulo,
  type UbicacionManualGarantia,
} from "../domain/comandos";
import type {
  AccionDisponibleGarantia,
  ArticuloGarantia,
  SiguientePasoGarantia,
} from "../domain/garantia";
import { puedeEjecutarComando } from "../domain/permisos";
import { mensajeErrorGarantias } from "../infrastructure/mappers/errorMapper";
import { useCatalogosGarantiasContext } from "../presentation/context/useCatalogosGarantiasContext";
import { useGarantiasPort } from "../presentation/context/useGarantiasPort";
import { obtenerOpcionesComandosArticulo } from "./opcionesComandosArticulo";

interface Props {
  garantiaId: string;
  articulo: ArticuloGarantia;
  permisos: readonly string[];
  onSuccess: () => void;
  onAgregarArticulo?: () => void;
}

type PanelArticulo = TipoComandoArticulo | null;

function obtenerPasoCierreDeAvance(
  articulo: ArticuloGarantia,
  destino: string,
): { readonly etapaDestino: string; readonly etiqueta: string } | null {
  const destinoLimpio = destino.trim();
  const accionDisponible = articulo.acciones_disponibles.find(
    (a) =>
      a.accion === "avanzar_articulo" &&
      a.etapa_destino?.trim() === destinoLimpio,
  );
  const etapaDisponible =
    accionDisponible?.etapa_destino?.trim() ??
    (articulo.siguiente_paso?.accion === "avanzar_articulo" &&
    articulo.siguiente_paso.etapa_destino?.trim() === destinoLimpio
      ? articulo.siguiente_paso.etapa_destino.trim()
      : "");

  if (!etapaDisponible) return null;

  const pasos = articulo.ruta_articulo?.pasos;
  if (!pasos || pasos.length === 0) return null;

  const ultimoPaso = pasos[pasos.length - 1];
  if (
    ultimoPaso.estado === "pendiente" &&
    ultimoPaso.codigo.trim() === etapaDisponible
  ) {
    return {
      etapaDestino: etapaDisponible,
      etiqueta: ultimoPaso.etiqueta.trim(),
    };
  }
  return null;
}

type ConfirmacionArticuloPendiente =
  | {
      readonly tipo: "comando";
      readonly comando: "no-devuelto" | "desenlace";
      readonly titulo: string;
      readonly descripcion: string;
      readonly botonConfirmar: string;
    }
  | {
      readonly tipo: "avanzar";
      readonly etapaDestino: string;
      readonly titulo: string;
      readonly descripcion: string;
      readonly botonConfirmar: string;
    };

type OperacionArticuloPendiente =
  | {
      tipo: "avanzar";
      etapaDestino: string;
      identidad: IdentidadComando;
    }
  | {
      tipo: "comando";
      comando: SolicitudComandoArticulo;
      identidad: IdentidadComando;
    };

type RutaComando = Extract<
  SolicitudComandoArticulo,
  { tipo: "diagnostico" }
>["ruta"];
type DictamenComando = Extract<
  SolicitudComandoArticulo,
  { tipo: "dictamen" }
>["dictamen"];
type DesenlaceComando = Extract<
  SolicitudComandoArticulo,
  { tipo: "desenlace" }
>["desenlace"];
type RolDecisorComando = NonNullable<
  Extract<SolicitudComandoArticulo, { tipo: "diagnostico" }>["rol_decisor"]
>;

const TEXTOS_ACCION_COMANDO: Record<
  TipoComandoArticulo,
  {
    enviar: string;
    enviando: string;
    reintentar: string;
  }
> = {
  diagnostico: {
    enviar: "Registrar diagnóstico",
    enviando: "Registrando...",
    reintentar: "Reintentar diagnóstico",
  },
  dictamen: {
    enviar: "Registrar dictamen",
    enviando: "Registrando...",
    reintentar: "Reintentar dictamen",
  },
  "cambio-fisico": {
    enviar: "Autorizar cambio físico",
    enviando: "Autorizando...",
    reintentar: "Reintentar cambio físico",
  },
  desenlace: {
    enviar: "Registrar destino",
    enviando: "Registrando...",
    reintentar: "Reintentar destino",
  },
  mover: {
    enviar: "Mover de ubicación",
    enviando: "Moviendo...",
    reintentar: "Reintentar movimiento",
  },
  "no-devuelto": {
    enviar: "Marcar no devuelto",
    enviando: "Marcando...",
    reintentar: "Reintentar no devuelto",
  },
};

function esCodigoEnCatalogo(
  lista: readonly OpcionCatalogo[],
  codigo: string,
): boolean {
  return codigo.length > 0 && lista.some((opcion) => opcion.codigo === codigo);
}

function mismoComandoArticulo(
  a: SolicitudComandoArticulo,
  b: SolicitudComandoArticulo,
): boolean {
  if (a.tipo !== b.tipo) return false;
  switch (a.tipo) {
    case "diagnostico":
      return (
        b.tipo === "diagnostico" &&
        a.ruta === b.ruta &&
        a.rol_decisor === b.rol_decisor
      );
    case "dictamen":
      return b.tipo === "dictamen" && a.dictamen === b.dictamen;
    case "cambio-fisico":
      return b.tipo === "cambio-fisico" && a.rol_decisor === b.rol_decisor;
    case "mover":
      return b.tipo === "mover" && a.ubicacion === b.ubicacion;
    case "no-devuelto":
      return b.tipo === "no-devuelto" && a.rol_decisor === b.rol_decisor;
    case "desenlace":
      return (
        b.tipo === "desenlace" &&
        a.desenlace === b.desenlace &&
        a.rol_decisor === b.rol_decisor
      );
  }
}

type AccionPrincipal =
  | {
      readonly kind: "avanzar-unico";
      readonly etapaDestino: string;
      readonly etiqueta: string;
    }
  | {
      readonly kind: "respuesta-cliente";
      readonly opciones: readonly AccionMenuArticulo[];
      readonly etiqueta: string;
    }
  | {
      readonly kind: "comando";
      readonly tipo: TipoComandoArticulo;
      readonly etiqueta: string;
    }
  | { readonly kind: "agregar-articulo"; readonly etiqueta: string };

type AccionMenuArticulo =
  | {
      readonly key: string;
      readonly kind: "avanzar";
      readonly etapaDestino: string;
      readonly etiqueta: string;
    }
  | {
      readonly key: string;
      readonly kind: "comando";
      readonly tipo: TipoComandoArticulo;
      readonly etiqueta: string;
    };

function mapearAccionDisponible(
  item: AccionDisponibleGarantia,
  puedeAvanzar: boolean,
  permisos: readonly string[],
): AccionMenuArticulo | null {
  const etiqueta = item.etiqueta.trim();
  if (!etiqueta) return null;

  switch (item.accion) {
    case "avanzar_articulo": {
      const etapaDestino = item.etapa_destino?.trim() ?? "";
      if (!puedeAvanzar || !etapaDestino) return null;
      return {
        key: `avanzar:${etapaDestino}`,
        kind: "avanzar",
        etapaDestino,
        etiqueta,
      };
    }
    case "registrar_diagnostico":
      return puedeEjecutarComando(permisos, "diagnostico")
        ? {
            key: "comando:diagnostico",
            kind: "comando",
            tipo: "diagnostico",
            etiqueta,
          }
        : null;
    case "registrar_dictamen":
      return puedeEjecutarComando(permisos, "dictamen")
        ? {
            key: "comando:dictamen",
            kind: "comando",
            tipo: "dictamen",
            etiqueta,
          }
        : null;
    case "cambio_fisico":
      return puedeEjecutarComando(permisos, "cambio-fisico")
        ? {
            key: "comando:cambio-fisico",
            kind: "comando",
            tipo: "cambio-fisico",
            etiqueta,
          }
        : null;
    case "registrar_desenlace":
      return puedeEjecutarComando(permisos, "desenlace")
        ? {
            key: "comando:desenlace",
            kind: "comando",
            tipo: "desenlace",
            etiqueta,
          }
        : null;
    case "mover_articulo":
      return puedeEjecutarComando(permisos, "mover")
        ? {
            key: "comando:mover",
            kind: "comando",
            tipo: "mover",
            etiqueta,
          }
        : null;
    case "no_devuelto":
      return puedeEjecutarComando(permisos, "no-devuelto")
        ? {
            key: "comando:no-devuelto",
            kind: "comando",
            tipo: "no-devuelto",
            etiqueta,
          }
        : null;
    default:
      return null;
  }
}

function coincideConAccionPrincipal(
  item: AccionMenuArticulo,
  accionPrincipal: AccionPrincipal | null,
): boolean {
  if (!accionPrincipal) return false;
  if (accionPrincipal.kind === "respuesta-cliente") {
    return accionPrincipal.opciones.some((opcion) => opcion.key === item.key);
  }
  if (item.kind === "avanzar") {
    return (
      accionPrincipal.kind === "avanzar-unico" &&
      accionPrincipal.etapaDestino === item.etapaDestino
    );
  }
  return (
    accionPrincipal.kind === "comando" && accionPrincipal.tipo === item.tipo
  );
}

function esOpcionRespuestaCliente(item: AccionMenuArticulo): boolean {
  return (
    item.kind === "avanzar" ||
    item.tipo === "cambio-fisico" ||
    item.tipo === "no-devuelto"
  );
}

function resolverAccionPrincipal(
  siguientePaso: SiguientePasoGarantia | undefined,
  puedeAvanzar: boolean,
  accionesDisponiblesPermitidas: readonly AccionMenuArticulo[],
  permisos: readonly string[],
  puedeAgregar: boolean,
): AccionPrincipal | null {
  if (!siguientePaso) return null;

  switch (siguientePaso.accion) {
    case "avanzar_articulo":
      if (!puedeAvanzar || !siguientePaso.etapa_destino) return null;
      return {
        kind: "avanzar-unico",
        etapaDestino: siguientePaso.etapa_destino,
        etiqueta: siguientePaso.etiqueta,
      };
    case "registrar_diagnostico":
      return puedeEjecutarComando(permisos, "diagnostico")
        ? {
            kind: "comando",
            tipo: "diagnostico",
            etiqueta: siguientePaso.etiqueta,
          }
        : null;
    case "registrar_dictamen":
      return puedeEjecutarComando(permisos, "dictamen")
        ? {
            kind: "comando",
            tipo: "dictamen",
            etiqueta: siguientePaso.etiqueta,
          }
        : null;
    case "cambio_fisico":
      return puedeEjecutarComando(permisos, "cambio-fisico")
        ? {
            kind: "comando",
            tipo: "cambio-fisico",
            etiqueta: siguientePaso.etiqueta,
          }
        : null;
    case "registrar_desenlace":
      return puedeEjecutarComando(permisos, "desenlace")
        ? {
            kind: "comando",
            tipo: "desenlace",
            etiqueta: siguientePaso.etiqueta,
          }
        : null;
    case "mover_articulo":
      return puedeEjecutarComando(permisos, "mover")
        ? {
            kind: "comando",
            tipo: "mover",
            etiqueta: siguientePaso.etiqueta,
          }
        : null;
    case "no_devuelto":
      return puedeEjecutarComando(permisos, "no-devuelto")
        ? {
            kind: "comando",
            tipo: "no-devuelto",
            etiqueta: siguientePaso.etiqueta,
          }
        : null;
    case "respuesta_cliente": {
      const opciones = accionesDisponiblesPermitidas.filter(
        esOpcionRespuestaCliente,
      );
      if (opciones.length === 0) return null;
      if (opciones.length === 1) {
        const unica = opciones[0];
        return unica.kind === "avanzar"
          ? {
              kind: "avanzar-unico",
              etapaDestino: unica.etapaDestino,
              etiqueta: unica.etiqueta,
            }
          : {
              kind: "comando",
              tipo: unica.tipo,
              etiqueta: unica.etiqueta,
            };
      }
      return {
        kind: "respuesta-cliente",
        opciones,
        etiqueta: siguientePaso.etiqueta,
      };
    }
    case "agregar_articulo":
      return puedeAgregar
        ? {
            kind: "agregar-articulo",
            etiqueta: siguientePaso.etiqueta,
          }
        : null;
    default:
      return null;
  }
}

export function AccionesArticuloRow({
  garantiaId,
  articulo,
  permisos,
  onSuccess,
  onAgregarArticulo,
}: Props) {
  const port = useGarantiasPort();
  const {
    etiqueta,
    rutas,
    dictamenes,
    desenlacesRegistrables,
    rolesDecisor,
    ubicacionesManuales,
  } = useCatalogosGarantiasContext();
  const opcionesComandos = useMemo(
    () =>
      obtenerOpcionesComandosArticulo({
        rutas,
        dictamenes,
        desenlacesRegistrables,
        rolesDecisor,
        ubicacionesManuales,
      }),
    [rutas, dictamenes, desenlacesRegistrables, rolesDecisor, ubicacionesManuales],
  );
  const ubicacionesDestino = useMemo(
    () =>
      opcionesComandos.ubicacionesManuales.filter(
        (opcion) =>
          opcion.codigo.trim().length > 0 &&
          opcion.codigo !== articulo.ubicacion,
      ),
    [opcionesComandos.ubicacionesManuales, articulo.ubicacion],
  );

  const puedeAvanzar = permisos.includes("garantias:actualizar");
  const puedeCrear = permisos.includes("garantias:crear");

  const accionesDisponiblesPermitidas = articulo.acciones_disponibles
    .map((item) => mapearAccionDisponible(item, puedeAvanzar, permisos))
    .filter((item): item is AccionMenuArticulo => item !== null);

  const accionPrincipal = resolverAccionPrincipal(
    articulo.siguiente_paso,
    puedeAvanzar,
    accionesDisponiblesPermitidas,
    permisos,
    puedeCrear && Boolean(onAgregarArticulo),
  );

  const [panel, setPanel] = useState<PanelArticulo>(null);
  const [valor, setValor] = useState("");
  const [rol, setRol] = useState("");
  const [pendiente, setPendiente] =
    useState<OperacionArticuloPendiente | null>(null);
  const [confirmacion, setConfirmacion] =
    useState<ConfirmacionArticuloPendiente | null>(null);
  const [enviando, setEnviando] = useState(false);
  const enviandoRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const accionesMenu = accionesDisponiblesPermitidas.filter(
    (item) => !coincideConAccionPrincipal(item, accionPrincipal),
  );

  const hayMasAcciones = accionesMenu.length > 0;

  if (!accionPrincipal && !hayMasAcciones) {
    return null;
  }

  function reiniciarEstado() {
    setPanel(null);
    setValor("");
    setRol("");
    setPendiente(null);
    setConfirmacion(null);
    setError(null);
  }

  function seleccionarPanel(nuevo: PanelArticulo) {
    if (enviando) return;
    setPanel((actual) => (actual === nuevo ? null : nuevo));
    setValor("");
    setRol("");
    setPendiente(null);
    setConfirmacion(null);
    setError(null);
  }

  async function ejecutar(operacion: OperacionArticuloPendiente) {
    if (enviandoRef.current || enviando) return;
    enviandoRef.current = true;
    setPendiente(operacion);
    setEnviando(true);
    setError(null);

    try {
      if (operacion.tipo === "avanzar") {
        await avanzarArticuloGarantia(
          port,
          garantiaId,
          articulo.id,
          { etapa_destino: operacion.etapaDestino },
          operacion.identidad,
        );
      } else {
        await ejecutarComandoArticuloGarantia(
          port,
          garantiaId,
          articulo.id,
          operacion.comando,
          operacion.identidad,
        );
      }
      reiniciarEstado();
      toast.success("Acción registrada.");
      onSuccess();
    } catch (e) {
      const mensaje = mensajeErrorGarantias(e);
      setError(mensaje);
      toast.error(mensaje);
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  function construirComando(
    tipo: TipoComandoArticulo,
  ): SolicitudComandoArticulo | null {
    switch (tipo) {
      case "diagnostico":
        if (
          !esCodigoEnCatalogo(opcionesComandos.rutas, valor) ||
          !esCodigoEnCatalogo(opcionesComandos.rolesDecisor, rol)
        ) {
          return null;
        }
        return {
          tipo,
          ruta: valor as RutaComando,
          rol_decisor: rol as RolDecisorComando,
        };
      case "dictamen":
        if (!esCodigoEnCatalogo(opcionesComandos.dictamenes, valor)) {
          return null;
        }
        return { tipo, dictamen: valor as DictamenComando };
      case "cambio-fisico":
        if (!esCodigoEnCatalogo(opcionesComandos.rolesDecisor, rol)) {
          return null;
        }
        return { tipo, rol_decisor: rol as RolDecisorComando };
      case "mover":
        if (!esCodigoEnCatalogo(ubicacionesDestino, valor)) {
          return null;
        }
        return { tipo, ubicacion: valor as UbicacionManualGarantia };
      case "no-devuelto":
        if (!esCodigoEnCatalogo(opcionesComandos.rolesDecisor, rol)) {
          return null;
        }
        return { tipo, rol_decisor: rol as RolDecisorComando };
      case "desenlace":
        if (
          !esCodigoEnCatalogo(opcionesComandos.desenlaces, valor) ||
          !esCodigoEnCatalogo(opcionesComandos.rolesDecisor, rol)
        ) {
          return null;
        }
        return {
          tipo,
          desenlace: valor as DesenlaceComando,
          rol_decisor: rol as RolDecisorComando,
        };
    }
  }

  function esDestinoPermitido(destino: string): boolean {
    if (
      articulo.acciones_disponibles.some(
        (a) =>
          a.accion === "avanzar_articulo" &&
          a.etapa_destino?.trim() === destino,
      )
    ) {
      return true;
    }
    const sp = articulo.siguiente_paso;
    return (
      Boolean(sp?.etapa_destino) &&
      sp?.accion === "avanzar_articulo" &&
      sp?.etapa_destino?.trim() === destino
    );
  }

  function enviarAvance(destino: string) {
    if (!puedeAvanzar || enviando || !esDestinoPermitido(destino)) {
      if (!enviando) {
        setError("Selecciona una etapa válida.");
      }
      return;
    }

    const identidad =
      pendiente?.tipo === "avanzar" && pendiente.etapaDestino === destino
        ? pendiente.identidad
        : nuevaIdentidadComando();

    void ejecutar({
      tipo: "avanzar",
      etapaDestino: destino,
      identidad,
    });
  }

  function manejarAvance(destino: string) {
    if (!puedeAvanzar || enviando || !esDestinoPermitido(destino)) {
      if (!enviando) {
        setError("Selecciona una etapa válida.");
      }
      return;
    }

    const pasoCierre = obtenerPasoCierreDeAvance(articulo, destino);
    if (pasoCierre) {
      const nombreEtapa =
        pasoCierre.etiqueta || etiqueta("etapa", pasoCierre.etapaDestino);
      setConfirmacion({
        tipo: "avanzar",
        etapaDestino: pasoCierre.etapaDestino,
        titulo: "Confirmar cierre del artículo",
        descripcion: `El artículo pasará a "${nombreEtapa}" y quedará cerrado sin vuelta atrás. ¿Deseas continuar?`,
        botonConfirmar: "Confirmar avance",
      });
      return;
    }

    enviarAvance(destino);
  }

  function enviarComando(tipo: TipoComandoArticulo) {
    if (!puedeEjecutarComando(permisos, tipo) || enviando) return;
    const comando = construirComando(tipo);
    if (!comando) {
      setError("Selecciona las opciones requeridas para continuar.");
      return;
    }

    const identidad =
      pendiente?.tipo === "comando" &&
      mismoComandoArticulo(pendiente.comando, comando)
        ? pendiente.identidad
        : nuevaIdentidadComando();

    void ejecutar({
      tipo: "comando",
      comando,
      identidad,
    });
  }

  function manejarEnvioPanel(tipo: TipoComandoArticulo) {
    if (!puedeEjecutarComando(permisos, tipo) || enviando) return;
    if (tipo === "no-devuelto" || tipo === "desenlace") {
      const comando = construirComando(tipo);
      if (!comando) {
        setError("Selecciona las opciones requeridas para continuar.");
        return;
      }
      const esReintento =
        pendiente?.tipo === "comando" &&
        Boolean(error) &&
        mismoComandoArticulo(pendiente.comando, comando);
      if (!esReintento) {
        if (tipo === "no-devuelto") {
          setConfirmacion({
            tipo: "comando",
            comando: "no-devuelto",
            titulo: "Confirmar artículo no devuelto",
            descripcion:
              "El artículo quedará en espera de destino sin reemplazo. ¿Deseas continuar?",
            botonConfirmar: "Confirmar no devuelto",
          });
        } else {
          setConfirmacion({
            tipo: "comando",
            comando: "desenlace",
            titulo: "Confirmar destino del artículo",
            descripcion: `El artículo se cerrará definitivamente como "${etiqueta("desenlace", valor)}". Esta acción no se puede deshacer. ¿Deseas continuar?`,
            botonConfirmar: "Confirmar destino",
          });
        }
        return;
      }
    }
    enviarComando(tipo);
  }

  const campoValorId = `articulo-valor-${articulo.id}`;
  const campoRolId = `articulo-rol-${articulo.id}`;

  const opcionesValorActual =
    panel === "diagnostico"
      ? opcionesComandos.rutas
          .filter((opcion) => opcion.codigo.trim().length > 0)
          .map((opcion) => ({
            codigo: opcion.codigo,
            etiqueta: etiqueta("ruta", opcion.codigo),
          }))
      : panel === "dictamen"
        ? opcionesComandos.dictamenes
            .filter((opcion) => opcion.codigo.trim().length > 0)
            .map((opcion) => ({
              codigo: opcion.codigo,
              etiqueta: etiqueta("dictamen", opcion.codigo),
            }))
        : panel === "mover"
          ? ubicacionesDestino.map((opcion) => ({
              codigo: opcion.codigo,
              etiqueta: etiqueta("ubicacion", opcion.codigo),
            }))
          : panel === "desenlace"
            ? opcionesComandos.desenlaces
                .filter((opcion) => opcion.codigo.trim().length > 0)
                .map((opcion) => ({
                  codigo: opcion.codigo,
                  etiqueta: etiqueta("desenlace", opcion.codigo),
                }))
            : [];

  return (
    <div className="mt-3 space-y-2 border-t pt-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {accionPrincipal?.kind === "avanzar-unico" && (
            <Button
              type="button"
              size="sm"
              disabled={enviando}
              onClick={() => manejarAvance(accionPrincipal.etapaDestino)}
            >
              {enviando && pendiente?.tipo === "avanzar"
                ? "Avanzando..."
                : accionPrincipal.etiqueta}
            </Button>
          )}

          {accionPrincipal?.kind === "respuesta-cliente" && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  size="sm"
                  disabled={enviando}
                  className="gap-1.5"
                >
                  <span>{accionPrincipal.etiqueta}</span>
                  <ChevronDown className="h-3 w-3 opacity-80" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {accionPrincipal.opciones.map((item, index) => (
                  <DropdownMenuItem
                    key={`${item.key}-${index}`}
                    onClick={() =>
                      item.kind === "avanzar"
                        ? manejarAvance(item.etapaDestino)
                        : seleccionarPanel(item.tipo)
                    }
                    className="text-xs"
                  >
                    {item.etiqueta}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {accionPrincipal?.kind === "comando" && (
            <Button
              type="button"
              size="sm"
              disabled={enviando}
              onClick={() => seleccionarPanel(accionPrincipal.tipo)}
            >
              {accionPrincipal.etiqueta}
            </Button>
          )}

          {accionPrincipal?.kind === "agregar-articulo" &&
            onAgregarArticulo && (
              <Button
                type="button"
                size="sm"
                disabled={enviando}
                onClick={onAgregarArticulo}
              >
                {accionPrincipal.etiqueta}
              </Button>
            )}
        </div>

        {hayMasAcciones && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={enviando}
                className="gap-1.5 text-xs"
              >
                <span>Más acciones</span>
                <ChevronDown className="h-3 w-3 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {accionesMenu.map((item, index) => (
                <DropdownMenuItem
                  key={`${item.key}-${index}`}
                  onClick={() =>
                    item.kind === "avanzar"
                      ? manejarAvance(item.etapaDestino)
                      : seleccionarPanel(item.tipo)
                  }
                  className="text-xs"
                >
                  {item.etiqueta}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {panel && (
        <div className="space-y-2 rounded border bg-muted/30 p-2.5">
          {panel === "no-devuelto" && (
            <p className="text-xs text-muted-foreground">
              Este artículo quedará en espera de destino sin reemplazo.
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {panel !== "cambio-fisico" && panel !== "no-devuelto" && (
              <div className="space-y-1">
                <Label htmlFor={campoValorId} className="text-xs">
                  {panel === "diagnostico"
                    ? "A dónde va"
                    : panel === "dictamen"
                      ? "Dictamen"
                      : panel === "mover"
                        ? "Nueva ubicación"
                        : "Destino del original"}
                </Label>
                <Select
                  key={panel}
                  value={valor}
                  disabled={enviando}
                  onValueChange={(nuevoValor) => {
                    setValor(nuevoValor);
                    if (pendiente?.tipo === "comando") {
                      setPendiente(null);
                      setError(null);
                    }
                  }}
                >
                  <SelectTrigger
                    id={campoValorId}
                    className="mt-1 h-8 bg-background text-xs"
                  >
                    <SelectValue placeholder="Seleccionar" />
                  </SelectTrigger>
                  <SelectContent>
                    {opcionesValorActual.map((opcion) => (
                      <SelectItem key={opcion.codigo} value={opcion.codigo}>
                        {opcion.etiqueta}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {(panel === "diagnostico" ||
              panel === "cambio-fisico" ||
              panel === "desenlace" ||
              panel === "no-devuelto") && (
              <div className="space-y-1">
                <Label htmlFor={campoRolId} className="text-xs">
                  Quién decide
                </Label>
                <Select
                  value={rol}
                  disabled={enviando}
                  onValueChange={(nuevoRol) => {
                    setRol(nuevoRol);
                    if (pendiente?.tipo === "comando") {
                      setPendiente(null);
                      setError(null);
                    }
                  }}
                >
                  <SelectTrigger
                    id={campoRolId}
                    className="mt-1 h-8 bg-background text-xs"
                  >
                    <SelectValue placeholder="Seleccionar rol" />
                  </SelectTrigger>
                  <SelectContent>
                    {opcionesComandos.rolesDecisor
                      .filter((opcion) => opcion.codigo.trim().length > 0)
                      .map((opcion) => (
                        <SelectItem key={opcion.codigo} value={opcion.codigo}>
                          {etiqueta("rol_decisor", opcion.codigo)}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={enviando}
              onClick={() => manejarEnvioPanel(panel)}
            >
              {enviando
                ? TEXTOS_ACCION_COMANDO[panel].enviando
                : pendiente?.tipo === "comando" &&
                    pendiente.comando.tipo === panel &&
                    error
                  ? TEXTOS_ACCION_COMANDO[panel].reintentar
                  : TEXTOS_ACCION_COMANDO[panel].enviar}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={enviando}
              onClick={reiniciarEstado}
            >
              Cerrar
            </Button>
          </div>
        </div>
      )}

      <Dialog
        open={confirmacion !== null}
        onOpenChange={(abierto) => {
          if (!abierto && !enviando) setConfirmacion(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{confirmacion?.titulo}</DialogTitle>
            <DialogDescription>{confirmacion?.descripcion}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              disabled={enviando}
              onClick={() => setConfirmacion(null)}
            >
              Volver
            </Button>
            <Button
              type="button"
              disabled={enviando}
              onClick={() => {
                if (!confirmacion) return;
                const accion = confirmacion;
                setConfirmacion(null);
                if (accion.tipo === "comando") {
                  enviarComando(accion.comando);
                } else {
                  enviarAvance(accion.etapaDestino);
                }
              }}
            >
              {confirmacion?.botonConfirmar}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {pendiente?.tipo === "avanzar" && panel === null && error && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            disabled={enviando}
            onClick={() => void ejecutar(pendiente)}
          >
            Reintentar avance
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={enviando}
            onClick={reiniciarEstado}
          >
            Descartar
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

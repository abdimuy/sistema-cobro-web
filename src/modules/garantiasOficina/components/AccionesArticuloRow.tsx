import { ChevronDown, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
import type {
  OpcionCatalogo,
  TransicionGarantia,
} from "../domain/catalogos";
import {
  nuevaIdentidadComando,
  type IdentidadComando,
  type SolicitudComandoArticulo,
  type TipoComandoArticulo,
} from "../domain/comandos";
import type { ArticuloGarantia } from "../domain/garantia";
import { puedeEjecutarComando } from "../domain/permisos";
import { mensajeErrorGarantias } from "../infrastructure/mappers/errorMapper";
import { useCatalogosGarantiasContext } from "../presentation/context/useCatalogosGarantiasContext";
import { useGarantiasPort } from "../presentation/context/useGarantiasPort";
import { obtenerOpcionesComandosArticulo } from "./opcionesComandosArticulo";

interface Props {
  garantiaId: string;
  origen: string;
  articulo: ArticuloGarantia;
  transiciones: readonly TransicionGarantia[];
  permisos: readonly string[];
  onSuccess: () => void;
  onAgregarArticulo?: () => void;
}

const TIPOS_COMANDO: readonly TipoComandoArticulo[] = [
  "diagnostico",
  "dictamen",
  "cambio-fisico",
  "desenlace",
];

type PanelArticulo = "avanzar" | TipoComandoArticulo | null;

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
    boton: string;
    menu: string;
    enviar: string;
    enviando: string;
    reintentar: string;
  }
> = {
  diagnostico: {
    boton: "Registrar diagnóstico",
    menu: "Registrar diagnóstico",
    enviar: "Registrar diagnóstico",
    enviando: "Registrando...",
    reintentar: "Reintentar diagnóstico",
  },
  dictamen: {
    boton: "Registrar dictamen",
    menu: "Registrar dictamen",
    enviar: "Registrar dictamen",
    enviando: "Registrando...",
    reintentar: "Reintentar dictamen",
  },
  "cambio-fisico": {
    boton: "Autorizar cambio físico",
    menu: "Cambio físico",
    enviar: "Autorizar cambio físico",
    enviando: "Autorizando...",
    reintentar: "Reintentar cambio físico",
  },
  desenlace: {
    boton: "Registrar destino",
    menu: "Registrar destino",
    enviar: "Registrar destino",
    enviando: "Registrando...",
    reintentar: "Reintentar destino",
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
    case "desenlace":
      return (
        b.tipo === "desenlace" &&
        a.desenlace === b.desenlace &&
        a.rol_decisor === b.rol_decisor
      );
  }
}

type AccionPrincipal =
  | { readonly kind: "avanzar-unico"; readonly etapaDestino: string }
  | { readonly kind: "avanzar-multiple" }
  | { readonly kind: "comando"; readonly tipo: TipoComandoArticulo };

function elegirAccionPrincipal(
  etapa: string,
  puedeAvanzar: boolean,
  siguientes: readonly string[],
  comandosDisponibles: readonly TipoComandoArticulo[],
): AccionPrincipal | null {
  if (etapa === "en_revision" && comandosDisponibles.includes("diagnostico")) {
    return { kind: "comando", tipo: "diagnostico" };
  }
  if (
    etapa === "dictamen_recibido" &&
    comandosDisponibles.includes("dictamen")
  ) {
    return { kind: "comando", tipo: "dictamen" };
  }
  if (etapa === "standby" && comandosDisponibles.includes("desenlace")) {
    return { kind: "comando", tipo: "desenlace" };
  }
  if (puedeAvanzar && siguientes.length === 1) {
    return { kind: "avanzar-unico", etapaDestino: siguientes[0] };
  }
  if (puedeAvanzar && siguientes.length > 1) {
    return { kind: "avanzar-multiple" };
  }
  if (comandosDisponibles.length > 0) {
    return { kind: "comando", tipo: comandosDisponibles[0] };
  }
  return null;
}

export function AccionesArticuloRow({
  garantiaId,
  origen,
  articulo,
  transiciones,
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
  } = useCatalogosGarantiasContext();
  const opcionesComandos = useMemo(
    () =>
      obtenerOpcionesComandosArticulo({
        rutas,
        dictamenes,
        desenlacesRegistrables,
        rolesDecisor,
      }),
    [rutas, dictamenes, desenlacesRegistrables, rolesDecisor],
  );

  const puedeAvanzar = permisos.includes("garantias:actualizar");
  const puedeCrear = permisos.includes("garantias:crear");
  const siguientes =
    transiciones
      .find((t) => t.origen === origen && t.etapa === articulo.etapa)
      ?.siguientes.filter((etapa) => etapa.trim().length > 0) ?? [];
  const comandosDisponibles = TIPOS_COMANDO.filter((tipo) =>
    puedeEjecutarComando(permisos, tipo),
  );

  const accionPrincipal = elegirAccionPrincipal(
    articulo.etapa,
    puedeAvanzar,
    siguientes,
    comandosDisponibles,
  );

  const [panel, setPanel] = useState<PanelArticulo>(null);
  const [etapaDestino, setEtapaDestino] = useState("");
  const [valor, setValor] = useState("");
  const [rol, setRol] = useState("");
  const [pendiente, setPendiente] =
    useState<OperacionArticuloPendiente | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const puedeMostrarAvanzarEnMenu =
    puedeAvanzar &&
    siguientes.length > 0 &&
    accionPrincipal?.kind !== "avanzar-unico" &&
    accionPrincipal?.kind !== "avanzar-multiple";

  const comandosEnMenu = comandosDisponibles.filter(
    (tipo) =>
      !(accionPrincipal?.kind === "comando" && accionPrincipal.tipo === tipo),
  );

  const hayMasAcciones =
    puedeMostrarAvanzarEnMenu ||
    comandosEnMenu.length > 0 ||
    (puedeCrear && Boolean(onAgregarArticulo));

  if (!accionPrincipal && !hayMasAcciones) {
    return null;
  }

  function reiniciarEstado() {
    setPanel(null);
    setEtapaDestino("");
    setValor("");
    setRol("");
    setPendiente(null);
    setError(null);
  }

  function seleccionarPanel(nuevo: PanelArticulo) {
    if (enviando) return;
    setPanel((actual) => (actual === nuevo ? null : nuevo));
    setEtapaDestino("");
    setValor("");
    setRol("");
    setPendiente(null);
    setError(null);
  }

  async function ejecutar(operacion: OperacionArticuloPendiente) {
    if (enviando) return;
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

  function enviarAvance(destino: string) {
    if (!puedeAvanzar || enviando || !siguientes.includes(destino)) {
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

  const campoEtapaId = `articulo-etapa-${articulo.id}`;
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
              onClick={() => enviarAvance(accionPrincipal.etapaDestino)}
            >
              {enviando && pendiente?.tipo === "avanzar"
                ? "Avanzando..."
                : `Avanzar a ${etiqueta("etapa", accionPrincipal.etapaDestino)}`}
            </Button>
          )}

          {accionPrincipal?.kind === "avanzar-multiple" && (
            <Button
              type="button"
              size="sm"
              disabled={enviando}
              onClick={() => seleccionarPanel("avanzar")}
            >
              Avanzar etapa
            </Button>
          )}

          {accionPrincipal?.kind === "comando" && (
            <Button
              type="button"
              size="sm"
              disabled={enviando}
              onClick={() => seleccionarPanel(accionPrincipal.tipo)}
            >
              {TEXTOS_ACCION_COMANDO[accionPrincipal.tipo].boton}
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
              {puedeMostrarAvanzarEnMenu && (
                <DropdownMenuItem
                  onClick={() =>
                    siguientes.length === 1
                      ? enviarAvance(siguientes[0])
                      : seleccionarPanel("avanzar")
                  }
                  className="text-xs"
                >
                  {siguientes.length === 1
                    ? `Mover a ${etiqueta("etapa", siguientes[0])}`
                    : "Mover a otra etapa"}
                </DropdownMenuItem>
              )}
              {comandosEnMenu.map((tipo) => (
                <DropdownMenuItem
                  key={tipo}
                  onClick={() => seleccionarPanel(tipo)}
                  className="text-xs"
                >
                  {TEXTOS_ACCION_COMANDO[tipo].menu}
                </DropdownMenuItem>
              ))}
              {puedeCrear && onAgregarArticulo && (
                <>
                  {(puedeMostrarAvanzarEnMenu || comandosEnMenu.length > 0) && (
                    <DropdownMenuSeparator />
                  )}
                  <DropdownMenuItem
                    onClick={onAgregarArticulo}
                    className="gap-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar artículo
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {panel === "avanzar" && siguientes.length > 0 && (
        <div className="space-y-2 rounded border bg-muted/30 p-2.5">
          <div className="space-y-1">
            <Label htmlFor={campoEtapaId} className="text-xs">
              Siguiente etapa
            </Label>
            <Select
              value={etapaDestino}
              disabled={enviando}
              onValueChange={(nuevoValor) => {
                setEtapaDestino(nuevoValor);
                if (pendiente?.tipo === "avanzar") {
                  setPendiente(null);
                  setError(null);
                }
              }}
            >
              <SelectTrigger
                id={campoEtapaId}
                className="mt-1 h-8 bg-background text-xs"
              >
                <SelectValue placeholder="Seleccionar etapa" />
              </SelectTrigger>
              <SelectContent>
                {siguientes.map((etapa) => (
                  <SelectItem key={etapa} value={etapa}>
                    {etiqueta("etapa", etapa)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={enviando}
              onClick={() => enviarAvance(etapaDestino)}
            >
              {enviando
                ? "Avanzando..."
                : pendiente?.tipo === "avanzar" && error
                  ? "Reintentar avance"
                  : "Confirmar avance"}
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

      {panel && panel !== "avanzar" && (
        <div className="space-y-2 rounded border bg-muted/30 p-2.5">
          <div className="grid gap-2 sm:grid-cols-2">
            {panel !== "cambio-fisico" && (
              <div className="space-y-1">
                <Label htmlFor={campoValorId} className="text-xs">
                  {panel === "diagnostico"
                    ? "A dónde va"
                    : panel === "dictamen"
                      ? "Dictamen"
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
              panel === "desenlace") && (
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
              onClick={() => enviarComando(panel)}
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

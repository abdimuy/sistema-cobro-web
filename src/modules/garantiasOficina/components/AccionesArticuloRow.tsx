import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMemo, useState } from "react";
import { toast } from "sonner";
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
  { boton: string; enviar: string; enviando: string; reintentar: string }
> = {
  diagnostico: {
    boton: "Diagnóstico",
    enviar: "Registrar diagnóstico",
    enviando: "Registrando...",
    reintentar: "Reintentar diagnóstico",
  },
  dictamen: {
    boton: "Dictamen",
    enviar: "Registrar dictamen",
    enviando: "Registrando...",
    reintentar: "Reintentar dictamen",
  },
  "cambio-fisico": {
    boton: "Cambio físico",
    enviar: "Autorizar cambio físico",
    enviando: "Autorizando...",
    reintentar: "Reintentar cambio físico",
  },
  desenlace: {
    boton: "Desenlace",
    enviar: "Registrar desenlace",
    enviando: "Registrando...",
    reintentar: "Reintentar desenlace",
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

export function AccionesArticuloRow({
  garantiaId,
  origen,
  articulo,
  transiciones,
  permisos,
  onSuccess,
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
  const siguientes =
    transiciones.find(
      (t) => t.origen === origen && t.etapa === articulo.etapa,
    )?.siguientes.filter((etapa) => etapa.trim().length > 0) ?? [];
  const comandosDisponibles = TIPOS_COMANDO.filter((tipo) =>
    puedeEjecutarComando(permisos, tipo),
  );

  const [panel, setPanel] = useState<PanelArticulo>(null);
  const [etapaDestino, setEtapaDestino] = useState("");
  const [valor, setValor] = useState("");
  const [rol, setRol] = useState("");
  const [pendiente, setPendiente] =
    useState<OperacionArticuloPendiente | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hayAcciones =
    (puedeAvanzar && siguientes.length > 0) || comandosDisponibles.length > 0;

  if (!hayAcciones) {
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
    <div className="mt-3 space-y-2 border-t pt-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {puedeAvanzar && siguientes.length === 1 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={enviando}
            onClick={() => enviarAvance(siguientes[0])}
          >
            {enviando && pendiente?.tipo === "avanzar"
              ? "Avanzando..."
              : `Avanzar a ${etiqueta("etapa", siguientes[0])}`}
          </Button>
        )}

        {puedeAvanzar && siguientes.length > 1 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={enviando}
            onClick={() => seleccionarPanel("avanzar")}
          >
            Avanzar etapa
          </Button>
        )}

        {comandosDisponibles.map((tipo) => (
          <Button
            key={tipo}
            type="button"
            variant="outline"
            size="sm"
            disabled={enviando}
            onClick={() => seleccionarPanel(tipo)}
          >
            {TEXTOS_ACCION_COMANDO[tipo].boton}
          </Button>
        ))}
      </div>

      {panel === "avanzar" && siguientes.length > 1 && (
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
                    ? "Ruta"
                    : panel === "dictamen"
                      ? "Dictamen"
                      : "Desenlace"}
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
                  Rol decisor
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
                    <SelectValue placeholder="Seleccionar rol decisor" />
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

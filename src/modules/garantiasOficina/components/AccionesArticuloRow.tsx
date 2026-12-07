import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  avanzarArticuloGarantia,
  ejecutarComandoArticuloGarantia,
} from "../application/usecases/comandos";
import type { TransicionGarantia } from "../domain/catalogos";
import {
  nuevaIdentidadComando,
  type IdentidadComando,
  type SolicitudComandoArticulo,
  type TipoComandoArticulo,
} from "../domain/comandos";
import type { ArticuloGarantia } from "../domain/garantia";
import { puedeEjecutarComando } from "../domain/permisos";
import { mensajeErrorGarantias } from "../infrastructure/mappers/errorMapper";
import { useGarantiasPort } from "../presentation/context/useGarantiasPort";
import {
  etiquetaComandoArticulo,
  etiquetaDesenlace,
  etiquetaDictamen,
  etiquetaEtapa,
  etiquetaRolDecisor,
  etiquetaRuta,
} from "./etiquetasGarantias";
import {
  obtenerOpcionesComandosArticulo,
  type DesenlaceOpcion,
  type DictamenOpcion,
  type RolDecisor,
  type RutaDiagnostico,
} from "./opcionesComandosArticulo";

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

const TEXTOS_ACCION_COMANDO: Record<
  TipoComandoArticulo,
  { enviar: string; enviando: string; reintentar: string }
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
    enviar: "Registrar desenlace",
    enviando: "Registrando...",
    reintentar: "Reintentar desenlace",
  },
};

function esOpcionValida<T extends string>(
  lista: readonly T[],
  valor: string,
): valor is T {
  return (lista as readonly string[]).includes(valor);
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
  const opcionesComandos = useMemo(() => obtenerOpcionesComandosArticulo(), []);

  const puedeAvanzar = permisos.includes("garantias:actualizar");
  const siguientes =
    transiciones.find(
      (t) => t.origen === origen && t.etapa === articulo.etapa,
    )?.siguientes ?? [];
  const comandosDisponibles = TIPOS_COMANDO.filter((tipo) =>
    puedeEjecutarComando(permisos, tipo),
  );

  const [panel, setPanel] = useState<PanelArticulo>(null);
  const [etapaDestino, setEtapaDestino] = useState("");
  const [valor, setValor] = useState("");
  const [rol, setRol] = useState<RolDecisor | "">("");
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
          !esOpcionValida<RutaDiagnostico>(opcionesComandos.rutas, valor) ||
          !esOpcionValida<RolDecisor>(opcionesComandos.rolesDecisor, rol)
        ) {
          return null;
        }
        return { tipo, ruta: valor, rol_decisor: rol };
      case "dictamen":
        if (!esOpcionValida<DictamenOpcion>(opcionesComandos.dictamenes, valor)) {
          return null;
        }
        return { tipo, dictamen: valor };
      case "cambio-fisico":
        if (!esOpcionValida<RolDecisor>(opcionesComandos.rolesDecisor, rol)) {
          return null;
        }
        return { tipo, rol_decisor: rol };
      case "desenlace":
        if (
          !esOpcionValida<DesenlaceOpcion>(opcionesComandos.desenlaces, valor) ||
          !esOpcionValida<RolDecisor>(opcionesComandos.rolesDecisor, rol)
        ) {
          return null;
        }
        return { tipo, desenlace: valor, rol_decisor: rol };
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

  const selectClass =
    "mt-1 flex h-8 w-full rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";
  const campoEtapaId = `articulo-etapa-${articulo.id}`;
  const campoValorId = `articulo-valor-${articulo.id}`;
  const campoRolId = `articulo-rol-${articulo.id}`;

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
              : `Avanzar a ${etiquetaEtapa(siguientes[0])}`}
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
            {etiquetaComandoArticulo(tipo)}
          </Button>
        ))}
      </div>

      {panel === "avanzar" && siguientes.length > 1 && (
        <div className="space-y-2 rounded border bg-muted/30 p-2.5">
          <div className="space-y-1">
            <Label htmlFor={campoEtapaId} className="text-xs">
              Siguiente etapa
            </Label>
            <select
              id={campoEtapaId}
              className={selectClass}
              value={etapaDestino}
              disabled={enviando}
              onChange={(e) => {
                setEtapaDestino(e.target.value);
                if (pendiente?.tipo === "avanzar") {
                  setPendiente(null);
                  setError(null);
                }
              }}
            >
              <option value="">Seleccionar etapa</option>
              {siguientes.map((etapa) => (
                <option key={etapa} value={etapa}>
                  {etiquetaEtapa(etapa)}
                </option>
              ))}
            </select>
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
                <select
                  id={campoValorId}
                  className={selectClass}
                  value={valor}
                  disabled={enviando}
                  onChange={(e) => {
                    setValor(e.target.value);
                    if (pendiente?.tipo === "comando") {
                      setPendiente(null);
                      setError(null);
                    }
                  }}
                >
                  <option value="">Seleccionar</option>
                  {panel === "diagnostico" &&
                    opcionesComandos.rutas.map((opcion) => (
                      <option key={opcion} value={opcion}>
                        {etiquetaRuta(opcion)}
                      </option>
                    ))}
                  {panel === "dictamen" &&
                    opcionesComandos.dictamenes.map((opcion) => (
                      <option key={opcion} value={opcion}>
                        {etiquetaDictamen(opcion)}
                      </option>
                    ))}
                  {panel === "desenlace" &&
                    opcionesComandos.desenlaces.map((opcion) => (
                      <option key={opcion} value={opcion}>
                        {etiquetaDesenlace(opcion)}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {(panel === "diagnostico" ||
              panel === "cambio-fisico" ||
              panel === "desenlace") && (
              <div className="space-y-1">
                <Label htmlFor={campoRolId} className="text-xs">
                  Rol decisor
                </Label>
                <select
                  id={campoRolId}
                  className={selectClass}
                  value={rol}
                  disabled={enviando}
                  onChange={(e) => {
                    setRol(e.target.value as RolDecisor | "");
                    if (pendiente?.tipo === "comando") {
                      setPendiente(null);
                      setError(null);
                    }
                  }}
                >
                  <option value="">Seleccionar rol decisor</option>
                  {opcionesComandos.rolesDecisor.map((opcion) => (
                    <option key={opcion} value={opcion}>
                      {etiquetaRolDecisor(opcion)}
                    </option>
                  ))}
                </select>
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

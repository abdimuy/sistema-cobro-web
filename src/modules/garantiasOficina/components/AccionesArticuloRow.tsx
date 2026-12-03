import { useMemo, useState } from "react";
import type { TransicionGarantia } from "../domain/catalogos";
import {
  nuevaIdentidadComando,
  type IdentidadComando,
  type SolicitudComandoArticulo,
  type TipoComandoArticulo,
} from "../domain/comandos";
import type { ArticuloGarantia } from "../domain/garantia";
import { puedeEjecutarComando } from "../domain/permisos";
import { crearGarantiasPort } from "../presentation/composition/crearGarantiasPort";
import { mensajeErrorGarantias } from "../infrastructure/mappers/errorMapper";
import {
  etiquetaComandoArticulo,
  etiquetaDesenlace,
  etiquetaDictamen,
  etiquetaEtapa,
  etiquetaRolDecisor,
  etiquetaRuta,
} from "./etiquetasGarantias";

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

const RUTAS_DIAGNOSTICO = ["proveedor", "taller"] as const;
const DICTAMENES = ["aceptada", "rechazada", "sin_falla"] as const;
const DESENLACES = [
  "reparado",
  "reemplazado",
  "devuelto",
  "segunda_mano",
  "desarmado",
  "merma",
] as const;
const ROLES_DECISOR = ["oficina", "tecnica", "carpinteria"] as const;

type RolDecisor = (typeof ROLES_DECISOR)[number];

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
  const port = useMemo(() => crearGarantiasPort(), []);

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
  const [rol, setRol] = useState<RolDecisor>("oficina");
  const [pendiente, setPendiente] = useState<OperacionArticuloPendiente | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const hayAcciones =
    (puedeAvanzar && siguientes.length > 0) || comandosDisponibles.length > 0;

  if (!hayAcciones) {
    return null;
  }

  function reiniciarEstado() {
    setPanel(null);
    setEtapaDestino("");
    setValor("");
    setPendiente(null);
    setError(null);
  }

  function seleccionarPanel(nuevo: PanelArticulo) {
    if (enviando) return;
    setPanel((actual) => (actual === nuevo ? null : nuevo));
    setEtapaDestino("");
    setValor("");
    setPendiente(null);
    setError(null);
    setMensaje(null);
  }

  async function ejecutar(operacion: OperacionArticuloPendiente) {
    if (enviando) return;
    setPendiente(operacion);
    setEnviando(true);
    setError(null);
    setMensaje(null);

    try {
      if (operacion.tipo === "avanzar") {
        await port.avanzarArticulo(
          garantiaId,
          articulo.id,
          { etapa_destino: operacion.etapaDestino },
          operacion.identidad,
        );
      } else {
        await port.ejecutarComandoArticulo(
          garantiaId,
          articulo.id,
          operacion.comando,
          operacion.identidad,
        );
      }
      reiniciarEstado();
      setMensaje("Acción registrada.");
      onSuccess();
    } catch (e) {
      setError(mensajeErrorGarantias(e));
    } finally {
      setEnviando(false);
    }
  }

  function construirComando(tipo: TipoComandoArticulo): SolicitudComandoArticulo | null {
    switch (tipo) {
      case "diagnostico":
        if (valor !== "taller" && valor !== "proveedor") return null;
        return { tipo, ruta: valor, rol_decisor: rol };
      case "dictamen":
        if (valor !== "aceptada" && valor !== "rechazada" && valor !== "sin_falla") {
          return null;
        }
        return { tipo, dictamen: valor };
      case "cambio-fisico":
        return { tipo, rol_decisor: rol };
      case "desenlace":
        if (
          valor !== "reparado" &&
          valor !== "reemplazado" &&
          valor !== "devuelto" &&
          valor !== "segunda_mano" &&
          valor !== "desarmado" &&
          valor !== "merma"
        ) {
          return null;
        }
        return { tipo, desenlace: valor, rol_decisor: rol };
    }
  }

  function enviarAvance(destino: string) {
    if (!puedeAvanzar || !siguientes.includes(destino)) {
      setError("Selecciona una etapa válida.");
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
    if (!puedeEjecutarComando(permisos, tipo)) return;
    const comando = construirComando(tipo);
    if (!comando) {
      setError("Selecciona una opción válida.");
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

  const botonBase =
    "rounded border px-2 py-1 text-xs font-medium hover:bg-accent disabled:opacity-50";
  const selectClass =
    "mt-1 w-full rounded border border-input bg-background px-2 py-1 text-xs text-foreground";

  return (
    <div className="mt-3 space-y-2 border-t pt-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {puedeAvanzar && siguientes.length === 1 && (
          <button
            type="button"
            disabled={enviando}
            className={botonBase}
            onClick={() => enviarAvance(siguientes[0])}
          >
            Avanzar a {etiquetaEtapa(siguientes[0])}
          </button>
        )}

        {puedeAvanzar && siguientes.length > 1 && (
          <button
            type="button"
            disabled={enviando}
            className={botonBase}
            onClick={() => seleccionarPanel("avanzar")}
          >
            Avanzar etapa
          </button>
        )}

        {comandosDisponibles.map((tipo) => (
          <button
            key={tipo}
            type="button"
            disabled={enviando}
            className={botonBase}
            onClick={() => seleccionarPanel(tipo)}
          >
            {etiquetaComandoArticulo(tipo)}
          </button>
        ))}
      </div>

      {panel === "avanzar" && siguientes.length > 1 && (
        <div className="space-y-2 rounded border bg-muted/30 p-2.5">
          <label className="block text-xs font-medium">
            Siguiente etapa
            <select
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
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={enviando}
              className="rounded bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
              onClick={() => enviarAvance(etapaDestino)}
            >
              {enviando
                ? "Guardando..."
                : pendiente?.tipo === "avanzar" && error
                  ? "Reintentar"
                  : "Aplicar"}
            </button>
            <button
              type="button"
              disabled={enviando}
              className="rounded border px-2.5 py-1 text-xs"
              onClick={reiniciarEstado}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {panel && panel !== "avanzar" && (
        <div className="space-y-2 rounded border bg-muted/30 p-2.5">
          <div className="grid gap-2 sm:grid-cols-2">
            {panel !== "cambio-fisico" && (
              <label className="block text-xs font-medium">
                {panel === "diagnostico"
                  ? "Ruta"
                  : panel === "dictamen"
                    ? "Dictamen"
                    : "Desenlace"}
                <select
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
                    RUTAS_DIAGNOSTICO.map((opcion) => (
                      <option key={opcion} value={opcion}>
                        {etiquetaRuta(opcion)}
                      </option>
                    ))}
                  {panel === "dictamen" &&
                    DICTAMENES.map((opcion) => (
                      <option key={opcion} value={opcion}>
                        {etiquetaDictamen(opcion)}
                      </option>
                    ))}
                  {panel === "desenlace" &&
                    DESENLACES.map((opcion) => (
                      <option key={opcion} value={opcion}>
                        {etiquetaDesenlace(opcion)}
                      </option>
                    ))}
                </select>
              </label>
            )}

            {(panel === "diagnostico" ||
              panel === "cambio-fisico" ||
              panel === "desenlace") && (
              <label className="block text-xs font-medium">
                Rol decisor
                <select
                  className={selectClass}
                  value={rol}
                  disabled={enviando}
                  onChange={(e) => {
                    setRol(e.target.value as RolDecisor);
                    if (pendiente?.tipo === "comando") {
                      setPendiente(null);
                      setError(null);
                    }
                  }}
                >
                  {ROLES_DECISOR.map((opcion) => (
                    <option key={opcion} value={opcion}>
                      {etiquetaRolDecisor(opcion)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={enviando}
              className="rounded bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
              onClick={() => enviarComando(panel)}
            >
              {enviando
                ? "Guardando..."
                : pendiente?.tipo === "comando" &&
                    pendiente.comando.tipo === panel &&
                    error
                  ? "Reintentar"
                  : "Guardar"}
            </button>
            <button
              type="button"
              disabled={enviando}
              className="rounded border px-2.5 py-1 text-xs"
              onClick={reiniciarEstado}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {pendiente?.tipo === "avanzar" && panel === null && error && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={enviando}
            className="rounded bg-primary px-2.5 py-1 text-xs text-primary-foreground disabled:opacity-50"
            onClick={() => void ejecutar(pendiente)}
          >
            Reintentar avance
          </button>
          <button
            type="button"
            disabled={enviando}
            className="rounded border px-2.5 py-1 text-xs"
            onClick={reiniciarEstado}
          >
            Descartar
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      {mensaje && (
        <p role="status" className="text-xs text-foreground">
          {mensaje}
        </p>
      )}
    </div>
  );
}

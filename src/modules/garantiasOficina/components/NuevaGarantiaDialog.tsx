import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { SeleccionarClienteMicrosipCombobox } from "@/modules/ventasLocales";
import {
  abrirGarantia,
  agregarArticuloGarantia,
} from "../application/usecases/comandos";
import { listarVentasClienteGarantia } from "../application/usecases/consultas";
import {
  nuevaIdentidadComando,
  type GarantiaAbierta,
  type IdentidadComando,
  type SolicitudAbrirGarantia,
  type SolicitudAgregarArticulo,
} from "../domain/comandos";
import { etiquetaOrigenGarantia } from "../domain/etiquetaOrigen";
import { formatearFechaDiaGarantia } from "../domain/fechas";
import type {
  VentaParaGarantia,
  VentasDeClienteGarantia,
} from "../domain/garantia";
import { apperrorToDomainError } from "../infrastructure/mappers/errorMapper";
import { useGarantiasPort } from "../presentation/context/useGarantiasPort";

// Largos del contrato de POST /garantias y POST /garantias/{id}/articulos.
const MAX_DESCRIPCION = 500;
const MAX_CLAVE = 50;
const MAX_CALLE = 100;

type Origen = "cliente" | "piso";

interface Props {
  open: boolean;
  /** Sin `clientes:leer` sólo se puede abrir la de un mueble de la tienda. */
  puedeCliente: boolean;
  onOpenChange: (abierto: boolean) => void;
  /** La garantía quedó abierta: la pantalla abre su detalle. */
  onCreada: (garantiaId: string) => void;
  /** Abrir la garantía que ya tiene una venta. */
  onVerGarantia: (garantiaId: string) => void;
}

export function NuevaGarantiaDialog(props: Props) {
  // El contenido se monta sólo abierto: cada apertura nace limpia.
  if (!props.open) return null;
  return <NuevaGarantiaContenido {...props} />;
}

interface Intento {
  readonly huella: string;
  readonly abrir: IdentidadComando;
  readonly articulos: readonly IdentidadComando[];
  creada?: GarantiaAbierta;
}

function conMayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function NuevaGarantiaContenido({
  open,
  puedeCliente,
  onOpenChange,
  onCreada,
  onVerGarantia,
}: Props) {
  const port = useGarantiasPort();
  const [origen, setOrigen] = useState<Origen | null>(
    puedeCliente ? null : "piso",
  );

  const [clienteId, setClienteId] = useState<number | null>(null);
  const [datos, setDatos] = useState<VentasDeClienteGarantia | null>(null);
  const [cargando, setCargando] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [busqueda, setBusqueda] = useState("");
  const [folioActivo, setFolioActivo] = useState("");
  const [ventaId, setVentaId] = useState<number | null>(null);
  const [articulos, setArticulos] = useState<ReadonlySet<number>>(new Set());
  const [calle, setCalle] = useState("");

  const [clave, setClave] = useState("");
  const [descripcionMueble, setDescripcionMueble] = useState("");
  const [falla, setFalla] = useState("");

  const [enviando, setEnviando] = useState(false);
  const enviandoRef = useRef(false);
  const intentoRef = useRef<Intento | null>(null);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);

  useEffect(() => {
    setDatos(null);
    setErrorCarga(null);
    if (origen !== "cliente" || clienteId === null) return;
    const controlador = new AbortController();
    setCargando(true);
    listarVentasClienteGarantia(
      port,
      clienteId,
      folioActivo ? { folio: folioActivo } : {},
      controlador.signal,
    )
      .then((r) => setDatos(r))
      .catch((e: unknown) => {
        if (controlador.signal.aborted) return;
        setErrorCarga(apperrorToDomainError(e).message);
      })
      .finally(() => {
        if (!controlador.signal.aborted) setCargando(false);
      });
    return () => controlador.abort();
  }, [origen, clienteId, folioActivo, recarga, port]);

  const venta: VentaParaGarantia | undefined = datos?.ventas.find(
    (v) => v.venta_id === ventaId && v.garantia_abierta === undefined,
  );
  const requiereCalle = datos?.requiere_calle === true;

  function elegirVenta(v: VentaParaGarantia) {
    setVentaId(v.venta_id);
    setErrorEnvio(null);
    // Con un solo artículo queda marcado; con más, se eligen.
    setArticulos(
      v.articulos.length === 1
        ? new Set([v.articulos[0].articulo_id])
        : new Set(),
    );
  }

  function alternarArticulo(id: number, marcado: boolean) {
    setArticulos((prev) => {
      const siguiente = new Set(prev);
      if (marcado) siguiente.add(id);
      else siguiente.delete(id);
      return siguiente;
    });
  }

  function buscarVenta() {
    setVentaId(null);
    setArticulos(new Set());
    setFolioActivo(busqueda.trim());
  }

  const fallaLimpia = falla.trim();
  const fallaValida =
    fallaLimpia !== "" && fallaLimpia.length <= MAX_DESCRIPCION;

  function construir():
    | {
        solicitud: SolicitudAbrirGarantia;
        articulos: SolicitudAgregarArticulo[];
      }
    | null {
    if (!fallaValida) return null;
    if (origen === "cliente") {
      if (clienteId === null || !venta) return null;
      const elegidos = venta.articulos.filter((a) =>
        articulos.has(a.articulo_id),
      );
      if (elegidos.length === 0) return null;
      const calleLimpia = calle.trim();
      if (requiereCalle && calleLimpia === "") return null;
      return {
        solicitud: {
          origen: "cliente",
          cliente_id: clienteId,
          venta_id: venta.venta_id,
          description: fallaLimpia,
          ...(requiereCalle ? { calle: calleLimpia } : {}),
        },
        articulos: elegidos.map((a) => ({
          articulo_id: a.articulo_id,
          clave: a.clave ?? "",
          description: a.nombre,
        })),
      };
    }
    if (origen === "piso") {
      const claveLimpia = clave.trim();
      const descripcionLimpia = descripcionMueble.trim();
      if (claveLimpia === "" || descripcionLimpia === "") return null;
      return {
        solicitud: { origen: "piso", description: fallaLimpia },
        articulos: [{ clave: claveLimpia, description: descripcionLimpia }],
      };
    }
    return null;
  }

  const listo = construir() !== null;

  async function confirmar() {
    const datosEnvio = construir();
    if (!datosEnvio || enviandoRef.current) return;
    // Mismo cuerpo, mismas claves: un reintento tras un error de red no abre
    // una segunda garantía.
    const huella = JSON.stringify(datosEnvio);
    if (intentoRef.current?.huella !== huella) {
      intentoRef.current = {
        huella,
        abrir: nuevaIdentidadComando(),
        articulos: datosEnvio.articulos.map(() => nuevaIdentidadComando()),
      };
    }
    const intento = intentoRef.current;
    enviandoRef.current = true;
    setEnviando(true);
    setErrorEnvio(null);
    try {
      let creada = intento.creada;
      if (!creada) {
        try {
          creada = await abrirGarantia(
            port,
            datosEnvio.solicitud,
            intento.abrir,
          );
          intento.creada = creada;
        } catch (e) {
          const { code, message } = apperrorToDomainError(e);
          const mensaje = conMayuscula(message);
          setErrorEnvio(mensaje);
          toast.error(mensaje);
          if (code === "warranty_sale_has_open_folio") {
            // Otra persona abrió garantía sobre esa venta: se recarga la lista
            // para que aparezca como ocupada, con su enlace.
            setVentaId(null);
            setArticulos(new Set());
            setRecarga((n) => n + 1);
          }
          return;
        }
      }

      const fallidos: string[] = [];
      for (const [i, articulo] of datosEnvio.articulos.entries()) {
        try {
          await agregarArticuloGarantia(
            port,
            creada.id,
            articulo,
            intento.articulos[i],
          );
        } catch {
          fallidos.push(articulo.description ?? articulo.clave);
        }
      }

      if (fallidos.length > 0) {
        toast.error(
          `Se abrió la garantía ${creada.folio}, pero no se pudo agregar: ${fallidos.join(", ")}. Agrégalo desde el detalle.`,
        );
      } else {
        toast.success(`Garantía ${creada.folio} abierta.`);
      }
      onOpenChange(false);
      onCreada(creada.id);
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  const fallaId = "nueva-garantia-falla";

  return (
    <Dialog open={open} onOpenChange={(a) => !enviando && onOpenChange(a)}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nueva garantía</DialogTitle>
          <DialogDescription>¿De quién es el mueble?</DialogDescription>
        </DialogHeader>

        <div className="max-h-[65vh] space-y-5 overflow-y-auto pr-1">
          <div
            role="radiogroup"
            aria-label="Origen de la garantía"
            className="grid grid-cols-2 gap-2"
          >
            {(["cliente", "piso"] as const).map((op) => {
              const elegido = origen === op;
              const bloqueado = op === "cliente" && !puedeCliente;
              return (
                <button
                  key={op}
                  type="button"
                  role="radio"
                  aria-checked={elegido}
                  disabled={bloqueado || enviando}
                  onClick={() => {
                    setOrigen(op);
                    setErrorEnvio(null);
                  }}
                  className={cn(
                    "rounded-md border p-3 text-left text-sm transition-colors",
                    elegido
                      ? "border-primary bg-primary/5"
                      : "border-border/60 hover:bg-muted/40",
                    bloqueado && "cursor-not-allowed opacity-50",
                  )}
                >
                  <span className="font-medium">
                    {etiquetaOrigenGarantia(op, op)}
                  </span>
                  {bloqueado && (
                    <span className="mt-1 block text-xs text-muted-foreground">
                      Necesitas permiso para consultar clientes.
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {origen === "cliente" && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Cliente</Label>
                <SeleccionarClienteMicrosipCombobox
                  placeholder="Buscar cliente"
                  value={clienteId}
                  onChange={(id) => {
                    setClienteId(id);
                    setVentaId(null);
                    setArticulos(new Set());
                    setBusqueda("");
                    setFolioActivo("");
                    setCalle("");
                    setErrorEnvio(null);
                  }}
                />
              </div>

              {clienteId !== null && (
                <div className="space-y-2">
                  <Label className="text-xs">Venta</Label>
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      buscarVenta();
                    }}
                  >
                    <Input
                      aria-label="Buscar venta"
                      placeholder="Buscar venta"
                      value={busqueda}
                      disabled={enviando}
                      onChange={(e) => setBusqueda(e.target.value)}
                    />
                    <Button
                      type="submit"
                      variant="outline"
                      size="sm"
                      disabled={enviando}
                    >
                      Buscar
                    </Button>
                  </form>

                  {cargando && (
                    <p role="status" className="text-sm text-muted-foreground">
                      Cargando ventas...
                    </p>
                  )}
                  {errorCarga && (
                    <p role="alert" className="text-sm text-destructive">
                      {errorCarga}
                    </p>
                  )}
                  {datos && datos.ventas.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      {folioActivo
                        ? "No se encontró esa venta del cliente"
                        : "El cliente no tiene ventas."}
                    </p>
                  )}

                  <div className="space-y-2">
                    {datos?.ventas.map((v) => (
                      <FilaVenta
                        key={v.venta_id}
                        venta={v}
                        elegida={ventaId === v.venta_id}
                        deshabilitada={enviando}
                        onElegir={() => elegirVenta(v)}
                        onVerGarantia={(id) => {
                          onOpenChange(false);
                          onVerGarantia(id);
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {venta && (
                <fieldset className="space-y-2">
                  <legend className="text-xs font-medium">
                    ¿Qué artículos?
                  </legend>
                  {venta.articulos.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      La venta no tiene artículos.
                    </p>
                  )}
                  {venta.articulos.map((a) => {
                    const id = `nueva-garantia-articulo-${a.articulo_id}`;
                    return (
                      <div key={a.articulo_id} className="flex items-center gap-2">
                        <Checkbox
                          id={id}
                          checked={articulos.has(a.articulo_id)}
                          disabled={enviando}
                          onCheckedChange={(c) =>
                            alternarArticulo(a.articulo_id, c === true)
                          }
                        />
                        <Label htmlFor={id} className="text-sm font-normal">
                          {a.nombre}
                          {a.clave && (
                            <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">
                              {a.clave}
                            </span>
                          )}
                        </Label>
                      </div>
                    );
                  })}
                </fieldset>
              )}

              {venta && requiereCalle && (
                <div className="space-y-1.5">
                  <Label htmlFor="nueva-garantia-calle" className="text-xs">
                    Calle del cliente
                  </Label>
                  <Input
                    id="nueva-garantia-calle"
                    value={calle}
                    maxLength={MAX_CALLE}
                    disabled={enviando}
                    onChange={(e) => setCalle(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    El cliente no tiene calle en Microsip.
                  </p>
                </div>
              )}
            </div>
          )}

          {origen === "piso" && (
            <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
              <div className="space-y-1.5">
                <Label htmlFor="nueva-garantia-clave" className="text-xs">
                  Clave del artículo
                </Label>
                <Input
                  id="nueva-garantia-clave"
                  value={clave}
                  maxLength={MAX_CLAVE}
                  disabled={enviando}
                  onChange={(e) => setClave(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nueva-garantia-mueble" className="text-xs">
                  Mueble
                </Label>
                <Input
                  id="nueva-garantia-mueble"
                  value={descripcionMueble}
                  maxLength={MAX_DESCRIPCION}
                  disabled={enviando}
                  onChange={(e) => setDescripcionMueble(e.target.value)}
                />
              </div>
            </div>
          )}

          {(origen === "piso" || venta) && (
            <div className="space-y-1.5">
              <Label htmlFor={fallaId} className="text-xs">
                ¿Qué le pasó?
              </Label>
              <Textarea
                id={fallaId}
                value={falla}
                maxLength={MAX_DESCRIPCION}
                rows={3}
                disabled={enviando}
                onChange={(e) => setFalla(e.target.value)}
              />
            </div>
          )}
        </div>

        {errorEnvio && (
          <p role="alert" className="text-xs text-destructive">
            {errorEnvio}
          </p>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={enviando}
            onClick={() => onOpenChange(false)}
          >
            Volver
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!listo || enviando}
            onClick={() => void confirmar()}
          >
            {enviando && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {enviando ? "Abriendo..." : "Abrir garantía"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FilaVenta({
  venta: v,
  elegida,
  deshabilitada,
  onElegir,
  onVerGarantia,
}: {
  venta: VentaParaGarantia;
  elegida: boolean;
  deshabilitada: boolean;
  onElegir: () => void;
  onVerGarantia: (garantiaId: string) => void;
}) {
  const contenido = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono font-medium">{v.folio}</span>
        <span className="text-xs text-muted-foreground">
          {formatearFechaDiaGarantia(v.fecha)}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {v.estado_cuenta.etiqueta} · Vigencia{" "}
        {formatearFechaDiaGarantia(v.vigencia_hasta)}
        {v.garantia_vigente ? "" : " (vencida)"}
      </p>
      {v.articulos.length > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">
          {v.articulos.map((a) => a.nombre).join(", ")}
        </p>
      )}
    </>
  );

  const abierta = v.garantia_abierta;
  if (abierta) {
    // Una garantía por venta: la ocupada no se elige, se abre la que tiene.
    return (
      <div
        role="radio"
        aria-checked={false}
        aria-disabled={true}
        aria-label={`Venta ${v.folio}`}
        className="w-full rounded-md border border-border/60 p-3 text-sm"
      >
        <div className="opacity-50">{contenido}</div>
        <div className="mt-1 flex items-center gap-2 text-xs">
          <span className="font-medium text-amber-700 dark:text-amber-300">
            Ya tiene garantía {abierta.folio}
          </span>
          <button
            type="button"
            className="font-medium text-primary underline-offset-2 hover:underline"
            onClick={() => onVerGarantia(abierta.id)}
          >
            Ver garantía
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      role="radio"
      aria-checked={elegida}
      aria-label={`Venta ${v.folio}`}
      disabled={deshabilitada}
      onClick={onElegir}
      className={cn(
        "w-full rounded-md border p-3 text-left text-sm transition-colors",
        elegida
          ? "border-primary bg-primary/5"
          : "border-border/60 hover:bg-muted/40",
      )}
    >
      {contenido}
    </button>
  );
}

import {
  Check,
  ChevronDown,
  Filter,
  Plus,
  RefreshCw,
  Rows2,
  Rows3,
  Rows4,
  Search,
  Settings2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { OpcionCatalogo } from "../domain/catalogos";
import type { ContadoresGarantias } from "../domain/garantia";
import {
  COLUMNAS_BANDEJA,
  COLUMNAS_VISIBLES_POR_DEFECTO,
  OPCIONES_DENSIDAD,
  type ColumnaGarantiaId,
  type DensidadBandeja,
} from "./columnasBandeja";
import { etiquetaOrigenGarantia } from "../domain/etiquetaOrigen";

export const FILTRO_TODOS = "__todos__";
const MAX_LONGITUD_BUSQUEDA = 60;

const ICONOS_DENSIDAD: Record<DensidadBandeja, React.ElementType> = {
  compact: Rows4,
  normal: Rows3,
  comfortable: Rows2,
};

interface Props {
  busqueda: string;
  onBusquedaChange: (valor: string) => void;
  onBuscarSubmit: () => void;
  onLimpiarBusqueda: () => void;
  origen: string;
  onOrigenChange: (valor: string) => void;
  opcionesOrigen: readonly OpcionCatalogo[];
  vista: string;
  onVistaChange: (vista: string) => void;
  contadores: ContadoresGarantias | null;
  estado: string;
  onEstadoChange: (valor: string) => void;
  opcionesEstado: readonly OpcionCatalogo[];
  etapa: string;
  onEtapaChange: (valor: string) => void;
  opcionesEtapa: readonly OpcionCatalogo[];
  ubicacion: string;
  onUbicacionChange: (valor: string) => void;
  opcionesUbicacion: readonly OpcionCatalogo[];
  cliente: string;
  onClienteChange: (valor: string) => void;
  clienteInvalido: boolean;
  desdeDia: string;
  hastaDia: string;
  onRangoFechasChange: (desde: string, hasta: string) => void;
  rangoValido: boolean;
  filtrosAvanzadosActivos: number;
  onLimpiarFiltros: () => void;
  cargandoCatalogos: boolean;
  catalogosDisponibles: boolean;
  cargandoBandeja: boolean;
  onActualizar: () => void;
  densidad: DensidadBandeja;
  onDensidadChange: (densidad: DensidadBandeja) => void;
  columnasVisibles: readonly ColumnaGarantiaId[];
  onColumnasVisiblesChange: (columnas: ColumnaGarantiaId[]) => void;
  /** Sin permiso de abrir garantías no llega y el botón no se muestra. */
  onNuevaGarantia?: () => void;
}

export function GarantiasBandejaToolbar({
  busqueda,
  onBusquedaChange,
  onBuscarSubmit,
  onLimpiarBusqueda,
  origen,
  onOrigenChange,
  opcionesOrigen,
  vista,
  onVistaChange,
  contadores,
  estado,
  onEstadoChange,
  opcionesEstado,
  etapa,
  onEtapaChange,
  opcionesEtapa,
  ubicacion,
  onUbicacionChange,
  opcionesUbicacion,
  cliente,
  onClienteChange,
  clienteInvalido,
  desdeDia,
  hastaDia,
  onRangoFechasChange,
  rangoValido,
  filtrosAvanzadosActivos,
  onLimpiarFiltros,
  cargandoCatalogos,
  catalogosDisponibles,
  cargandoBandeja,
  onActualizar,
  densidad,
  onDensidadChange,
  columnasVisibles,
  onColumnasVisiblesChange,
  onNuevaGarantia,
}: Props) {
  const opcionesVistas = contadores?.vistas ?? [];
  const vistaActual =
    vista === ""
      ? { codigo: "", etiqueta: "Todas", total: contadores?.todas ?? 0 }
      : (opcionesVistas.find((v) => v.codigo === vista) ?? {
          codigo: vista,
          etiqueta: "Vista seleccionada",
          total: 0,
        });
  const deshabilitarCatalogo = cargandoCatalogos || !catalogosDisponibles;

  function alternarColumna(id: ColumnaGarantiaId, marcado: boolean) {
    if (marcado) {
      if (!columnasVisibles.includes(id)) {
        onColumnasVisiblesChange([...columnasVisibles, id]);
      }
      return;
    }
    if (columnasVisibles.length <= 1) return;
    onColumnasVisiblesChange(columnasVisibles.filter((c) => c !== id));
  }

  return (
    <header className="shrink-0 border-b border-border/50 bg-background">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex h-14 items-center justify-between gap-3">
          <h1 className="text-lg font-semibold text-foreground">Garantías</h1>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onActualizar}
              disabled={cargandoBandeja || cargandoCatalogos}
              className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5",
                  (cargandoBandeja || cargandoCatalogos) && "animate-spin",
                )}
              />
              <span>Actualizar</span>
            </Button>
            {onNuevaGarantia && (
              <Button
                type="button"
                size="sm"
                onClick={onNuevaGarantia}
                className="h-8 gap-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Nueva garantía</span>
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 pb-4 lg:flex-row lg:items-center">
          {/* Buscador (debounce de 300 ms tras la última tecla; Enter envía de inmediato) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onBuscarSubmit();
            }}
            className="relative min-w-0 flex-1"
          >
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              aria-label="Buscar garantías"
              placeholder="Buscar garantía, cliente o artículo..."
              value={busqueda}
              maxLength={MAX_LONGITUD_BUSQUEDA}
              onChange={(e) => onBusquedaChange(e.target.value)}
              className="h-8 pl-8 pr-8 text-xs"
            />
            {busqueda && (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={onLimpiarBusqueda}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </form>

          <div className="flex flex-wrap items-center gap-2">
            {/* Switch rápido de origen */}
            <div
              role="group"
              aria-label="Filtrar por origen"
              className="inline-flex items-center rounded-md border border-border/50 p-0.5"
            >
              <Button
                type="button"
                variant={origen === "" ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => onOrigenChange("")}
              >
                Todos
              </Button>
              {opcionesOrigen.map((op) => (
                <Button
                  key={op.codigo}
                  type="button"
                  variant={origen === op.codigo ? "secondary" : "ghost"}
                  size="sm"
                  disabled={deshabilitarCatalogo}
                  className="h-7 px-2.5 text-xs"
                  onClick={() => onOrigenChange(op.codigo)}
                >
                  {etiquetaOrigenGarantia(op.codigo, op.etiqueta, {
                    corta: true,
                  })}
                </Button>
              ))}
            </div>

            {/* Vistas de pendientes desde /garantias/contadores */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label="Vistas de pendientes"
                  className="h-8 gap-1.5 border-border/50 text-xs"
                >
                  <span className="font-medium">{vistaActual.etiqueta}</span>
                  <Badge
                    variant="secondary"
                    className="h-4 rounded-full px-1.5 font-mono text-[10px]"
                  >
                    {vistaActual.total}
                  </Badge>
                  <ChevronDown className="h-3 w-3 opacity-50" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-60">
                <DropdownMenuLabel className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Vistas de pendientes
                </DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={() => onVistaChange("")}
                  className="flex items-center gap-2"
                >
                  {vista === "" ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                  ) : (
                    <span className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="flex-1 text-xs">Todas</span>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {contadores?.todas ?? 0}
                  </span>
                </DropdownMenuItem>
                {opcionesVistas.map((def) => (
                  <DropdownMenuItem
                    key={def.codigo}
                    onClick={() => onVistaChange(def.codigo)}
                    className="flex items-center gap-2"
                  >
                    {vista === def.codigo ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                    ) : (
                      <span className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="flex-1 text-xs">{def.etiqueta}</span>
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {def.total}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Popover de filtros */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 border-border/50 text-xs font-normal"
                >
                  <Filter className="h-3.5 w-3.5" />
                  <span>Filtros</span>
                  {filtrosAvanzadosActivos > 0 && (
                    <Badge
                      variant="secondary"
                      className="h-4 rounded-full px-1.5 font-mono text-[10px]"
                    >
                      {filtrosAvanzadosActivos}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-80 space-y-3 p-4"
                aria-label="Filtros de garantías"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Filtros
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onLimpiarFiltros}
                    className="h-6 px-2 text-xs text-muted-foreground"
                  >
                    Limpiar filtros
                  </Button>
                </div>

                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <Label htmlFor="filtro-garantia-estado" className="text-xs">
                      Estado
                    </Label>
                    <Select
                      value={estado || FILTRO_TODOS}
                      disabled={deshabilitarCatalogo}
                      onValueChange={(valor) =>
                        onEstadoChange(valor === FILTRO_TODOS ? "" : valor)
                      }
                    >
                      <SelectTrigger
                        id="filtro-garantia-estado"
                        className="h-8 bg-background text-xs"
                      >
                        <SelectValue placeholder="Todos" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={FILTRO_TODOS}>Todos</SelectItem>
                        {opcionesEstado.map((op) => (
                          <SelectItem key={op.codigo} value={op.codigo}>
                            {op.etiqueta}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="filtro-garantia-etapa" className="text-xs">
                      Etapa
                    </Label>
                    <Select
                      value={etapa || FILTRO_TODOS}
                      disabled={deshabilitarCatalogo}
                      onValueChange={(valor) =>
                        onEtapaChange(valor === FILTRO_TODOS ? "" : valor)
                      }
                    >
                      <SelectTrigger
                        id="filtro-garantia-etapa"
                        className="h-8 bg-background text-xs"
                      >
                        <SelectValue placeholder="Todos" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={FILTRO_TODOS}>Todos</SelectItem>
                        {opcionesEtapa.map((op) => (
                          <SelectItem key={op.codigo} value={op.codigo}>
                            {op.etiqueta}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="filtro-garantia-ubicacion"
                      className="text-xs"
                    >
                      Ubicación
                    </Label>
                    <Select
                      value={ubicacion || FILTRO_TODOS}
                      disabled={deshabilitarCatalogo}
                      onValueChange={(valor) =>
                        onUbicacionChange(valor === FILTRO_TODOS ? "" : valor)
                      }
                    >
                      <SelectTrigger
                        id="filtro-garantia-ubicacion"
                        className="h-8 bg-background text-xs"
                      >
                        <SelectValue placeholder="Todos" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={FILTRO_TODOS}>Todos</SelectItem>
                        {opcionesUbicacion.map((op) => (
                          <SelectItem key={op.codigo} value={op.codigo}>
                            {op.etiqueta}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="filtro-garantia-cliente"
                      className="text-xs"
                    >
                      ID cliente
                    </Label>
                    <Input
                      id="filtro-garantia-cliente"
                      type="number"
                      min="1"
                      value={cliente}
                      placeholder="Número de cliente"
                      className="h-8 text-xs"
                      onChange={(e) => onClienteChange(e.target.value)}
                    />
                    {clienteInvalido && (
                      <p role="alert" className="text-[11px] text-destructive">
                        El ID de cliente debe ser un número entero positivo.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label
                        htmlFor="filtro-garantia-desde"
                        className="text-xs"
                      >
                        Desde
                      </Label>
                      <Input
                        id="filtro-garantia-desde"
                        type="date"
                        value={desdeDia}
                        className="h-8 text-xs"
                        onChange={(e) =>
                          onRangoFechasChange(e.target.value, hastaDia)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor="filtro-garantia-hasta"
                        className="text-xs"
                      >
                        Hasta
                      </Label>
                      <Input
                        id="filtro-garantia-hasta"
                        type="date"
                        value={hastaDia}
                        className="h-8 text-xs"
                        onChange={(e) =>
                          onRangoFechasChange(desdeDia, e.target.value)
                        }
                      />
                    </div>
                  </div>
                  {!rangoValido && (
                    <p role="alert" className="text-[11px] text-destructive">
                      Verifica que «Desde» no sea posterior a «Hasta».
                    </p>
                  )}
                </div>
              </PopoverContent>
            </Popover>

            {/* Densidad */}
            <TooltipProvider delayDuration={300}>
              <div className="inline-flex items-center rounded-md border border-border/50 p-0.5">
                {OPCIONES_DENSIDAD.map((opt) => {
                  const Icono = ICONOS_DENSIDAD[opt.valor];
                  const activa = densidad === opt.valor;
                  return (
                    <Tooltip key={opt.valor}>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={opt.etiqueta}
                          aria-pressed={activa}
                          className={cn(
                            "h-7 w-7 rounded-sm",
                            activa
                              ? "bg-muted text-foreground"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                          onClick={() => onDensidadChange(opt.valor)}
                        >
                          <Icono className="h-3.5 w-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        <span className="text-xs">{opt.etiqueta}</span>
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </TooltipProvider>

            {/* Selector de columnas */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 border-border/50 text-xs font-normal"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Columnas</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-60 p-0">
                <div className="flex items-center justify-between border-b border-border/50 px-3 py-2">
                  <span className="text-xs font-semibold">Columnas</span>
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    {columnasVisibles.length} de {COLUMNAS_BANDEJA.length}
                  </span>
                </div>
                <div className="space-y-1 p-2">
                  {COLUMNAS_BANDEJA.map((col) => {
                    const visible = columnasVisibles.includes(col.id);
                    return (
                      <label
                        key={col.id}
                        className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-muted/50"
                      >
                        <Checkbox
                          checked={visible}
                          onCheckedChange={(checked) =>
                            alternarColumna(col.id, checked === true)
                          }
                        />
                        <span>{col.etiqueta}</span>
                      </label>
                    );
                  })}
                </div>
                <div className="border-t border-border/50 px-3 py-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      onColumnasVisiblesChange([...COLUMNAS_VISIBLES_POR_DEFECTO])
                    }
                    className="h-7 px-2 text-xs text-muted-foreground"
                  >
                    Restablecer
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </div>
    </header>
  );
}

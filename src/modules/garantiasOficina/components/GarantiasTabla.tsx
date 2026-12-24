import { propsAbrirFila } from "@/lib/abrirFila";
import { rutaDeGarantia } from "../domain/rutaDeGarantia";
import { Eye, MoreHorizontal, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { construirResumenFilaBandeja } from "../domain/bandeja";
import type {
  CatalogosGarantias,
  ClaveCatalogoEtiquetas,
} from "../domain/catalogos";
import { formatearFechaConAnioGarantia } from "../domain/fechas";
import type { Garantia } from "../domain/garantia";
import { puedeCerrarGarantia } from "../domain/permisos";
import { VentaPorVincularBadge } from "./VentaPorVincularBadge";
import { FaseGarantiaCell } from "./FaseGarantiaCell";
import {
  COLUMNAS_BANDEJA,
  type ColumnaGarantiaId,
  type DensidadBandeja,
} from "./columnasBandeja";
import { etiquetaOrigenGarantia } from "../domain/etiquetaOrigen";

interface Props {
  items: readonly Garantia[];
  catalogos: CatalogosGarantias | null;
  etiqueta: (categoria: ClaveCatalogoEtiquetas, codigo: string) => string;
  columnasVisibles: readonly ColumnaGarantiaId[];
  densidad: DensidadBandeja;
  permisos: readonly string[];
  seleccionadoId: string | null;
  onAbrirDetalle: (garantiaId: string) => void;
  onSolicitarCancelar: (garantia: Garantia) => void;
  tieneMas: boolean;
  cargandoMas: boolean;
  errorPaginacion: boolean;
  onCargarMas: () => void;
}

const PADDING_DENSIDAD: Record<DensidadBandeja, string> = {
  compact: "py-1.5",
  normal: "py-2.5",
  comfortable: "py-3.5",
};

export function GarantiasTabla({
  items,
  catalogos,
  etiqueta,
  columnasVisibles,
  densidad,
  permisos,
  seleccionadoId,
  onAbrirDetalle,
  onSolicitarCancelar,
  tieneMas,
  cargandoMas,
  errorPaginacion,
  onCargarMas,
}: Props) {
  const columnas = COLUMNAS_BANDEJA.filter((c) =>
    columnasVisibles.includes(c.id),
  );
  const paddingCelda = PADDING_DENSIDAD[densidad];
  const puedeCancelar = puedeCerrarGarantia(permisos);

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-lg border border-border/50 bg-card">
        <Table>
          <TableHeader>
            <TableRow className="border-b border-border/60 hover:bg-transparent">
              {columnas.map((col) => (
                <TableHead
                  key={col.id}
                  style={{ minWidth: `${col.ancho}px` }}
                  className="text-xs font-medium text-muted-foreground"
                >
                  {col.etiqueta}
                </TableHead>
              ))}
              <TableHead className="w-[44px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((g) => {
              const resumen = construirResumenFilaBandeja(g, catalogos);
              const esCancelable =
                puedeCancelar &&
                g.acciones_disponibles.some((a) => a.accion === "cancelar");
              const origenEtiqueta = etiquetaOrigenGarantia(
                g.origen,
                etiqueta("origen", g.origen),
                { corta: true },
              );

              return (
                <TableRow
                  key={g.id}
                  data-state={seleccionadoId === g.id ? "selected" : undefined}
                  {...propsAbrirFila(rutaDeGarantia(g.id), () => onAbrirDetalle(g.id))}
                  className="cursor-pointer even:bg-muted/20 hover:bg-accent/40"
                >
                  {columnas.map((col) => {
                    switch (col.id) {
                      case "fase":
                        return (
                          <TableCell key={col.id} className={paddingCelda}>
                            <FaseGarantiaCell
                              garantia={g}
                              fase={resumen.fase}
                              compact={densidad === "compact"}
                            />
                          </TableCell>
                        );
                      case "cliente":
                        return (
                          <TableCell key={col.id} className={paddingCelda}>
                            <p className="truncate text-[13px] font-medium text-foreground">
                              {resumen.clienteEtiqueta}
                            </p>
                            {g.venta_por_vincular && (
                              <VentaPorVincularBadge className="mt-0.5" />
                            )}
                          </TableCell>
                        );
                      case "fecha":
                        return (
                          <TableCell
                            key={col.id}
                            className={cn(
                              paddingCelda,
                              "font-mono text-xs tabular-nums text-muted-foreground",
                            )}
                          >
                            {formatearFechaConAnioGarantia(g.created_at)}
                          </TableCell>
                        );
                      case "ciudad":
                        return (
                          <TableCell
                            key={col.id}
                            className={cn(
                              paddingCelda,
                              "text-xs text-muted-foreground",
                            )}
                          >
                            {resumen.ciudad ?? "—"}
                          </TableCell>
                        );
                      case "articulo":
                        return (
                          <TableCell key={col.id} className={paddingCelda}>
                            <div className="flex items-center gap-1.5">
                              <span className="line-clamp-1 text-xs text-foreground">
                                {resumen.articuloPrincipal}
                              </span>
                              {resumen.articulosExtra > 0 && (
                                <Badge
                                  variant="secondary"
                                  className="shrink-0 font-mono text-[10px]"
                                >
                                  +{resumen.articulosExtra}
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                        );
                      case "siguiente_paso":
                        return (
                          <TableCell key={col.id} className={paddingCelda}>
                            <span
                              className={cn(
                                "text-xs",
                                resumen.siguientePaso
                                  ? "font-medium text-foreground"
                                  : "text-muted-foreground",
                              )}
                            >
                              {resumen.siguientePaso ?? "—"}
                            </span>
                          </TableCell>
                        );
                      case "origen":
                        return (
                          <TableCell key={col.id} className={paddingCelda}>
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[10px] font-medium uppercase tracking-wider",
                                g.origen === "cliente" &&
                                  "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
                              )}
                            >
                              {origenEtiqueta}
                            </Badge>
                          </TableCell>
                        );
                      case "folio":
                        return (
                          <TableCell
                            key={col.id}
                            className={cn(
                              paddingCelda,
                              "font-mono text-xs font-medium text-foreground",
                            )}
                          >
                            {g.folio}
                          </TableCell>
                        );
                    }
                  })}

                  <TableCell
                    className={cn(paddingCelda, "text-right")}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Acciones de la garantía ${g.folio}`}
                          className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => onAbrirDetalle(g.id)}
                          className="gap-2 text-xs"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Ver detalle
                        </DropdownMenuItem>
                        {esCancelable && (
                          <DropdownMenuItem
                            onClick={() => onSolicitarCancelar(g)}
                            className="gap-2 text-xs text-destructive focus:text-destructive"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancelar garantía
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <nav
        aria-label="Paginación de garantías"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <span className="text-xs text-muted-foreground">
          Mostrando {items.length} {items.length === 1 ? "garantía" : "garantías"}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={cargandoMas || !tieneMas}
          onClick={onCargarMas}
        >
          {cargandoMas
            ? "Cargando más..."
            : errorPaginacion
              ? "Reintentar cargar más"
              : "Cargar más"}
        </Button>
      </nav>
    </div>
  );
}

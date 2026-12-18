import { AlertCircle, FileX, RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

interface LoadingProps {
  rows?: number;
  className?: string;
}

export function GarantiasLoadingSkeleton({
  rows = 10,
  className,
}: LoadingProps) {
  return (
    <div
      role="status"
      aria-label="Cargando garantías"
      className={cn(
        "overflow-hidden rounded-lg border border-border/50 bg-card",
        className,
      )}
    >
      <span className="sr-only">Cargando garantías...</span>
      <Table>
        <TableHeader>
          <TableRow className="border-b border-border/50 hover:bg-transparent">
            <TableHead className="w-[180px]">
              <Skeleton className="h-4 w-16" />
            </TableHead>
            <TableHead className="min-w-[180px]">
              <Skeleton className="h-4 w-20" />
            </TableHead>
            <TableHead className="w-[120px]">
              <Skeleton className="h-4 w-14" />
            </TableHead>
            <TableHead className="w-[130px]">
              <Skeleton className="h-4 w-16" />
            </TableHead>
            <TableHead className="min-w-[200px]">
              <Skeleton className="h-4 w-20" />
            </TableHead>
            <TableHead className="w-[170px]">
              <Skeleton className="h-4 w-24" />
            </TableHead>
            <TableHead className="w-[100px]">
              <Skeleton className="h-4 w-14" />
            </TableHead>
            <TableHead className="w-[110px]">
              <Skeleton className="h-4 w-12" />
            </TableHead>
            <TableHead className="w-[44px]" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: rows }).map((_, i) => (
            <TableRow key={i} className="hover:bg-transparent">
              <TableCell>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-[26px] w-[26px] rounded-full" />
                  <div className="space-y-1">
                    <Skeleton className="h-3.5 w-20" />
                    <Skeleton className="h-2.5 w-14" />
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-32" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-20" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-24" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-36" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-28" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-5 w-16 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-16" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-6 w-6" />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

interface EmptyProps {
  hasFilters: boolean;
  onClearFilters?: () => void;
  className?: string;
}

export function GarantiasEmptyState({
  hasFilters,
  onClearFilters,
  className,
}: EmptyProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-4 py-16",
        className,
      )}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted/50">
        {hasFilters ? (
          <Search className="h-6 w-6 text-muted-foreground" />
        ) : (
          <FileX className="h-6 w-6 text-muted-foreground" />
        )}
      </div>

      <h2 className="mb-1 text-base font-medium text-foreground">
        {hasFilters ? "Sin resultados" : "No hay garantías"}
      </h2>

      <p className="mb-4 max-w-sm text-center text-sm text-muted-foreground">
        {hasFilters
          ? "No se encontraron garantías con los filtros aplicados. Intenta ajustar tu búsqueda."
          : "Aún no hay garantías registradas en esta vista."}
      </p>

      {hasFilters && onClearFilters && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClearFilters}
          className="gap-1.5"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Limpiar filtros
        </Button>
      )}
    </div>
  );
}

interface ErrorProps {
  message: string;
  onRetry?: () => void;
  className?: string;
}

export function GarantiasErrorState({
  message,
  onRetry,
  className,
}: ErrorProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center px-4 py-16",
        className,
      )}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
        <AlertCircle className="h-6 w-6 text-destructive" />
      </div>

      <h2 className="mb-1 text-base font-medium text-foreground">
        No se pudieron cargar las garantías
      </h2>

      <p className="mb-4 max-w-sm text-center text-sm text-muted-foreground">
        {message}
      </p>

      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="gap-1.5"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Reintentar
        </Button>
      )}
    </div>
  );
}

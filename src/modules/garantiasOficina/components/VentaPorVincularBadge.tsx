import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function VentaPorVincularBadge({ className }: { className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "border-amber-500/40 bg-amber-500/10 text-[10px] font-medium uppercase tracking-wider text-amber-700 dark:text-amber-300",
        className,
      )}
    >
      Venta por vincular
    </Badge>
  );
}

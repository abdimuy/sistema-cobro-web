import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useState } from "react";
import { mensajeErrorGarantias } from "../infrastructure/mappers/errorMapper";
import { crearGarantiasPort } from "../presentation/composition/crearGarantiasPort";

interface Props {
  garantiaId: string;
  eventoId: string;
  imagenId: string;
  esFirma?: boolean;
}

export function VisorImagenGarantia({
  garantiaId,
  eventoId,
  imagenId,
  esFirma = false,
}: Props) {
  const port = useMemo(() => crearGarantiasPort(), []);
  const [abierto, setAbierto] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) {
      setUrl(null);
      setCargando(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    let urlCreada: string | null = null;

    setUrl(null);
    setCargando(true);
    setError(null);

    void port.descargarImagen(
      garantiaId,
      eventoId,
      imagenId,
      controller.signal,
    ).then((blob) => {
      if (controller.signal.aborted) return;

      if (!blob.type.startsWith("image/")) {
        throw new Error("El archivo recibido no es una imagen.");
      }

      urlCreada = URL.createObjectURL(blob);
      setUrl(urlCreada);
    }).catch((e: unknown) => {
      if (controller.signal.aborted) return;

      setError(mensajeErrorGarantias(e));
    }).finally(() => {
      if (!controller.signal.aborted) setCargando(false);
    });

    return () => {
      controller.abort();
      if (urlCreada) URL.revokeObjectURL(urlCreada);
    };
  }, [abierto, garantiaId, eventoId, imagenId, port]);

  const etiquetaAbrir = esFirma ? "Ver firma de conformidad" : "Ver imagen";
  const etiquetaCerrar = esFirma ? "Cerrar firma" : "Cerrar imagen";
  const textoAlternativo = esFirma
    ? "Firma de conformidad"
    : "Evidencia fotográfica de garantía";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {esFirma && (
          <Badge variant="secondary">Firma de conformidad</Badge>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setAbierto((anterior) => !anterior)}
        >
          {abierto ? etiquetaCerrar : etiquetaAbrir}
        </Button>
      </div>

      {abierto && (
        <div className="space-y-2">
          {cargando && <p role="status">Descargando imagen...</p>}
          {error && <p role="alert">{error}</p>}
          {url && (
            <img
              src={url}
              alt={textoAlternativo}
              className="max-h-96 max-w-full rounded border object-contain"
            />
          )}
        </div>
      )}
    </div>
  );
}

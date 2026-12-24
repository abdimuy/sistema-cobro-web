export type ColumnaGarantiaId =
  | "fase"
  | "cliente"
  | "fecha"
  | "ciudad"
  | "articulo"
  | "siguiente_paso"
  | "origen"
  | "folio";

export type DensidadBandeja = "compact" | "normal" | "comfortable";

export interface DefinicionColumnaBandeja {
  readonly id: ColumnaGarantiaId;
  readonly etiqueta: string;
  readonly ancho: number;
}

export const COLUMNAS_BANDEJA: readonly DefinicionColumnaBandeja[] = [
  { id: "fase", etiqueta: "Fase", ancho: 190 },
  { id: "cliente", etiqueta: "Cliente", ancho: 200 },
  { id: "fecha", etiqueta: "Fecha", ancho: 120 },
  { id: "ciudad", etiqueta: "Ciudad", ancho: 130 },
  { id: "articulo", etiqueta: "Artículo", ancho: 220 },
  { id: "siguiente_paso", etiqueta: "Siguiente paso", ancho: 185 },
  { id: "origen", etiqueta: "Origen", ancho: 95 },
  { id: "folio", etiqueta: "Garantía", ancho: 115 },
];

export const COLUMNAS_VISIBLES_POR_DEFECTO: readonly ColumnaGarantiaId[] =
  COLUMNAS_BANDEJA.map((c) => c.id);

export const OPCIONES_DENSIDAD: ReadonlyArray<{
  readonly valor: DensidadBandeja;
  readonly etiqueta: string;
}> = [
  { valor: "compact", etiqueta: "Compacta" },
  { valor: "normal", etiqueta: "Normal" },
  { valor: "comfortable", etiqueta: "Cómoda" },
];

const CLAVE_COLUMNAS = "garantiasOficina.columnasVisibles.v1";
const CLAVE_DENSIDAD = "garantiasOficina.densidad.v1";

const IDS_VALIDOS = new Set<string>(COLUMNAS_BANDEJA.map((c) => c.id));

export function cargarColumnasVisibles(): ColumnaGarantiaId[] {
  try {
    const raw = window.localStorage.getItem(CLAVE_COLUMNAS);
    if (!raw) return [...COLUMNAS_VISIBLES_POR_DEFECTO];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...COLUMNAS_VISIBLES_POR_DEFECTO];
    const filtradas = parsed.filter(
      (id): id is ColumnaGarantiaId =>
        typeof id === "string" && IDS_VALIDOS.has(id),
    );
    return filtradas.length > 0
      ? filtradas
      : [...COLUMNAS_VISIBLES_POR_DEFECTO];
  } catch {
    return [...COLUMNAS_VISIBLES_POR_DEFECTO];
  }
}

export function guardarColumnasVisibles(
  columnas: readonly ColumnaGarantiaId[],
): void {
  try {
    window.localStorage.setItem(CLAVE_COLUMNAS, JSON.stringify(columnas));
  } catch {
    // Almacenamiento no disponible; se ignora.
  }
}

export function cargarDensidad(): DensidadBandeja {
  try {
    const raw = window.localStorage.getItem(CLAVE_DENSIDAD);
    if (raw === "compact" || raw === "normal" || raw === "comfortable") {
      return raw;
    }
    return "normal";
  } catch {
    return "normal";
  }
}

export function guardarDensidad(densidad: DensidadBandeja): void {
  try {
    window.localStorage.setItem(CLAVE_DENSIDAD, densidad);
  } catch {
    // Almacenamiento no disponible; se ignora.
  }
}

import { describe, expect, it } from "vitest";
import { nuevaIdentidadComando } from "../comandos";

const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("nuevaIdentidadComando", () => {
  it("genera una clave de idempotencia UUID v4 y fecha ISO válida", () => {
    const identidad = nuevaIdentidadComando();

    expect(identidad.claveIdempotencia).toMatch(UUID_V4_RE);
    expect(Number.isNaN(Date.parse(identidad.deviceCreatedAt))).toBe(false);
    expect(identidad.deviceCreatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("genera claves distintas en llamadas consecutivas", () => {
    const primera = nuevaIdentidadComando();
    const segunda = nuevaIdentidadComando();

    expect(primera.claveIdempotencia).not.toBe(segunda.claveIdempotencia);
  });
});

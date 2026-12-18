// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { build } from "vite";
import { describe, expect, it } from "vitest";

const RAIZ = resolve(__dirname, "../..");
const SRC = join(RAIZ, "src");

const MARCADORES_AUTH_LOCAL =
  /\b(?:VITE_AUTH_LOCAL|msp_auth_local_email|crearAuthLocal|obtenerAuthLocal|crearUserDataLocal|authLocalController)\b/;

function esPrueba(ruta: string): boolean {
  return /\.test\.tsx?$/.test(ruta) || ruta.includes("__tests__");
}

function listarCodigoFuente(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) return listarCodigoFuente(ruta);
    return /\.tsx?$/.test(nombre) && !esPrueba(ruta) ? [ruta] : [];
  });
}

describe("Modo auth local fuera del build de producción", () => {
  it("todo uso de VITE_AUTH_LOCAL en código fuente exige import.meta.env.DEV", () => {
    const archivos = [join(RAIZ, "firebase.ts"), ...listarCodigoFuente(SRC)];
    const archivosConFlag = archivos.filter((ruta) =>
      readFileSync(ruta, "utf8").includes("VITE_AUTH_LOCAL"),
    );

    expect(archivosConFlag.length).toBeGreaterThanOrEqual(4);

    for (const ruta of archivosConFlag) {
      const fuente = readFileSync(ruta, "utf8");
      const ocurrencias = [...fuente.matchAll(/VITE_AUTH_LOCAL/g)];
      for (const match of ocurrencias) {
        const inicio = Math.max(0, (match.index ?? 0) - 80);
        const contexto = fuente.slice(inicio, (match.index ?? 0) + 40);
        expect(contexto).toContain("import.meta.env.DEV");
      }
    }
  });

  it("el build de producción elimina por completo el código de auth local incluso con VITE_AUTH_LOCAL=true", async () => {
    const previoAuthLocal = process.env.VITE_AUTH_LOCAL;
    const previoNodeEnv = process.env.NODE_ENV;
    process.env.VITE_AUTH_LOCAL = "true";
    process.env.NODE_ENV = "production";

    try {
      const resultado = await build({
        configFile: resolve(RAIZ, "vite.config.ts"),
        mode: "production",
        logLevel: "silent",
        build: { write: false },
      });

      const salidas = Array.isArray(resultado) ? resultado : [resultado];
      const chunks = salidas.flatMap((salida) =>
        "output" in salida
          ? salida.output.filter((item) => item.type === "chunk")
          : [],
      );

      expect(chunks.length).toBeGreaterThan(0);

      for (const chunk of chunks) {
        expect(chunk.code).not.toMatch(MARCADORES_AUTH_LOCAL);
      }
    } finally {
      if (previoAuthLocal === undefined) {
        delete process.env.VITE_AUTH_LOCAL;
      } else {
        process.env.VITE_AUTH_LOCAL = previoAuthLocal;
      }
      if (previoNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = previoNodeEnv;
      }
    }
  }, 180_000);

  it("control positivo: el patrón detecta los marcadores locales si llegaran al bundle", () => {
    expect("const k = 'msp_auth_local_email';").toMatch(MARCADORES_AUTH_LOCAL);
    expect("crearAuthLocal()").toMatch(MARCADORES_AUTH_LOCAL);
    expect("VITE_AUTH_LOCAL").toMatch(MARCADORES_AUTH_LOCAL);
  });
});

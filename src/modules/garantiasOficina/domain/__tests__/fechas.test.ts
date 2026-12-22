import { describe, expect, it } from "vitest";
import {
  esRangoFechasValido,
  formatearFechaConAnioGarantia,
  formatearFechaDiaGarantia,
  formatearFechaHoraGarantia,
  rangoFiltroGarantias,
} from "../fechas";

describe("fechas de Garantías de oficina (tiempoDeNegocio)", () => {
  describe("rangoFiltroGarantias", () => {
    it("cubre un solo día completo en zona del negocio", () => {
      expect(rangoFiltroGarantias("2026-08-20", "2026-08-20")).toEqual({
        desde: "2026-08-20T06:00:00Z",
        hasta: "2026-08-21T06:00:00Z",
      });
    });

    it("arma un rango de varios días desde el inicio del primero al día siguiente del último", () => {
      expect(rangoFiltroGarantias("2026-11-10", "2026-11-15")).toEqual({
        desde: "2026-11-10T06:00:00Z",
        hasta: "2026-11-16T06:00:00Z",
      });
    });

    it("permite enviar solo desde o solo hasta", () => {
      expect(rangoFiltroGarantias("2026-11-10", "")).toEqual({
        desde: "2026-11-10T06:00:00Z",
      });
      expect(rangoFiltroGarantias("", "2026-11-15")).toEqual({
        hasta: "2026-11-16T06:00:00Z",
      });
    });

    it("devuelve objeto vacío cuando ambos días están vacíos o con espacios", () => {
      expect(rangoFiltroGarantias()).toEqual({});
      expect(rangoFiltroGarantias("  ", "")).toEqual({});
    });

    it("incluye eventos de las 18:15 locales (00:15Z del día siguiente) dentro del mismo día", () => {
      const { desde, hasta } = rangoFiltroGarantias("2026-08-20", "2026-08-20");
      const eventoTarde = new Date("2026-08-21T00:15:00Z");

      expect(eventoTarde >= new Date(desde as string)).toBe(true);
      expect(eventoTarde < new Date(hasta as string)).toBe(true);
    });

    it("lanza si el rango está invertido o el día no existe", () => {
      expect(() =>
        rangoFiltroGarantias("2026-11-16", "2026-11-15"),
      ).toThrow();
      expect(() =>
        rangoFiltroGarantias("2026-02-30", "2026-03-01"),
      ).toThrow();
    });
  });

  describe("esRangoFechasValido", () => {
    it("valida rangos vacíos, parciales, correctos e inválidos", () => {
      expect(esRangoFechasValido()).toBe(true);
      expect(esRangoFechasValido("2026-11-10", "")).toBe(true);
      expect(esRangoFechasValido("2026-11-10", "2026-11-15")).toBe(true);
      expect(esRangoFechasValido("2026-11-16", "2026-11-15")).toBe(false);
      expect(esRangoFechasValido("2026-13-01", "2026-13-02")).toBe(false);
    });
  });

  describe("formatearFechaHoraGarantia", () => {
    it("pinta el instante anclado a ZONA_DE_NEGOCIO aunque la suite corra en UTC", () => {
      // 2026-08-21T00:15:00Z = 20 ago 2026, 18:15 en America/Mexico_City.
      const formateada = formatearFechaHoraGarantia("2026-08-21T00:15:00Z");

      expect(formateada).toContain("20");
      expect(formateada).toMatch(/18:15|6:15/);
      expect(formateada).not.toMatch(/\b21\b/);
    });

    it("conserva el texto original si no es una fecha válida", () => {
      expect(formatearFechaHoraGarantia("fecha-invalida")).toBe(
        "fecha-invalida",
      );
    });
  });

  describe("formatearFechaDiaGarantia", () => {
    it("formatea vigencia yyyy-MM-dd sin recorrerla un día atrás en UTC", () => {
      const formateada = formatearFechaDiaGarantia("2026-12-31");

      expect(formateada).toContain("31");
      expect(formateada).toContain("2026");
      expect(formateada).not.toMatch(/\b30\b/);
    });

    it("conserva el texto original si el día es inválido", () => {
      expect(formatearFechaDiaGarantia("sin-fecha")).toBe("sin-fecha");
    });
  });

  describe("formatearFechaConAnioGarantia", () => {
    it("formatea en DD/MM/AAAA anclado a ZONA_DE_NEGOCIO", () => {
      // 2026-12-09T00:10:00Z = 08/12/2026 18:10 en America/Mexico_City.
      expect(formatearFechaConAnioGarantia("2026-12-09T00:10:00Z")).toBe(
        "08/12/2026",
      );
    });

    it("conserva el texto original si es inválido", () => {
      expect(formatearFechaConAnioGarantia("invalido")).toBe("invalido");
    });
  });
});

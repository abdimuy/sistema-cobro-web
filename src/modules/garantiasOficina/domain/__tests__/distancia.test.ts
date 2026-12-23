import { describe, expect, it } from "vitest";
import { formatearDistanciaGarantia } from "../distancia";

describe("formatearDistanciaGarantia", () => {
  it("redondea a metros enteros bajo 1000 m", () => {
    expect(formatearDistanciaGarantia(767.2449938474358)).toBe("767 m");
    expect(formatearDistanciaGarantia(0.4)).toBe("0 m");
  });

  it("usa km con 1 decimal desde 1000 m", () => {
    expect(formatearDistanciaGarantia(1000)).toBe("1.0 km");
    expect(formatearDistanciaGarantia(2549.9)).toBe("2.5 km");
  });

  it("999.6 m no se pinta como 1000 m", () => {
    expect(formatearDistanciaGarantia(999.6)).toBe("1.0 km");
  });
});

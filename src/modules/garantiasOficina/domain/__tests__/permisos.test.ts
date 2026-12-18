import { describe, expect, it } from "vitest";
import { makeFakeArticulo } from "../../application/__tests__/fakeGarantiasPort";
import {
  puedeCancelarGarantia,
  puedeEjecutarComando,
  puedeLeerGarantias,
  puedeListoEntrega,
  puedeCerrarGarantia,
} from "../permisos";

describe("Permisos de Garantías de oficina", () => {
  it("un usuario sin permisos no puede ejecutar comandos", () => {
    expect(puedeLeerGarantias([])).toBe(false);
    expect(puedeEjecutarComando([], "diagnostico")).toBe(false);
    expect(puedeEjecutarComando([], "cambio-fisico")).toBe(false);
    expect(puedeCerrarGarantia([])).toBe(false);
  });

  it("leer no autoriza modificaciones", () => {
    const permisos = ["garantias:leer"];

    expect(puedeLeerGarantias(permisos)).toBe(true);
    expect(puedeEjecutarComando(permisos, "diagnostico")).toBe(false);
    expect(puedeEjecutarComando(permisos, "desenlace")).toBe(false);
  });

  it("actualizar permite diagnóstico, dictamen, mover y listo", () => {
    const permisos = ["garantias:actualizar"];

    expect(puedeEjecutarComando(permisos, "diagnostico")).toBe(true);
    expect(puedeEjecutarComando(permisos, "dictamen")).toBe(true);
    expect(puedeEjecutarComando(permisos, "mover")).toBe(true);
    expect(puedeListoEntrega(permisos)).toBe(true);
    expect(puedeEjecutarComando(permisos, "cambio-fisico")).toBe(false);
    expect(puedeEjecutarComando(permisos, "no-devuelto")).toBe(false);
  });

  it("autorizar permite cambio físico, no devuelto y desenlace", () => {
    const permisos = ["garantias:autorizar"];

    expect(puedeEjecutarComando(permisos, "cambio-fisico")).toBe(true);
    expect(puedeEjecutarComando(permisos, "no-devuelto")).toBe(true);
    expect(puedeEjecutarComando(permisos, "desenlace")).toBe(true);
    expect(puedeEjecutarComando(permisos, "diagnostico")).toBe(false);
    expect(puedeEjecutarComando(permisos, "mover")).toBe(false);
  });

  it("cerrar sólo habilita las acciones de cierre", () => {
    const permisos = ["garantias:cerrar"];

    expect(puedeCerrarGarantia(permisos)).toBe(true);
    expect(puedeEjecutarComando(permisos, "dictamen")).toBe(false);
    expect(puedeListoEntrega(permisos)).toBe(false);
  });

  it("puedeCancelarGarantia bloquea folios con artículos en proveedor o en tránsito", () => {
    const permisos = ["garantias:cerrar"];

    expect(
      puedeCancelarGarantia(
        {
          estado: "en_proceso",
          articulos: [makeFakeArticulo({ ubicacion: "taller" })],
        },
        permisos,
      ),
    ).toBe(true);
    expect(
      puedeCancelarGarantia(
        {
          estado: "abierto",
          articulos: [makeFakeArticulo({ ubicacion: "almacen_revision" })],
        },
        permisos,
      ),
    ).toBe(true);
    expect(
      puedeCancelarGarantia(
        {
          estado: "en_proceso",
          articulos: [makeFakeArticulo({ ubicacion: "proveedor" })],
        },
        permisos,
      ),
    ).toBe(false);
    expect(
      puedeCancelarGarantia(
        {
          estado: "en_proceso",
          articulos: [makeFakeArticulo({ ubicacion: "en_transito" })],
        },
        permisos,
      ),
    ).toBe(false);
    expect(
      puedeCancelarGarantia(
        {
          estado: "cerrado",
          articulos: [makeFakeArticulo({ ubicacion: "taller" })],
        },
        permisos,
      ),
    ).toBe(false);
  });
});

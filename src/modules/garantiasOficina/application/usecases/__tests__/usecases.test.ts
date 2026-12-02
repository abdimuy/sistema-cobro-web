import { describe, expect, it } from "vitest";
import { nuevaIdentidadComando } from "../../../domain/comandos";
import {
  FakeGarantiasPort,
  makeFakeCatalogosGarantias,
  makeFakeDetalleGarantia,
  makeFakePaginaGarantias,
} from "../../__tests__/fakeGarantiasPort";
import {
  descargarImagenGarantia,
  listarGarantias,
  obtenerCatalogosGarantias,
  obtenerDetalleGarantia,
  obtenerPermisosGarantias,
} from "../consultas";
import {
  agregarArticuloGarantia,
  avanzarArticuloGarantia,
  ejecutarComandoArticuloGarantia,
  ejecutarComandoFolioGarantia,
  entregarGarantia,
} from "../comandos";

describe("Casos de uso de Garantías de oficina", () => {
  it("delega las consultas al puerto conservando filtros, paginación y signal", async () => {
    const port = new FakeGarantiasPort();
    const pagina = makeFakePaginaGarantias({ next_cursor: "c2", has_more: true });
    const detalle = makeFakeDetalleGarantia();
    const catalogos = makeFakeCatalogosGarantias();
    const blob = new Blob(["ok"], { type: "image/png" });
    port.listarResponse = pagina;
    port.obtenerResponse = detalle;
    port.obtenerCatalogosResponse = catalogos;
    port.obtenerPermisosResponse = ["garantias:leer", "garantias:cerrar"];
    port.descargarImagenResponse = blob;

    const controller = new AbortController();

    expect(
      await listarGarantias(
        port,
        { estado: "abierto" },
        { limit: 20, cursor: "c1" },
        controller.signal,
      ),
    ).toBe(pagina);
    expect(
      await obtenerDetalleGarantia(port, "gar-1", controller.signal),
    ).toBe(detalle);
    expect(await obtenerCatalogosGarantias(port, controller.signal)).toBe(
      catalogos,
    );
    expect(await obtenerPermisosGarantias(port, controller.signal)).toEqual([
      "garantias:leer",
      "garantias:cerrar",
    ]);
    expect(
      await descargarImagenGarantia(
        port,
        "gar-1",
        "evt-1",
        "img-1",
        controller.signal,
      ),
    ).toBe(blob);

    expect(port.listarCalls[0]).toEqual({
      filtros: { estado: "abierto" },
      pagina: { limit: 20, cursor: "c1" },
      signal: controller.signal,
    });
    expect(port.obtenerCalls[0]).toEqual({
      id: "gar-1",
      signal: controller.signal,
    });
    expect(port.obtenerCatalogosCalls[0]).toEqual({
      signal: controller.signal,
    });
    expect(port.obtenerPermisosCalls[0]).toEqual({
      signal: controller.signal,
    });
    expect(port.descargarImagenCalls[0]).toEqual({
      garantiaId: "gar-1",
      eventoId: "evt-1",
      imagenId: "img-1",
      signal: controller.signal,
    });
  });

  it("delega todos los comandos al puerto con la identidad recibida", async () => {
    const port = new FakeGarantiasPort();
    const identidad = nuevaIdentidadComando();
    const controller = new AbortController();
    const firma = new File(["firma"], "firma.png", { type: "image/png" });

    await agregarArticuloGarantia(
      port,
      "gar-1",
      { clave: "PISO-1", description: "Silla" },
      identidad,
      controller.signal,
    );
    await avanzarArticuloGarantia(
      port,
      "gar-1",
      "art-1",
      { etapa_destino: "en_revision" },
      identidad,
      controller.signal,
    );
    await ejecutarComandoArticuloGarantia(
      port,
      "gar-1",
      "art-1",
      { tipo: "diagnostico", ruta: "taller" },
      identidad,
      controller.signal,
    );
    await ejecutarComandoFolioGarantia(
      port,
      "gar-1",
      { tipo: "iniciar-proceso" },
      identidad,
      controller.signal,
    );
    await entregarGarantia(
      port,
      "gar-1",
      firma,
      19.7,
      -101.2,
      identidad,
      controller.signal,
    );

    expect(port.agregarArticuloCalls[0].identidad).toBe(identidad);
    expect(port.avanzarArticuloCalls[0].solicitud.etapa_destino).toBe(
      "en_revision",
    );
    expect(port.ejecutarComandoArticuloCalls[0].comando).toEqual({
      tipo: "diagnostico",
      ruta: "taller",
    });
    expect(port.ejecutarComandoFolioCalls[0].comando).toEqual({
      tipo: "iniciar-proceso",
    });
    expect(port.entregarGarantiaCalls[0]).toMatchObject({
      garantiaId: "gar-1",
      firma,
      gpsLat: 19.7,
      gpsLon: -101.2,
      identidad,
      signal: controller.signal,
    });
  });
});

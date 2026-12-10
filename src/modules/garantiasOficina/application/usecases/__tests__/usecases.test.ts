import { describe, expect, it } from "vitest";
import { nuevaIdentidadComando } from "../../../domain/comandos";
import { DomainError } from "../../../domain/errors";
import {
  FakeGarantiasPort,
  makeFakeCatalogosGarantias,
  makeFakeContadoresGarantias,
  makeFakeDetalleGarantia,
  makeFakePaginaGarantias,
} from "../../__tests__/fakeGarantiasPort";
import {
  descargarImagenGarantia,
  listarGarantias,
  obtenerCatalogosGarantias,
  obtenerContadoresGarantias,
  obtenerDetalleGarantia,
  obtenerPermisosGarantias,
} from "../consultas";
import {
  agregarArticuloGarantia,
  avanzarArticuloGarantia,
  ejecutarComandoArticuloGarantia,
  ejecutarComandoFolioGarantia,
} from "../comandos";

describe("Casos de uso de Garantías de oficina", () => {
  it("delega las consultas al puerto conservando filtros, paginación y signal", async () => {
    const port = new FakeGarantiasPort();
    const pagina = makeFakePaginaGarantias({ next_cursor: "c2", has_more: true });
    const detalle = makeFakeDetalleGarantia();
    const catalogos = makeFakeCatalogosGarantias();
    const contadores = makeFakeContadoresGarantias({ todas: 21 });
    const blob = new Blob(["ok"], { type: "image/png" });
    port.listarResponse = pagina;
    port.obtenerContadoresResponse = contadores;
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
      await obtenerContadoresGarantias(
        port,
        { q: "Martha", origen: "cliente", mios: true },
        controller.signal,
      ),
    ).toBe(contadores);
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
    expect(port.obtenerContadoresCalls[0]).toEqual({
      filtros: { q: "Martha", origen: "cliente", mios: true },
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
  });

  it("rechaza con DomainError cuando descargarImagenGarantia recibe un Blob que no es imagen", async () => {
    const port = new FakeGarantiasPort();
    port.descargarImagenResponse = new Blob(['{"error":true}'], {
      type: "application/json",
    });

    await expect(
      descargarImagenGarantia(port, "gar-1", "evt-1", "img-1"),
    ).rejects.toMatchObject({
      name: "DomainError",
      code: "imagen_invalida",
      message: "El archivo recibido no es una imagen.",
    });
  });

  it("encola errores consecutivos en FakeGarantiasPort en orden FIFO y luego responde normal", async () => {
    const port = new FakeGarantiasPort();
    port.queueError(
      "ejecutarComandoFolio",
      new DomainError("http_422", "Primer error."),
      new DomainError("http_422", "Segundo error."),
    );

    const identidad = nuevaIdentidadComando();

    await expect(
      ejecutarComandoFolioGarantia(
        port,
        "gar-1",
        { tipo: "cerrar" },
        identidad,
      ),
    ).rejects.toMatchObject({
      code: "http_422",
      message: "Primer error.",
    });

    await expect(
      ejecutarComandoFolioGarantia(
        port,
        "gar-1",
        { tipo: "cerrar" },
        identidad,
      ),
    ).rejects.toMatchObject({
      code: "http_422",
      message: "Segundo error.",
    });

    await expect(
      ejecutarComandoFolioGarantia(
        port,
        "gar-1",
        { tipo: "cerrar" },
        identidad,
      ),
    ).resolves.toEqual({ ok: true });
    expect(port.ejecutarComandoFolioCalls).toHaveLength(3);
  });
});

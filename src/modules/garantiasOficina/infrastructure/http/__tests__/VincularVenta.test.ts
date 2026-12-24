import { describe, expect, it, vi } from "vitest";
import { AxiosError, type AxiosInstance, type AxiosResponse } from "axios";
import { vincularVentaGarantia } from "../../../application/usecases/comandos";
import { mapGarantia, mapVentasDeCliente } from "../../mappers/dtoADominio";
import { HttpGarantiasAdapter } from "../HttpGarantiasAdapter";

const identidad = {
  claveIdempotencia: "22222222-2222-4222-8222-222222222222",
  deviceCreatedAt: "2026-12-22T15:00:00.000Z",
};

function folioCrudo(extra: Record<string, unknown> = {}) {
  return {
    id: "g-1",
    folio: "G-010",
    origen: "cliente",
    estado: "abierto",
    description: "x",
    abierto_por: "u",
    created_at: "2026-12-22T10:00:00Z",
    updated_at: "2026-12-22T10:00:00Z",
    articulos: [],
    acciones_disponibles: [],
    ...extra,
  };
}

describe("vincular venta: comando", () => {
  it("POST /garantias/{id}/vincular-venta con venta_id, device_created_at y Idempotency-Key", async () => {
    const post = vi.fn().mockResolvedValue({ data: { ok: true } });
    const adapter = new HttpGarantiasAdapter({ post } as unknown as AxiosInstance);
    const port = adapter;

    await vincularVentaGarantia(port, "g 1", 4321, identidad);

    expect(post).toHaveBeenCalledWith(
      "/garantias/g%201/vincular-venta",
      { venta_id: 4321, device_created_at: identidad.deviceCreatedAt },
      expect.objectContaining({
        headers: { "Idempotency-Key": identidad.claveIdempotencia },
      }),
    );
  });

  it("lista las ventas del cliente por GET /garantias/clientes/{id}/ventas", async () => {
    const get = vi.fn().mockResolvedValue({
      data: { cliente: { cliente_id: 7, nombre: "Ana" }, ventas: [] },
    });
    const adapter = new HttpGarantiasAdapter({ get } as unknown as AxiosInstance);
    const r = await adapter.listarVentasCliente(7);
    expect(get).toHaveBeenCalledWith(
      "/garantias/clientes/7/ventas",
      expect.anything(),
    );
    expect(r.cliente_nombre).toBe("Ana");
  });
});

describe("vincular venta: búsqueda por folio", () => {
  it("codifica el folio en la query y recorta espacios", async () => {
    const get = vi.fn().mockResolvedValue({
      data: { cliente: { cliente_id: 7, nombre: "Ana" }, ventas: [] },
    });
    const adapter = new HttpGarantiasAdapter({ get } as unknown as AxiosInstance);
    await adapter.listarVentasCliente(7, { folio: "  A/1 &x=2#ñ " });
    expect(get.mock.calls[0][0]).toBe(
      "/garantias/clientes/7/ventas?folio=A%2F1%20%26x%3D2%23%C3%B1",
    );
  });

  it("folio vacío no agrega query", async () => {
    const get = vi.fn().mockResolvedValue({
      data: { cliente: { cliente_id: 7, nombre: "Ana" }, ventas: [] },
    });
    const adapter = new HttpGarantiasAdapter({ get } as unknown as AxiosInstance);
    await adapter.listarVentasCliente(7, { folio: "   " });
    expect(get.mock.calls[0][0]).toBe("/garantias/clientes/7/ventas");
  });
});

describe("vincular venta: mapeo", () => {
  it("folio sin venta: nulos se leen sin romper y venta_por_vincular llega", () => {
    const g = mapGarantia(
      folioCrudo({
        venta_por_vincular: true,
        venta_folio_capturado: "A-123",
        venta_id: null,
        estado_cuenta: null,
        vigencia_hasta: null,
      }),
    );
    expect(g.venta_por_vincular).toBe(true);
    expect(g.venta_folio_capturado).toBe("A-123");
    expect(g.venta_id).toBeUndefined();
    expect(g.estado_cuenta).toBeUndefined();
    expect(g.vigencia_hasta).toBeUndefined();
  });

  it("sin el campo, venta_por_vincular es false", () => {
    expect(mapGarantia(folioCrudo()).venta_por_vincular).toBe(false);
  });

  it("mapea ventas del cliente con garantia_abierta", () => {
    const r = mapVentasDeCliente({
      cliente: { cliente_id: 7, nombre: "Ana" },
      ventas: [
        {
          venta_id: 1,
          folio: "V-1",
          fecha: "2026-01-02",
          estado_cuenta: { codigo: "liquidada", etiqueta: "Liquidada" },
          vigencia_hasta: "2027-01-02",
          garantia_vigente: true,
          articulos: [
            { articulo_id: 5, nombre: "Sala", unidades: "1" },
          ],
          garantia_abierta: { id: "g-9", folio: "G-009" },
        },
      ],
    });
    expect(r.ventas[0].garantia_abierta).toEqual({ id: "g-9", folio: "G-009" });
    expect(r.ventas[0].articulos[0].nombre).toBe("Sala");
  });
});

describe("vincular venta: mensajes de error (forma Huma real vía adaptador)", () => {
  // Forma de msp-api garhttp/errores.go: huma.NewError(status, msg, {message:"code=<codigo>"}).
  async function errorDe(status: number, code: string, detail: string) {
    const e = new AxiosError("fallo");
    e.response = {
      status,
      data: {
        title: "Unprocessable Entity",
        status,
        detail,
        errors: [{ message: `code=${code}` }],
      },
    } as AxiosResponse;
    const post = vi.fn().mockRejectedValue(e);
    const adapter = new HttpGarantiasAdapter({ post } as unknown as AxiosInstance);
    return vincularVentaGarantia(adapter, "g-1", 1, identidad).then(
      () => {
        throw new Error("debió fallar");
      },
      (err: unknown) => err as { code: string; message: string },
    );
  }

  it.each([
    [422, "warranty_sale_already_linked", "Esta garantía ya tiene una venta vinculada."],
    [422, "warranty_sale_not_of_client", "La venta no pertenece a este cliente."],
    [422, "warranty_sale_not_linked", "Vincula la venta antes de continuar."],
  ])("%i %s", async (status, code, esperado) => {
    const err = await errorDe(status, code, "texto del servidor");
    expect(err.code).toBe(code);
    expect(err.message).toBe(esperado);
  });

  it("warranty_sale_has_open_folio conserva el texto del servidor con el folio", async () => {
    const err = await errorDe(
      409,
      "warranty_sale_has_open_folio",
      "la venta ya tiene abierta la garantía G-123",
    );
    expect(err.code).toBe("warranty_sale_has_open_folio");
    expect(err.message).toBe("la venta ya tiene abierta la garantía G-123");
  });
});

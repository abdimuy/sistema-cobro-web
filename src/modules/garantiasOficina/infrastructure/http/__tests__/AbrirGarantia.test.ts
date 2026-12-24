import { describe, expect, it, vi } from "vitest";
import { AxiosError, type AxiosInstance, type AxiosResponse } from "axios";
import { abrirGarantia } from "../../../application/usecases/comandos";
import { mapVentasDeCliente } from "../../mappers/dtoADominio";
import { HttpGarantiasAdapter } from "../HttpGarantiasAdapter";

const identidad = {
  claveIdempotencia: "33333333-3333-4333-8333-333333333333",
  deviceCreatedAt: "2026-12-24T15:00:00.000Z",
};

function respuesta() {
  return { data: { id: "g-nueva", folio: "GA-000903", origen: "cliente" } };
}

describe("abrir garantía: POST /garantias", () => {
  it("de cliente: cliente_id, venta_id, description, device_created_at e Idempotency-Key", async () => {
    const post = vi.fn().mockResolvedValue(respuesta());
    const adapter = new HttpGarantiasAdapter({ post } as unknown as AxiosInstance);

    const r = await abrirGarantia(
      adapter,
      { origen: "cliente", cliente_id: 24037, venta_id: 118233, description: "Costura abierta" },
      identidad,
    );

    expect(post).toHaveBeenCalledWith(
      "/garantias",
      {
        origen: "cliente",
        cliente_id: 24037,
        venta_id: 118233,
        description: "Costura abierta",
        device_created_at: identidad.deviceCreatedAt,
      },
      expect.objectContaining({
        headers: { "Idempotency-Key": identidad.claveIdempotencia },
      }),
    );
    expect(r).toEqual({ id: "g-nueva", folio: "GA-000903" });
  });

  it("de piso: sólo origen, description y device_created_at", async () => {
    const post = vi.fn().mockResolvedValue(respuesta());
    const adapter = new HttpGarantiasAdapter({ post } as unknown as AxiosInstance);

    await abrirGarantia(adapter, { origen: "piso", description: "Rayado" }, identidad);

    expect(post.mock.calls[0][1]).toEqual({
      origen: "piso",
      description: "Rayado",
      device_created_at: identidad.deviceCreatedAt,
    });
  });

  it("409 warranty_sale_has_open_folio llega con el mensaje del servidor", async () => {
    const error = new AxiosError("conflict", "ERR_BAD_REQUEST", undefined, undefined, {
      status: 409,
      data: {
        title: "Conflict",
        detail: "la venta ya tiene abierta la garantía GA-002781",
        errors: [{ message: "code=warranty_sale_has_open_folio" }],
      },
    } as AxiosResponse);
    const post = vi.fn().mockRejectedValue(error);
    const adapter = new HttpGarantiasAdapter({ post } as unknown as AxiosInstance);

    await expect(
      abrirGarantia(
        adapter,
        { origen: "cliente", cliente_id: 1, venta_id: 2, description: "x" },
        identidad,
      ),
    ).rejects.toMatchObject({
      code: "warranty_sale_has_open_folio",
      message: "la venta ya tiene abierta la garantía GA-002781",
    });
  });
});

describe("ventas del cliente: requiere_calle", () => {
  const base = { ventas: [] };
  it.each([
    [{ cliente_id: 1, nombre: "A", domicilio: { calle: "AV 15 DE MAYO" } }, false],
    [{ cliente_id: 1, nombre: "A", domicilio: { colonia: "CENTRO" } }, true],
    [{ cliente_id: 1, nombre: "A", domicilio: { calle: "  " } }, true],
  ])("domicilio %j → requiere_calle %s", (cliente, esperado) => {
    expect(mapVentasDeCliente({ ...base, cliente }).requiere_calle).toBe(esperado);
  });

  it("sin domicilio en la respuesta no se decide", () => {
    const r = mapVentasDeCliente({ ...base, cliente: { cliente_id: 1, nombre: "A" } });
    expect(r.requiere_calle).toBeUndefined();
  });
});

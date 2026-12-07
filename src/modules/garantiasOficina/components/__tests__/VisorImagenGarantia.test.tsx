import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { FakeGarantiasPort } from "../../application/__tests__/fakeGarantiasPort";
import { DomainError } from "../../domain/errors";
import { renderConGarantias } from "../../test/renderConGarantias";
import { VisorImagenGarantia } from "../VisorImagenGarantia";

function montar(imagenId = "imagen-1", port = new FakeGarantiasPort()) {
  return renderConGarantias(
    <VisorImagenGarantia
      garantiaId="garantia-1"
      eventoId="evento-1"
      imagenId={imagenId}
    />,
    { port },
  );
}

describe("VisorImagenGarantia", () => {
  beforeEach(() => {
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:imagen-de-prueba"),
      revokeObjectURL: vi.fn(),
    });
  });

  afterEach(() => {
    // React debe desmontar el visor mientras el mock de URL sigue activo.
    cleanup();
    vi.unstubAllGlobals();
  });

  it("no descarga imágenes antes de abrir el visor", () => {
    const { port } = montar();
    expect(port.descargarImagenCalls).toHaveLength(0);
  });

  it("descarga y muestra una imagen autenticada", async () => {
    const port = new FakeGarantiasPort();
    port.descargarImagenResponse = new Blob(["imagen"], { type: "image/png" });

    montar("imagen-1", port);

    fireEvent.click(screen.getByRole("button", { name: "Ver imagen" }));

    const imagen = await screen.findByRole("img", {
      name: "Evidencia fotográfica de garantía",
    });

    expect(imagen.getAttribute("src")).toBe("blob:imagen-de-prueba");
    expect(port.descargarImagenCalls).toHaveLength(1);
    expect(port.descargarImagenCalls[0]).toMatchObject({
      garantiaId: "garantia-1",
      eventoId: "evento-1",
      imagenId: "imagen-1",
    });
    expect(port.descargarImagenCalls[0].signal).toBeInstanceOf(AbortSignal);
  });

  it("libera la URL temporal al cerrar", async () => {
    const port = new FakeGarantiasPort();
    port.descargarImagenResponse = new Blob(["imagen"], { type: "image/jpeg" });

    montar("imagen-1", port);

    fireEvent.click(screen.getByRole("button", { name: "Ver imagen" }));

    await screen.findByRole("img", {
      name: "Evidencia fotográfica de garantía",
    });

    fireEvent.click(screen.getByRole("button", { name: "Cerrar imagen" }));

    await waitFor(() => {
      expect(URL.revokeObjectURL).toHaveBeenCalledWith(
        "blob:imagen-de-prueba",
      );
    });

    expect(screen.queryByRole("img")).toBeNull();
  });

  it("presenta el error HTTP sin mostrar imagen", async () => {
    const port = new FakeGarantiasPort();
    port.throwOnNext.descargarImagen = new DomainError(
      "http_403",
      "Acceso denegado",
    );

    montar("imagen-1", port);
    fireEvent.click(screen.getByRole("button", { name: "Ver imagen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Acceso denegado",
    );
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("rechaza contenido que no sea una imagen", async () => {
    const port = new FakeGarantiasPort();
    port.descargarImagenResponse = new Blob(["error"], {
      type: "application/json",
    });

    montar("imagen-1", port);
    fireEvent.click(screen.getByRole("button", { name: "Ver imagen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "El archivo recibido no es una imagen.",
    );
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it("cancela una descarga pendiente al cerrar", async () => {
    const port = new FakeGarantiasPort();
    port.descargarImagenResponse = () => new Promise<Blob>(() => {});

    montar("imagen-1", port);
    fireEvent.click(screen.getByRole("button", { name: "Ver imagen" }));

    const signal = port.descargarImagenCalls[0]?.signal;
    expect(signal?.aborted).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Cerrar imagen" }));

    expect(signal?.aborted).toBe(true);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it("muestra etiqueta y botones específicos cuando la evidencia es firma de conformidad", async () => {
    const port = new FakeGarantiasPort();
    port.descargarImagenResponse = new Blob(["firma"], { type: "image/png" });

    renderConGarantias(
      <VisorImagenGarantia
        garantiaId="garantia-1"
        eventoId="evento-1"
        imagenId="firma-1"
        esFirma
      />,
      { port },
    );

    expect(screen.getByText("Firma de conformidad")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Ver firma de conformidad" }),
    );

    const imagen = await screen.findByRole("img", {
      name: "Firma de conformidad",
    });
    expect(imagen.getAttribute("src")).toBe("blob:imagen-de-prueba");
    expect(
      screen.getByRole("button", { name: "Cerrar firma" }),
    ).toBeInTheDocument();
  });

  it("libera la URL temporal al desmontar el componente con la imagen abierta (F9)", async () => {
    const port = new FakeGarantiasPort();
    port.descargarImagenResponse = new Blob(["imagen"], { type: "image/png" });

    const { unmount } = montar("imagen-1", port);

    fireEvent.click(screen.getByRole("button", { name: "Ver imagen" }));

    await screen.findByRole("img", {
      name: "Evidencia fotográfica de garantía",
    });
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();

    unmount();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith(
      "blob:imagen-de-prueba",
    );
  });
});

import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  firebaseAuthModuleMock,
  firebaseFirestoreModuleMock,
  resetFirebaseMocks,
} from "../../../../../test/firebaseMocks";
import { server } from "../../../../../test/msw/server";
import { crearGarantiasPort } from "../crearGarantiasPort";

vi.mock("firebase/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("firebase/auth")>()),
  ...firebaseAuthModuleMock(),
}));

vi.mock("firebase/firestore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("firebase/firestore")>()),
  ...firebaseFirestoreModuleMock(),
}));

describe("crearGarantiasPort — composición real con apiClient (F8)", () => {
  beforeEach(() => {
    resetFirebaseMocks();
  });

  it("descarga imágenes usando apiClient y envía el token Authorization Bearer", async () => {
    let authRecibido: string | null = null;

    server.use(
      http.get(
        "*/v2/garantias/:garantiaId/eventos/:eventoId/imagenes/:imagenId",
        ({ request }) => {
          authRecibido = request.headers.get("authorization");
          return new HttpResponse(new Uint8Array([137, 80, 78, 71]), {
            status: 200,
            headers: { "Content-Type": "image/png" },
          });
        },
      ),
    );

    const blob = await crearGarantiasPort().descargarImagen(
      "gar-1",
      "evt-1",
      "img-1",
    );

    expect(authRecibido).toBe("Bearer token-del-admin");
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.size).toBeGreaterThan(0);
    expect(blob.type.startsWith("image/png")).toBe(true);
  });
});

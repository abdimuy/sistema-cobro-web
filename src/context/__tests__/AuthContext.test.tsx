import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  initializeApp: vi.fn((_config: unknown, name?: string) => ({
    name: name ?? "[DEFAULT]",
  })),
  getAuth: vi.fn((app?: { name?: string }) => ({
    appName: app?.name ?? "[DEFAULT]",
    currentUser: null,
    authStateReady: vi.fn(async () => {}),
  })),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChanged: vi.fn((_auth: unknown, cb: (user: unknown) => void) => {
    cb(null);
    return () => {};
  }),
  getFirestore: vi.fn((...args: unknown[]) => {
    void args;
    return { __fake: "firestore" };
  }),
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  getDoc: vi.fn(),
  onSnapshot: vi.fn((...args: unknown[]) => {
    void args;
    return () => {};
  }),
  updateDoc: vi.fn(async (...args: unknown[]) => {
    void args;
  }),
}));

vi.mock("firebase/app", () => ({
  initializeApp: (...args: unknown[]) =>
    mocks.initializeApp(args[0], args[1] as string | undefined),
}));

vi.mock("firebase/auth", () => ({
  getAuth: (...args: unknown[]) =>
    mocks.getAuth(args[0] as { name?: string } | undefined),
  signInWithEmailAndPassword: (...args: unknown[]) =>
    mocks.signInWithEmailAndPassword(...args),
  signOut: (...args: unknown[]) => mocks.signOut(...args),
  onAuthStateChanged: (...args: unknown[]) =>
    mocks.onAuthStateChanged(args[0], args[1] as (user: unknown) => void),
}));

vi.mock("firebase/firestore", () => ({
  getFirestore: (...args: unknown[]) => mocks.getFirestore(...args),
  doc: (...args: unknown[]) =>
    mocks.doc(args[0], args[1] as string, args[2] as string),
  getDoc: (...args: unknown[]) => mocks.getDoc(...args),
  onSnapshot: (...args: unknown[]) => mocks.onSnapshot(...args),
  updateDoc: (...args: unknown[]) => mocks.updateDoc(...args),
  Timestamp: { now: () => ({ seconds: 0, nanoseconds: 0 }) },
}));

vi.mock("../../utils/deviceFingerprint", () => ({
  getDeviceFingerprint: vi.fn(async () => ({
    deviceId: "dev-test",
    label: "Test",
    platform: "desktop" as const,
  })),
}));

describe("AuthContext", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signOut.mockResolvedValue(undefined);
    sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    sessionStorage.clear();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("cierra sesión en Firebase si falta el documento users/{uid} en Firestore", async () => {
    vi.stubEnv("VITE_AUTH_LOCAL", "false");
    vi.resetModules();

    mocks.signInWithEmailAndPassword.mockResolvedValue({
      user: { uid: "uid-sin-doc", email: "nadie@msp.com" },
    });
    mocks.getDoc.mockResolvedValue({
      exists: () => false,
    });

    const { AuthProvider, useAuth } = await import("../AuthContext");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthProvider>{children}</AuthProvider>
    );

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let errorCapturado: unknown;
    await act(async () => {
      try {
        await result.current.login("nadie@msp.com", "123456");
      } catch (error) {
        errorCapturado = error;
      }
    });

    expect((errorCapturado as Error).message).toBe(
      "Usuario no encontrado en la base de datos",
    );
    expect(mocks.signInWithEmailAndPassword).toHaveBeenCalledTimes(1);
    expect(mocks.getDoc).toHaveBeenCalledTimes(1);
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
    expect(result.current.isAuthenticated).toBe(false);
  });

  it("cierra sesión en Firebase si el usuario tiene isActive === false", async () => {
    vi.stubEnv("VITE_AUTH_LOCAL", "false");
    vi.resetModules();

    mocks.signInWithEmailAndPassword.mockResolvedValue({
      user: { uid: "uid-inactivo", email: "inactivo@msp.com" },
    });
    mocks.getDoc.mockResolvedValue({
      exists: () => true,
      id: "uid-inactivo",
      data: () => ({
        EMAIL: "inactivo@msp.com",
        ROL: "OPERADOR",
        isActive: false,
      }),
    });

    const { AuthProvider, useAuth } = await import("../AuthContext");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthProvider>{children}</AuthProvider>
    );

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let errorCapturado: unknown;
    await act(async () => {
      try {
        await result.current.login("inactivo@msp.com", "123456");
      } catch (error) {
        errorCapturado = error;
      }
    });

    expect((errorCapturado as Error).message).toBe(
      "Usuario inactivo. Contacta al administrador.",
    );
    expect(mocks.signInWithEmailAndPassword).toHaveBeenCalledTimes(1);
    expect(mocks.getDoc).toHaveBeenCalledTimes(1);
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
    expect(result.current.isAuthenticated).toBe(false);
  });

  it("en modo local no inicializa Firebase, autentica solo con correo como SUPER_ADMIN y genera token dev:<uid>:<email>", async () => {
    vi.stubEnv("VITE_AUTH_LOCAL", "true");
    vi.resetModules();

    const firebaseMod = await import("../../../firebase");
    const { AuthProvider, useAuth } = await import("../AuthContext");

    expect(mocks.initializeApp).not.toHaveBeenCalled();
    expect(mocks.getAuth).not.toHaveBeenCalled();
    expect(mocks.getFirestore).not.toHaveBeenCalled();

    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthProvider>{children}</AuthProvider>
    );

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.isAuthenticated).toBe(false);
    expect(firebaseMod.auth.currentUser).toBeNull();

    await act(async () => {
      await result.current.login("Ruben+garantias@msp.com", "");
    });

    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.userData).toMatchObject({
      ID: "dev-ruben-garantias",
      EMAIL: "ruben+garantias@msp.com",
      ROL: "SUPER_ADMIN",
    });

    await firebaseMod.auth.authStateReady();
    expect(firebaseMod.auth.currentUser?.uid).toBe("dev-ruben-garantias");
    await expect(firebaseMod.auth.currentUser?.getIdToken()).resolves.toBe(
      "dev:dev-ruben-garantias:ruben+garantias@msp.com",
    );

    expect(mocks.signInWithEmailAndPassword).not.toHaveBeenCalled();
    expect(mocks.getDoc).not.toHaveBeenCalled();
    expect(mocks.onSnapshot).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(firebaseMod.auth.currentUser).toBeNull();
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it("cierra sesión en onAuthStateChanged si el usuario persistido tiene isActive === false", async () => {
    vi.stubEnv("VITE_AUTH_LOCAL", "false");
    vi.resetModules();

    mocks.onAuthStateChanged.mockImplementationOnce(
      (_auth: unknown, cb: (user: unknown) => void) => {
        void cb({ uid: "uid-persistido-inactivo", email: "inactivo@msp.com" });
        return () => {};
      },
    );
    mocks.getDoc.mockResolvedValue({
      exists: () => true,
      id: "uid-persistido-inactivo",
      data: () => ({
        EMAIL: "inactivo@msp.com",
        ROL: "OPERADOR",
        isActive: false,
      }),
    });

    const { AuthProvider, useAuth } = await import("../AuthContext");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthProvider>{children}</AuthProvider>
    );

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(mocks.getDoc).toHaveBeenCalledTimes(1);
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
    expect(mocks.updateDoc).not.toHaveBeenCalled();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.userData).toBeNull();
    expect(result.current.error).toBe(
      "Usuario inactivo. Contacta al administrador.",
    );
  });

  it("cierra sesión en onAuthStateChanged si falta el documento users/{uid}", async () => {
    vi.stubEnv("VITE_AUTH_LOCAL", "false");
    vi.resetModules();

    mocks.onAuthStateChanged.mockImplementationOnce(
      (_auth: unknown, cb: (user: unknown) => void) => {
        void cb({ uid: "uid-persistido-sin-doc", email: "nadie@msp.com" });
        return () => {};
      },
    );
    mocks.getDoc.mockResolvedValue({
      exists: () => false,
    });

    const { AuthProvider, useAuth } = await import("../AuthContext");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthProvider>{children}</AuthProvider>
    );

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(mocks.getDoc).toHaveBeenCalledTimes(1);
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
    expect(mocks.updateDoc).not.toHaveBeenCalled();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.userData).toBeNull();
    expect(result.current.error).toBe(
      "Usuario no encontrado en la base de datos",
    );
  });

  it("conserva la sesión y muestra aviso en onAuthStateChanged si falla la lectura de Firestore por red", async () => {
    vi.stubEnv("VITE_AUTH_LOCAL", "false");
    vi.resetModules();
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      mocks.onAuthStateChanged.mockImplementationOnce(
        (_auth: unknown, cb: (user: unknown) => void) => {
          void cb({ uid: "uid-red-caida", email: "activo@msp.com" });
          return () => {};
        },
      );
      mocks.getDoc.mockRejectedValue(new Error("network offline"));

      const { AuthProvider, useAuth } = await import("../AuthContext");
      const wrapper = ({ children }: { children: ReactNode }) => (
        <AuthProvider>{children}</AuthProvider>
      );

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      expect(mocks.getDoc).toHaveBeenCalledTimes(1);
      expect(mocks.signOut).not.toHaveBeenCalled();
      expect(mocks.updateDoc).not.toHaveBeenCalled();
      expect(result.current.user?.uid).toBe("uid-red-caida");
      expect(result.current.error).toBe(
        "No se pudo verificar tu perfil por un problema de conexión. Intenta de nuevo.",
      );
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it("en login conserva la sesión sin llamar signOut si falla la lectura de Firestore por red", async () => {
    vi.stubEnv("VITE_AUTH_LOCAL", "false");
    vi.resetModules();
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      mocks.signInWithEmailAndPassword.mockResolvedValue({
        user: { uid: "uid-login-red", email: "activo@msp.com" },
      });
      mocks.getDoc.mockRejectedValue(new Error("network offline"));

      const { AuthProvider, useAuth } = await import("../AuthContext");
      const wrapper = ({ children }: { children: ReactNode }) => (
        <AuthProvider>{children}</AuthProvider>
      );

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => expect(result.current.loading).toBe(false));

      let errorCapturado: unknown;
      await act(async () => {
        try {
          await result.current.login("activo@msp.com", "123456");
        } catch (error) {
          errorCapturado = error;
        }
      });

      expect((errorCapturado as Error).message).toBe(
        "No se pudieron cargar los datos del usuario. Verifica tu conexión e intenta de nuevo.",
      );
      expect(mocks.signOut).not.toHaveBeenCalled();
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it("deriva el uid local dev-<slug> compatible con usuarios-prueba-local.sh", async () => {
    const { derivarUidLocal, crearUsuarioLocal } = await import(
      "../../lib/authLocal"
    );

    expect(derivarUidLocal("ruben+sin-autorizar@msp.com")).toBe(
      "dev-ruben-sin-autorizar",
    );
    expect(derivarUidLocal("Ruben.Cruz+garantias@msp.com")).toBe(
      "dev-ruben-cruz-garantias",
    );

    const sinAutorizar = crearUsuarioLocal("ruben+sin-autorizar@msp.com");
    expect(sinAutorizar.uid).toBe("dev-ruben-sin-autorizar");
    await expect(sinAutorizar.getIdToken()).resolves.toBe(
      "dev:dev-ruben-sin-autorizar:ruben+sin-autorizar@msp.com",
    );

    const conPunto = crearUsuarioLocal("Ruben.Cruz+garantias@msp.com");
    expect(conPunto.uid).toBe("dev-ruben-cruz-garantias");
    await expect(conPunto.getIdToken()).resolves.toBe(
      "dev:dev-ruben-cruz-garantias:ruben.cruz+garantias@msp.com",
    );
  });
});

import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import LoginPage from "../LoginPage";

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
}));

vi.mock("../../../hooks/useAuth", () => ({
  useAuth: () => mocks.useAuth(),
}));
vi.mock("../../../hooks/usePermissions", () => ({
  usePermissions: () => ({ getFirstAvailableRoute: () => "/clientes" }),
}));

function Ubicacion() {
  const l = useLocation();
  return <div data-testid="ubicacion">{`${l.pathname}${l.search}`}</div>;
}

function montar(from?: { pathname: string; search: string }) {
  render(
    <MemoryRouter initialEntries={[{ pathname: "/login", state: from ? { from } : undefined }]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Ubicacion />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("LoginPage", () => {
  beforeEach(() => {
    mocks.useAuth.mockReset();
    mocks.useAuth.mockReturnValue({
      login: vi.fn(),
      loading: false,
      error: null,
      clearError: vi.fn(),
      isAuthenticated: true,
      deviceBlocked: false,
      deviceInfo: null,
      logout: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it("respeta el deep-link de la ficha (/?usuario=…) que lo mandó al login", () => {
    montar({ pathname: "/", search: "?usuario=uid-juan&pestana=cuentas" });
    expect(screen.getByTestId("ubicacion")).toHaveTextContent("/?usuario=uid-juan&pestana=cuentas");
  });

  it("respeta otra pantalla de origen", () => {
    montar({ pathname: "/rutas", search: "" });
    expect(screen.getByTestId("ubicacion")).toHaveTextContent(/^\/rutas$/);
  });

  it("sin origen, o con '/' a secas, va a su primera pantalla", () => {
    montar({ pathname: "/", search: "" });
    expect(screen.getByTestId("ubicacion")).toHaveTextContent(/^\/clientes$/);
  });

  it("sin estado, a su primera pantalla", () => {
    montar();
    expect(screen.getByTestId("ubicacion")).toHaveTextContent(/^\/clientes$/);
  });

  it("muestra el error cuando falla el login y lo limpia al escribir en un campo", async () => {
    const user = userEvent.setup();
    const clearErrorSpy = vi.fn();

    mocks.useAuth.mockImplementation(() => {
      const [error, setError] = useState<string | null>(null);
      return {
        login: async () => {
          setError("Firebase: Error (auth/invalid-credential).");
          throw new Error("Firebase: Error (auth/invalid-credential).");
        },
        loading: false,
        error,
        clearError: () => {
          clearErrorSpy();
          setError(null);
        },
        isAuthenticated: false,
        deviceBlocked: false,
        deviceInfo: null,
        logout: vi.fn(),
      };
    });

    montar();

    await user.type(screen.getByLabelText(/Correo Electrónico/i), "ruben@msp.com");
    await user.type(screen.getByLabelText(/Contraseña/i), "incorrecta");
    await user.click(screen.getByRole("button", { name: "Iniciar Sesión" }));

    expect(
      await screen.findByText("Firebase: Error (auth/invalid-credential)."),
    ).toBeInTheDocument();
    expect(clearErrorSpy).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Contraseña/i), "1");

    expect(clearErrorSpy).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByText("Firebase: Error (auth/invalid-credential)."),
    ).toBeNull();
  });

  it("en modo local (VITE_AUTH_LOCAL=true) pide solo el correo sin contraseña", async () => {
    const user = userEvent.setup();
    const loginSpy = vi.fn(async () => {});

    mocks.useAuth.mockReturnValue({
      login: loginSpy,
      loading: false,
      error: null,
      clearError: vi.fn(),
      isAuthenticated: false,
      deviceBlocked: false,
      deviceInfo: null,
      logout: vi.fn(),
    });

    vi.stubEnv("VITE_AUTH_LOCAL", "true");
    vi.resetModules();

    try {
      const { default: LoginPageLocal } = await import("../LoginPage");
      render(
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route path="/login" element={<LoginPageLocal />} />
          </Routes>
        </MemoryRouter>,
      );

      expect(screen.queryByLabelText(/Contraseña/i)).toBeNull();

      const boton = screen.getByRole("button", { name: "Iniciar Sesión" });
      expect(boton).toBeDisabled();

      await user.type(screen.getByLabelText(/Correo Electrónico/i), "  ruben@msp.com  ");
      expect(boton).toBeEnabled();

      await user.click(boton);

      await waitFor(() => {
        expect(loginSpy).toHaveBeenCalledWith("ruben@msp.com", "");
      });
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});

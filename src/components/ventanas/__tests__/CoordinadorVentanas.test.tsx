import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"

const invoke = vi.fn()
const emit = vi.fn()
const oyentes: Record<string, (e: { payload: unknown }) => void> = {}
let autenticada = true
const logout = vi.fn()

vi.mock("@tauri-apps/api/core", () => ({ invoke: (...a: unknown[]) => invoke(...a) }))
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => ({ label: "main" }) }))
vi.mock("@tauri-apps/api/event", () => ({
  emit: (...a: unknown[]) => emit(...a),
  listen: async (nombre: string, cb: (e: { payload: unknown }) => void) => {
    oyentes[nombre] = cb
    return () => {}
  },
}))
vi.mock("firebase/firestore", () => ({
  doc: vi.fn(),
  getDoc: vi.fn().mockResolvedValue({ exists: () => false }),
}))
vi.mock("../../../../firebase", () => ({ db: {} }))
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }))
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated: autenticada, logout }),
}))

import { CoordinadorVentanas } from "../CoordinadorVentanas"

const montar = () =>
  render(
    <MemoryRouter initialEntries={["/clientes/1?tab=x"]}>
      <CoordinadorVentanas />
    </MemoryRouter>,
  )

beforeEach(() => {
  invoke.mockReset()
  invoke.mockResolvedValue(undefined)
  emit.mockReset()
  emit.mockResolvedValue(undefined)
  logout.mockReset()
  autenticada = true
  for (const k of Object.keys(oyentes)) delete oyentes[k]
})

describe("CoordinadorVentanas", () => {
  it("reporta la ruta a Rust", async () => {
    montar()
    await waitFor(() =>
      expect(invoke).toHaveBeenCalledWith("ventana_cambio_ruta", { ruta: "/clientes/1?tab=x" }),
    )
  })

  it("muestra la barra con un origen ajeno y no con el propio", async () => {
    montar()
    await waitFor(() => expect(oyentes["datos-cambiaron"]).toBeDefined())
    act(() => oyentes["datos-cambiaron"]({ payload: { origen: "main" } }))
    expect(screen.queryByText("Hubo cambios en otra ventana")).toBeNull()
    act(() => oyentes["datos-cambiaron"]({ payload: { origen: "ventana-2" } }))
    expect(screen.getByText("Hubo cambios en otra ventana")).toBeTruthy()
    fireEvent.click(screen.getByText("Actualizar"))
    expect(screen.queryByText("Hubo cambios en otra ventana")).toBeNull()
  })

  it("al cerrar sesión emite sesion-cerrada y cierra las secundarias", async () => {
    const { rerender } = montar()
    autenticada = false
    rerender(
      <MemoryRouter initialEntries={["/clientes/1?tab=x"]}>
        <CoordinadorVentanas />
      </MemoryRouter>,
    )
    await waitFor(() => expect(invoke).toHaveBeenCalledWith("cerrar_ventanas_secundarias"))
    expect(emit).toHaveBeenCalledWith("sesion-cerrada", { origen: "main" })
  })

  it("la principal cierra sesión al recibir sesion-cerrada", async () => {
    montar()
    await waitFor(() => expect(oyentes["sesion-cerrada"]).toBeDefined())
    act(() => oyentes["sesion-cerrada"]({ payload: { origen: "ventana-2" } }))
    expect(logout).toHaveBeenCalledTimes(1)
  })
})

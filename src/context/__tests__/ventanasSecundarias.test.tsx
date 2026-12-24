import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"

let etiqueta = "main"
const invoke = vi.fn()
const check = vi.fn()
const listen = vi.fn()
const enableAutostart = vi.fn()
const sseConnect = vi.fn()

vi.mock("@tauri-apps/api/core", () => ({ invoke: (...a: unknown[]) => invoke(...a) }))
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => ({ label: etiqueta }) }))
vi.mock("@tauri-apps/api/event", () => ({ listen: (...a: unknown[]) => listen(...a), emit: vi.fn() }))
vi.mock("@tauri-apps/plugin-updater", () => ({ check: (...a: unknown[]) => check(...a) }))
vi.mock("@tauri-apps/plugin-process", () => ({ relaunch: vi.fn() }))
vi.mock("@tauri-apps/plugin-autostart", () => ({ enable: (...a: unknown[]) => enableAutostart(...a) }))
vi.mock("sonner", () => ({ toast: { error: vi.fn(), custom: vi.fn() } }))
vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated: true, userData: { EMAIL: "a@b.c" }, user: { uid: "u" } }),
}))
vi.mock("../../hooks/useGetUser", () => ({ default: () => ({ user: null }) }))
vi.mock("../../services/sse/SSEClient", () => ({
  SSEClient: class {
    addEventListener() {}
    connect() {
      sseConnect()
    }
    disconnect() {}
  },
}))

import { UpdaterProvider, useUpdater } from "../UpdaterContext"
import { NotificationProvider } from "../NotificationContext"

function Estado() {
  const { state } = useUpdater()
  return <span data-testid="estado">{state.status}</span>
}

const actualizacion = { version: "9.9.9", downloadAndInstall: vi.fn() }

beforeEach(() => {
  etiqueta = "main"
  invoke.mockReset()
  invoke.mockResolvedValue(undefined)
  check.mockReset()
  check.mockResolvedValue(null)
  listen.mockReset()
  listen.mockResolvedValue(() => {})
  enableAutostart.mockReset()
  enableAutostart.mockResolvedValue(undefined)
  sseConnect.mockReset()
  actualizacion.downloadAndInstall.mockReset()
  actualizacion.downloadAndInstall.mockResolvedValue(undefined)
})

describe("UpdaterProvider", () => {
  it("en la principal busca actualización", async () => {
    render(<UpdaterProvider><Estado /></UpdaterProvider>)
    await waitFor(() => expect(check).toHaveBeenCalled())
  })

  it("en una secundaria no busca ni instala", async () => {
    etiqueta = "ventana-1"
    render(<UpdaterProvider><Estado /></UpdaterProvider>)
    await new Promise((r) => setTimeout(r, 20))
    expect(check).not.toHaveBeenCalled()
    expect(screen.getByTestId("estado").textContent).toBe("idle")
  })

  it("con ventanas secundarias abiertas no instala y queda en espera", async () => {
    check.mockResolvedValue(actualizacion)
    invoke.mockImplementation(async (cmd: string) => (cmd === "contar_ventanas_secundarias" ? 2 : undefined))
    render(<UpdaterProvider><Estado /></UpdaterProvider>)
    await waitFor(() => expect(screen.getByTestId("estado").textContent).toBe("waiting"))
    expect(actualizacion.downloadAndInstall).not.toHaveBeenCalled()
  })

  it("sin secundarias instala", async () => {
    check.mockResolvedValue(actualizacion)
    invoke.mockImplementation(async (cmd: string) => (cmd === "contar_ventanas_secundarias" ? 0 : undefined))
    render(<UpdaterProvider><Estado /></UpdaterProvider>)
    await waitFor(() => expect(actualizacion.downloadAndInstall).toHaveBeenCalled())
  })
})

describe("NotificationProvider", () => {
  it("en la principal conecta SSE, autoarranque y globo", async () => {
    render(<NotificationProvider><span>x</span></NotificationProvider>)
    await waitFor(() => expect(sseConnect).toHaveBeenCalled())
    expect(enableAutostart).toHaveBeenCalled()
    expect(invoke).toHaveBeenCalledWith("update_tray_badge", { count: 0 })
  })

  it("en una secundaria no conecta SSE ni toca autoarranque ni globo", async () => {
    etiqueta = "ventana-1"
    render(<NotificationProvider><span>x</span></NotificationProvider>)
    await new Promise((r) => setTimeout(r, 20))
    expect(sseConnect).not.toHaveBeenCalled()
    expect(enableAutostart).not.toHaveBeenCalled()
    expect(invoke).not.toHaveBeenCalled()
  })
})

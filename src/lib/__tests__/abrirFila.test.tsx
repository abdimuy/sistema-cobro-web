import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"

const invoke = vi.fn()
vi.mock("@tauri-apps/api/core", () => ({ invoke: (...a: unknown[]) => invoke(...a) }))
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => ({ label: "main" }) }))
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }))

import { MENU_VENTANA_EVENTO, useAbrirFila } from "../abrirFila"

const navegar = vi.fn()
function Fila() {
  const props = useAbrirFila("/clientes/9", navegar)
  return <div data-testid="fila" {...props}>fila</div>
}

describe("useAbrirFila", () => {
  beforeEach(() => {
    invoke.mockReset()
    invoke.mockResolvedValue({ resultado: "abierta", label: "ventana-1", abiertas: 1, tope: 8 })
    navegar.mockReset()
  })

  it("clic normal navega y no abre ventana", () => {
    render(<Fila />)
    fireEvent.click(screen.getByTestId("fila"))
    expect(navegar).toHaveBeenCalledTimes(1)
    expect(invoke).not.toHaveBeenCalled()
  })

  it.each([
    ["Ctrl+clic", { ctrlKey: true }],
    ["Cmd+clic", { metaKey: true }],
  ])("%s abre ventana y no navega", (_n, mods) => {
    render(<Fila />)
    fireEvent.click(screen.getByTestId("fila"), mods)
    expect(invoke).toHaveBeenCalledWith("abrir_ventana", expect.objectContaining({ ruta: "/clientes/9" }))
    expect(navegar).not.toHaveBeenCalled()
  })

  it("la rueda abre ventana, no navega y evita el autoscroll", () => {
    render(<Fila />)
    const fila = screen.getByTestId("fila")
    const noCancelado = fireEvent.mouseDown(fila, { button: 1 })
    expect(noCancelado).toBe(false)
    fireEvent(fila, new MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 }))
    expect(invoke).toHaveBeenCalledWith("abrir_ventana", expect.objectContaining({ ruta: "/clientes/9" }))
    expect(navegar).not.toHaveBeenCalled()
  })

  it("clic derecho pide el menú en la posición del cursor", () => {
    const oyente = vi.fn()
    window.addEventListener(MENU_VENTANA_EVENTO, oyente)
    render(<Fila />)
    fireEvent.contextMenu(screen.getByTestId("fila"), { clientX: 40, clientY: 50 })
    window.removeEventListener(MENU_VENTANA_EVENTO, oyente)
    expect((oyente.mock.calls[0][0] as CustomEvent).detail).toEqual({ x: 40, y: 50, ruta: "/clientes/9" })
    expect(invoke).not.toHaveBeenCalled()
  })
})

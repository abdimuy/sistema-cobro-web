import { beforeEach, describe, expect, it, vi } from "vitest"

const invoke = vi.fn()
const toastError = vi.fn()
vi.mock("@tauri-apps/api/core", () => ({ invoke: (...a: unknown[]) => invoke(...a) }))
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => ({ label: "main" }) }))
vi.mock("sonner", () => ({ toast: { error: (...a: unknown[]) => toastError(...a) } }))

import { abrirEnVentanaNueva, AVISO_TOPE_EVENTO, esVentanaPrincipal, tituloDeRuta } from "../ventanas"

describe("abrirEnVentanaNueva", () => {
  beforeEach(() => {
    invoke.mockReset()
    toastError.mockReset()
  })

  it("invoca abrir_ventana con la ruta y el título de la ruta", async () => {
    invoke.mockResolvedValue({ resultado: "abierta", label: "ventana-1", abiertas: 1, tope: 8 })
    await abrirEnVentanaNueva("/clientes/12?tab=pagos")
    expect(invoke).toHaveBeenCalledWith("abrir_ventana", {
      ruta: "/clientes/12?tab=pagos",
      titulo: "Sistema Muebles San Pablo — Cliente",
    })
  })

  it("con tope muestra el aviso y no el toast de error", async () => {
    invoke.mockResolvedValue({ resultado: "tope", label: null, abiertas: 3, tope: 3 })
    const aviso = vi.fn()
    window.addEventListener(AVISO_TOPE_EVENTO, aviso)
    await abrirEnVentanaNueva("/")
    window.removeEventListener(AVISO_TOPE_EVENTO, aviso)
    expect(aviso).toHaveBeenCalledTimes(1)
    expect((aviso.mock.calls[0][0] as CustomEvent).detail).toEqual({ abiertas: 3 })
    expect(toastError).not.toHaveBeenCalled()
  })

  it("si Rust falla muestra un toast de error", async () => {
    invoke.mockRejectedValue(new Error("boom"))
    await abrirEnVentanaNueva("/")
    expect(toastError).toHaveBeenCalledWith("No se pudo abrir la ventana")
  })
})

describe("tituloDeRuta", () => {
  it.each([
    ["/", "Inicio"],
    ["/clientes", "Clientes"],
    ["/clientes/5", "Cliente"],
    ["/ventas-locales?ventaId=abc", "Ventas locales"],
    ["/garantias", "Garantías"],
    ["/garantias/7", "Garantía"],
    ["/almacenes/3/inventario", "Inventario"],
    ["/inventario-camionetas", "Inventario de camionetas"],
    ["/rutas", "Rutas"],
    ["/bandeja", "Bandeja"],
  ])("%s", (ruta, esperado) => {
    expect(tituloDeRuta(ruta)).toBe(`Sistema Muebles San Pablo — ${esperado}`)
  })
})

describe("esVentanaPrincipal", () => {
  it("es true con label main", () => {
    expect(esVentanaPrincipal()).toBe(true)
  })
})

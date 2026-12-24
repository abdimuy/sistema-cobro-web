import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import axios from "axios"

const emit = vi.fn()
vi.mock("@tauri-apps/api/event", () => ({ emit: (...a: unknown[]) => emit(...a) }))
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => ({ label: "ventana-2" }) }))
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }))

import { cubrirInstancia } from "../cambiosEntreVentanas"

function instanciaCon(status: number) {
  const inst = axios.create({
    adapter: async (config) => ({ data: {}, status, statusText: "", headers: {}, config }),
    validateStatus: () => true,
  })
  cubrirInstancia(inst)
  return inst
}

describe("cubrirInstancia", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    emit.mockReset()
    emit.mockResolvedValue(undefined)
  })
  afterEach(() => vi.useRealTimers())

  it("emite datos-cambiaron tras una escritura 2xx", async () => {
    await instanciaCon(200).post("/x", {})
    await vi.advanceTimersByTimeAsync(400)
    expect(emit).toHaveBeenCalledTimes(1)
    expect(emit).toHaveBeenCalledWith("datos-cambiaron", { origen: "ventana-2" })
  })

  it("no emite en un GET", async () => {
    await instanciaCon(200).get("/x")
    await vi.advanceTimersByTimeAsync(400)
    expect(emit).not.toHaveBeenCalled()
  })

  it.each([400, 500])("no emite si la escritura sale %i", async (status) => {
    await instanciaCon(status).post("/x", {})
    await vi.advanceTimersByTimeAsync(400)
    expect(emit).not.toHaveBeenCalled()
  })

  it("junta varias escrituras seguidas en un solo aviso", async () => {
    const inst = instanciaCon(200)
    await inst.put("/a", {})
    await inst.delete("/b")
    await vi.advanceTimersByTimeAsync(400)
    expect(emit).toHaveBeenCalledTimes(1)
  })
})

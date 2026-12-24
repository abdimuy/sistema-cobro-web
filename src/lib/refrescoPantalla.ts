import { useSyncExternalStore } from "react"

// Contador que AppLayout usa de `key` del <Outlet/>: al subirlo, la pantalla
// actual se vuelve a montar y vuelve a pedir sus datos.
let version = 0
const oyentes = new Set<() => void>()

export function refrescarPantalla(): void {
  version += 1
  oyentes.forEach((o) => o())
}

export function useVersionPantalla(): number {
  return useSyncExternalStore(
    (cb) => {
      oyentes.add(cb)
      return () => oyentes.delete(cb)
    },
    () => version,
  )
}

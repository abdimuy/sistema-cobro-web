import { GarantiasContainer } from "./presentation/composition/GarantiasContainer";
import { GarantiasOficinaScreen } from "./components/GarantiasOficinaScreen";

// Entrada pública del módulo Garantías de oficina.
export function GarantiasOficina() {
  return (
    <GarantiasContainer>
      <GarantiasOficinaScreen />
    </GarantiasContainer>
  );
}

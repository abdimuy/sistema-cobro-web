# Garantías — Tarea 12 — Reporte (Parte 2: `sistema-cobro-web`)

> **PR Frontend:** `abdimuy/sistema-cobro-web#1` (`feat/garantias-oficina` → `main`)  
> **SHA verificado:** `0c1a7b7` (`HEAD` en `feat/garantias-oficina`, **MEDIDO** el 2026-12-04 / 2026-12-05)  
> **PR Backend complementario (Parte 1):** `abdimuy/msp-api#36` (`feat/garantias-t12-pendientes`, SHA de código `80d630c`, reporte Parte 1 en commit `e75e7e1`)  
> **Responsables:** Joao Pastor (`JoaoVazquez2002`) y Rubén Carrera (`RubenCH000`)
>
> **Nota de higiene:** todas las rutas absolutas del equipo local en las salidas de terminal fueron sustituidas por `<repo>/` para no incluir rutas personales, contraseñas ni tokens. En los volcados largos de errores de componente se omitió únicamente el HTML repetido del árbol JSDOM (`[... árbol DOM JSDOM omitido ...]`).

---

## 1. Alcance e historial integrado en `feat/garantias-oficina`

### Commits integrados posteriores a `33661ba`

| Commit | Autor | Descripción |
|---|---|---|
| `74b4b01` | Joao Pastor | `feat(garantias): completar tipos, dtos y mappers defensivos` |
| `d868b05` | Joao Pastor | `fix(garantias): traducir errores HTTP y blob a español` |
| `a06bbab` | Joao Pastor | `feat(garantias): agregar usecases, context, FakeGarantiasPort y uuid v4` |
| `82ea6cb` | Joao Pastor | `feat(garantias): agregar filtros desde/hasta y formato de fechas con tiempoDeNegocio` |
| `7ddcfcf` | Joao Pastor | `test(garantias): agregar handlers MSW y pruebas del brief de tarea 12` |
| `c02108c` | Joao Pastor | `fix(garantias): alinear arreglos en dtos con contrato no nulo de msp-api` |
| `c23bc20` | RubenCH000 | `feat(garantias): completar componentes de oficina` |
| `fce41bc` | Joao Pastor | `test(garantias): actualizar pruebas de UI y cubrir 422, firma y acciones contextuales` |
| `d952808` | RubenCH000 | `refactor(garantias): retirar entrega de campo E4` |
| `0c1a7b7` | Joao Pastor | `test(garantias): reforzar pruebas para F3, F5, F6, F8 y F9` |

### Checklist contra las instrucciones del PR #1 y el brief (Parte 2)

- **Joao — Miércoles 1 (tipos, `dtos.ts` y mappers defensivos):** Completo en `74b4b01` y `c02108c` (campos completos contra `msp-api` en garantía, artículo, evento e imagen).
- **Joao — Miércoles 2 (errores en español y Blob):** Completo en `d868b05` (`apperrorToDomainError`, `mensajeErrorGarantias` y `normalizarErrorBlob` en adaptador HTTP, hooks y visor de imagen).
- **Joao — Miércoles 3 (arquitectura E1/E2 y `uuid` v4):** Completo en `a06bbab` (`usecases/`, `presentation/context/`, `GarantiasContainer.tsx`, `FakeGarantiasPort`, permisos por `GarantiasPort` y `uuid` v4 en `comandos.ts`).
- **Joao — Jueves 4 (filtros `desde`/`hasta` y fecha en zona fija):** Completo en `82ea6cb` (`domain/fechas.ts` usando `src/utils/tiempoDeNegocio.ts`).
- **Joao — Jueves 5 (pruebas faltantes del brief y cobertura `mappers` >= 90%):** Completo en `7ddcfcf`, `fce41bc` y `0c1a7b7` (catálogo inventado, 409 sin reintento, cerrar/reabrir cambia clave, 422 editable conservando clave y `device_created_at`, error de imagen aislado, detalle con firma y auditoría GPS, `errorMapper` con 401/403/404/409/422, composición con `apiClient` y limpieza de Object URL). Cobertura de `infrastructure/mappers/`: **99.10%** (**MEDIDO**).
- **Joao & Rubén — Viernes 7 (retirar entrega de campo E4):** Completo en `d952808` (eliminados `EntregaGarantiaForm.tsx`, sus pruebas y `entregarGarantia` de puerto, casos de uso, adaptador y `FakeGarantiasPort`).
- **Rubén — Jueves/Viernes 1–4 (E3, detalle E6/E7, 422 editable, UI E7):** Completo en `c23bc20` (`AccionesFolioHeader.tsx`, `AccionesArticuloRow.tsx`, `etiquetasGarantias.ts`, `erroresGarantiaUi.ts`, `GarantiasOficinaScreen.tsx`, `ComandoFolioForm.tsx`, `GestionArticulosForm.tsx`, `VisorImagenGarantia.tsx`).
- **Joao & Rubén — Viernes 6 (F1–F11, reporte Parte 2 y capturas contra `msp-api #36`):**
  - Mutantes **F1–F11**: **11/11 KILLED** (**MEDIDO** sobre `0c1a7b7`, Sección 3).
  - Prueba manual contra API local con `msp-api #36` y **6 capturas operativas**: **PENDIENTE** (ver Sección 4: *No entregado / Pendiente*).
- **Archivos protegidos (`src/App.tsx`, `src/constants/modules.ts`, `src/utils/permissions.test.ts`):** Intactos, sin modificaciones (**MEDIDO** con `git log --name-only`).

---

## 2. Verificación automatizada sobre `0c1a7b7` (**MEDIDO**)

### 2.1 Módulo `garantiasOficina` + `fronterasDeModulos` con cobertura acotada al módulo

Comando exacto:

```bash
npx vitest run src/modules/garantiasOficina src/test/fronterasDeModulos.test.ts --coverage --coverage.include='src/modules/garantiasOficina/**' --no-color
```

Salida literal (**MEDIDO**):

```text
 Test Files  25 passed (25)
      Tests  163 passed (163)
   Start at  11:31:01
   Duration  22.37s (transform 3.15s, setup 34.38s, collect 12.93s, tests 11.59s, environment 118.93s, prepare 13.52s)

 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   81.69 |    83.77 |   87.11 |   81.69 |                   
 garantiasOficina  |       0 |        0 |       0 |       0 |                   
  ...asOficina.tsx |       0 |        0 |       0 |       0 | 1-11              
  index.ts         |       0 |        0 |       0 |       0 | 1                 
 ...tion/__tests__ |     100 |      100 |     100 |     100 |                   
  ...antiasPort.ts |     100 |      100 |     100 |     100 |                   
 ...lication/ports |       0 |        0 |       0 |       0 |                   
  GarantiasPort.ts |       0 |        0 |       0 |       0 | 1-66              
 ...ation/usecases |     100 |      100 |     100 |     100 |                   
  comandos.ts      |     100 |      100 |     100 |     100 |                   
  consultas.ts     |     100 |      100 |     100 |     100 |                   
 ...ina/components |   83.95 |    78.59 |    83.8 |   83.95 |                   
  ...ticuloRow.tsx |   77.77 |       60 |   76.47 |   77.77 | ...90-395,417-419 
  ...lioHeader.tsx |   65.65 |    67.08 |   61.11 |   65.65 | ...99-443,449-467 
  ...iculoForm.tsx |   84.95 |    71.73 |   81.81 |   84.95 | ...05,221,257-259 
  ...FolioForm.tsx |   95.09 |       88 |     100 |   95.09 | ...,93-95,101-103 
  ...inaScreen.tsx |   87.99 |    84.09 |    91.3 |   87.99 | ...87-896,939,942 
  ...culosForm.tsx |   95.02 |    93.33 |      90 |   95.02 | ...15-117,242-244 
  ...nGarantia.tsx |     100 |     93.1 |     100 |     100 | 45,54             
  ...GarantiaUi.ts |   52.27 |     62.5 |      50 |   52.27 | ...38,41-49,51-58 
  ...sGarantias.ts |     100 |      100 |     100 |     100 |                   
 ...Oficina/domain |   45.87 |    92.85 |   83.33 |   45.87 |                   
  catalogos.ts     |       0 |        0 |       0 |       0 | 1-13              
  comandos.ts      |     100 |      100 |     100 |     100 |                   
  errors.ts        |     100 |      100 |     100 |     100 |                   
  fechas.ts        |     100 |      100 |     100 |     100 |                   
  garantia.ts      |       0 |        0 |       0 |       0 | 1-92              
  permisos.ts      |     100 |      100 |     100 |     100 |                   
 ...structure/http |    63.1 |    78.57 |   91.66 |    63.1 |                   
  ...iasAdapter.ts |   94.79 |    80.76 |     100 |   94.79 | ...49-150,219-220 
  apiClient.ts     |     100 |      100 |     100 |     100 |                   
  dtos.ts          |       0 |        0 |       0 |       0 | 1-104             
 ...ucture/mappers |    99.1 |    96.64 |   96.15 |    99.1 |                   
  dtoADominio.ts   |     100 |      100 |     100 |     100 |                   
  errorMapper.ts   |   96.66 |    89.36 |    87.5 |   96.66 | 18,25-26          
 ...on/composition |   26.66 |       50 |      50 |   26.66 |                   
  ...Container.tsx |       0 |        0 |       0 |       0 | 1-11              
  ...antiasPort.ts |     100 |      100 |     100 |     100 |                   
 ...tation/context |     100 |      100 |     100 |     100 |                   
  ...sProvider.tsx |     100 |      100 |     100 |     100 |                   
  contextos.ts     |     100 |      100 |     100 |     100 |                   
  ...antiasPort.ts |     100 |      100 |     100 |     100 |                   
 ...entation/hooks |     100 |      100 |     100 |     100 |                   
  ...sGarantias.ts |     100 |      100 |     100 |     100 |                   
  useGarantias.ts  |     100 |      100 |     100 |     100 |                   
  ...sGarantias.ts |     100 |      100 |     100 |     100 |                   
-------------------|---------|----------|---------|---------|-------------------
```

*(También se ejecutó el comando literal del brief `npx vitest run --coverage src/modules/garantiasOficina --no-color`: **24 passed (24), 159 passed (159)** en 56.20 s; sin `--coverage.include`, `All files` marca `3.81%` porque v8 contabiliza todo el árbol del repo contra las pruebas de un solo módulo).*

### 2.2 Pisos de cobertura por capa vs tabla del brief

| Capa | Piso pedido | Medición v8 por archivo ejecutable | Nota |
|---|---|---|---|
| `domain/` | >= 90% líneas | **100%** en todos los archivos ejecutables (`comandos.ts`, `errors.ts`, `fechas.ts`, `permisos.ts`) | El agregado bruto (`45.87%`) incluye `catalogos.ts` y `garantia.ts`, que son interfaces puras sin código en tiempo de ejecución. |
| `application/` | >= 90% líneas | **100%** en `usecases/{comandos,consultas}.ts` y `__tests__/fakeGarantiasPort.ts` | `ports/GarantiasPort.ts` es interfaz pura (`0%` en v8). |
| `infrastructure/` | >= 90% líneas | `mappers/`: **99.10%** (`dtoADominio.ts` 100%, `errorMapper.ts` 96.66%); `http/apiClient.ts`: **100%**; `HttpGarantiasAdapter.ts`: **94.79%** | `http/dtos.ts` es interfaz pura (`0%` en v8, agregado `http/` bruto `63.1%`). Supera ampliamente el mínimo del 90% exigido para `mappers`. |
| `presentation/` | >= 80% líneas | `context/`: **100%**; `hooks/`: **100%**; `composition/crearGarantiasPort.ts`: **100%** | `composition/GarantiasContainer.tsx` (`0%`, wrapper JSX de 11 líneas) y entrada `GarantiasOficina.tsx` (`0%`, 11 líneas) se verifican integrados al montar la pantalla real; agregado `composition/`: `26.66%`. |
| `components/` | >= 80% líneas | **83.95%** global de la carpeta (`VisorImagenGarantia.tsx` 100%, `etiquetasGarantias.ts` 100%, `ComandoFolioForm.tsx` 95.09%, `GestionArticulosForm.tsx` 95.02%, `GarantiasOficinaScreen.tsx` 87.99%) | Cumple el piso >= 80%. |

### 2.3 Suite completa del repositorio (`npm test`)

Comando exacto:

```bash
npm test -- --no-color
```

Salida literal (**MEDIDO**):

```text
 Test Files  4 failed | 375 passed (379)
      Tests  4 failed | 2961 passed (2965)
   Start at  09:02:57
   Duration  320.21s (transform 35.67s, setup 510.12s, collect 509.54s, tests 239.09s, environment 1784.05s, prepare 184.94s)
```

- **Módulo `garantiasOficina`, `fronterasDeModulos.test.ts` y `zonaHoraria.test.ts`:** **0 fallos** (todos en verde).
- **4 fallos preexistentes / ajenos al módulo** observados en Windows:
  1. `src/constants/version.test.ts` (`Cargo.lock coincide con package.json`): la regex `\n` no coincide con saltos `\r\n` en Windows.
  2. `src/test/agGridConSusEstilos.test.ts` (`control positivo`): compara separador `modules/sales/Sales.tsx` contra `modules\sales\Sales.tsx` en Windows.
  3. `src/modules/inicio/__tests__/sinHomeViejo.test.ts`: mismo ajuste pendiente de separador Windows (`modules\sales\Sales.tsx`).
  4. `src/modules/desempeno/infrastructure/http/apiClient.test.ts`: fallo externo en `desempeno` (`expected 'network_error' to be 'timeout'`).

### 2.4 TypeScript, ESLint y Build

```bash
npx tsc --noEmit
# Salida: (sin errores, código de salida 0)

npx eslint "src/modules/garantiasOficina/**/*.ts" "src/modules/garantiasOficina/**/*.tsx" "src/test/msw/handlers/garantiasOficina.ts" --max-warnings 0
# Salida: (0 errores, 0 advertencias, código de salida 0)
```

- **`npm run lint` completo del repositorio (**MEDIDO**):** salió con código `1` por **85 problemas preexistentes (54 errores, 31 advertencias)** todos fuera del módulo; **0 problemas en `garantiasOficina` ni en `src/test/msw/handlers/garantiasOficina.ts`**.
- **`npm run build` (**MEDIDO**):**

```text
✓ 4179 modules transformed.
dist/index.html                                0.87 kB │ gzip:     0.47 kB
dist/assets/index-CKoCkJxC.css               372.62 kB │ gzip:    62.58 kB
dist/assets/MapaJornadaGoogle-TIUVsepq.js      0.96 kB │ gzip:     0.60 kB
dist/assets/FichaMapEmbed-fsGIc3vG.js          1.02 kB │ gzip:     0.52 kB
dist/assets/index-DdXPBbTq.js              5,431.96 kB │ gzip: 1,463.01 kB
✓ built in 43.93s
```

---

## 3. Ensayo de mutantes F1–F11 (**MEDIDO**)

Ejecutado secuencialmente sobre el commit integrado `0c1a7b7`. Para cada mutante se aplicó el parche, se ejecutó Vitest capturando la salida literal, se restauró el archivo original con `git checkout -- <archivo>` y se re-ejecutó Vitest hasta quedar en verde.

### Resumen F1–F11

| ID | Defecto introducido | Archivo mutado | Prueba ejecutora | Resultado | Tras restaurar |
|---|---|---|---|---|---|
| F1 | El adaptador HTTP no envía Idempotency-Key. | `src/modules/garantiasOficina/infrastructure/http/HttpGarantiasAdapter.ts` | `src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts` | **KILLED** (exit 1) | **PASS** (exit 0) |
| F2 | El reenvío de un comando genera una clave de idempotencia nueva. | `src/modules/garantiasOficina/components/AccionesFolioHeader.tsx` | `src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx` | **KILLED** (exit 1) | **PASS** (exit 0) |
| F3 | El reenvío recalcula device_created_at. | `src/modules/garantiasOficina/components/AccionesFolioHeader.tsx` | `src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx` | **KILLED** (exit 1) | **PASS** (exit 0) |
| F4 | errorMapper muestra un texto fijo en lugar del detail enviado por el servidor. | `src/modules/garantiasOficina/infrastructure/mappers/errorMapper.ts` | `src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts` | **KILLED** (exit 1) | **PASS** (exit 0) |
| F5 | Se muestra «Autorizar cambio físico» sin tener el permiso garantias:autorizar. | `src/modules/garantiasOficina/domain/permisos.ts` | `src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx` | **KILLED** (exit 1) | **PASS** (exit 0) |
| F6 | La bandeja deja de enviar etapa al servidor y filtra la lista en el cliente. | `src/modules/garantiasOficina/presentation/hooks/useGarantias.ts` | `src/modules/garantiasOficina/presentation/hooks/__tests__/useGarantias.test.tsx` | **KILLED** (exit 1) | **PASS** (exit 0) |
| F7 | «Cargar más» solicita la siguiente página sin enviar cursor. | `src/modules/garantiasOficina/components/GarantiasOficinaScreen.tsx` | `src/modules/garantiasOficina/components/__tests__/GarantiasOficinaScreen.test.tsx` | **KILLED** (exit 1) | **PASS** (exit 0) |
| F8 | La descarga de imágenes evita apiClient y no envía el token de autenticación. | `src/modules/garantiasOficina/infrastructure/http/HttpGarantiasAdapter.ts` | `src/modules/garantiasOficina/presentation/composition/__tests__/crearGarantiasPort.test.ts` | **KILLED** (exit 1) | **PASS** (exit 0) |
| F9 | El Object URL de una imagen no se libera al desmontar el componente. | `src/modules/garantiasOficina/components/VisorImagenGarantia.tsx` | `src/modules/garantiasOficina/components/__tests__/VisorImagenGarantia.test.tsx` | **KILLED** (exit 1) | **PASS** (exit 0) |
| F10 | Las etapas de destino se obtienen de una lista escrita directamente en el cliente. | `src/modules/garantiasOficina/components/AccionesArticuloRow.tsx` | `src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx` | **KILLED** (exit 1) | **PASS** (exit 0) |
| F11 | Un error HTTP 409 provoca un reintento automático. | `src/modules/garantiasOficina/components/AccionesFolioHeader.tsx` | `src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx` | **KILLED** (exit 1) | **PASS** (exit 0) |

### Mutante F1 — El adaptador HTTP no envía Idempotency-Key.

1. **Diff aplicado sobre `src/modules/garantiasOficina/infrastructure/http/HttpGarantiasAdapter.ts`:**
```diff
diff --git a/src/modules/garantiasOficina/infrastructure/http/HttpGarantiasAdapter.ts b/src/modules/garantiasOficina/infrastructure/http/HttpGarantiasAdapter.ts
index 1037428..ff30a79 100644
--- a/src/modules/garantiasOficina/infrastructure/http/HttpGarantiasAdapter.ts
+++ b/src/modules/garantiasOficina/infrastructure/http/HttpGarantiasAdapter.ts
@@ -53,12 +53,7 @@ export class HttpGarantiasAdapter implements GarantiasPort {
           ...solicitud,
           device_created_at: identidad.deviceCreatedAt,
         },
-        {
-          headers: {
-            "Idempotency-Key": identidad.claveIdempotencia,
-          },
-          signal,
-        },
+        { signal },
       );
       return data;
     } catch (e) {
@@ -80,12 +75,7 @@ export class HttpGarantiasAdapter implements GarantiasPort {
           ...solicitud,
           device_created_at: identidad.deviceCreatedAt,
         },
-        {
-          headers: {
-            "Idempotency-Key": identidad.claveIdempotencia,
-          },
-          signal,
-        },
+        { signal },
       );
       return data;
     } catch (e) {
@@ -136,12 +126,7 @@ export class HttpGarantiasAdapter implements GarantiasPort {
           ...datos,
           device_created_at: identidad.deviceCreatedAt,
         },
-        {
-          headers: {
-            "Idempotency-Key": identidad.claveIdempotencia,
-          },
-          signal,
-        },
+        { signal },
       );
 
       return data;
@@ -166,12 +151,7 @@ export class HttpGarantiasAdapter implements GarantiasPort {
           ...datos,
           device_created_at: identidad.deviceCreatedAt,
         },
-        {
-          headers: {
-            "Idempotency-Key": identidad.claveIdempotencia,
-          },
-          signal,
-        },
+        { signal },
       );
 
       return data;
```

2. **Comando exacto ejecutado:**
```bash
npx vitest run src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts --no-color
```

3. **Prueba(s) que detecta(n) el defecto:** `Comandos de garantías > conserva la clave y la fecha al reintentar`, `Comandos de garantías > envía correctamente el comando 'dictamen'`, `Comandos de garantías > envía correctamente el comando 'cambio-fisico'`, `Comandos de garantías > envía correctamente el comando 'desenlace'`, `Comandos de folio > envía correctamente 'listo-entrega'`, `Comandos de folio > envía correctamente 'cancelar'`, `Comandos de folio > envía correctamente 'cerrar'`

4. **Salida literal del fallo — Resultado: `KILLED` (exit code `1`):**
```text
RUN  v2.1.9 <repo>

 ❯ src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts (18 tests | 7 failed) 55ms
   × Comandos de garantías > conserva la clave y la fecha al reintentar 11ms
     → expected "spy" to be called with arguments: [ …(3) ]

Received: 

  1st spy call:

  Array [
    "/garantias/garantia-1/articulos/articulo-1/diagnostico",
    Object {
      "device_created_at": "2026-11-13T14:00:00.000Z",
      "rol_decisor": "tecnica",
      "ruta": "taller",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]

  2nd spy call:

  Array [
    "/garantias/garantia-1/articulos/articulo-1/diagnostico",
    Object {
      "device_created_at": "2026-11-13T14:00:00.000Z",
      "rol_decisor": "tecnica",
      "ruta": "taller",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]


Number of calls: 2

   × Comandos de garantías > envía correctamente el comando 'dictamen' 1ms
     → expected "spy" to be called with arguments: [ …(3) ]

Received: 

  1st spy call:

  Array [
    "/garantias/garantia-1/articulos/articulo-1/dictamen",
    Object {
      "device_created_at": "2026-11-13T14:00:00.000Z",
      "dictamen": "aceptada",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]


Number of calls: 1

   × Comandos de garantías > envía correctamente el comando 'cambio-fisico' 1ms
     → expected "spy" to be called with arguments: [ …(3) ]

Received: 

  1st spy call:

  Array [
    "/garantias/garantia-1/articulos/articulo-1/cambio-fisico",
    Object {
      "device_created_at": "2026-11-13T14:00:00.000Z",
      "rol_decisor": "oficina",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]


Number of calls: 1

   × Comandos de garantías > envía correctamente el comando 'desenlace' 1ms
     → expected "spy" to be called with arguments: [ …(3) ]

Received: 

  1st spy call:

  Array [
    "/garantias/garantia-1/articulos/articulo-1/desenlace",
    Object {
      "desenlace": "reparado",
      "device_created_at": "2026-11-13T14:00:00.000Z",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]


Number of calls: 1

   × Comandos de folio > envía correctamente 'listo-entrega' 1ms
     → expected "spy" to be called with arguments: [ …(3) ]

Received: 

  1st spy call:

  Array [
    "/garantias/garantia-1/listo-entrega",
    Object {
      "device_created_at": "2026-11-13T14:00:00.000Z",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]


Number of calls: 1

   × Comandos de folio > envía correctamente 'cancelar' 1ms
     → expected "spy" to be called with arguments: [ …(3) ]

Received: 

  1st spy call:

  Array [
    "/garantias/garantia-1/cancelar",
    Object {
      "device_created_at": "2026-11-13T14:00:00.000Z",
      "motivo": "Solicitud del cliente",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]


Number of calls: 1

   × Comandos de folio > envía correctamente 'cerrar' 1ms
     → expected "spy" to be called with arguments: [ Array(3) ]

Received: 

  1st spy call:

  Array [
    "/garantias/garantia-1/cerrar",
    Object {
      "device_created_at": "2026-11-13T14:00:00.000Z",
      "justificacion_desvio": "Entrega en domicilio alternativo",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]


Number of calls: 1


 Test Files  1 failed (1)
      Tests  7 failed | 11 passed (18)
   Start at  11:28:19
   Duration  4.47s (transform 163ms, setup 618ms, collect 469ms, tests 55ms, environment 1.65s, prepare 275ms)

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 7 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts > Comandos de garantías > conserva la clave y la fecha al reintentar
AssertionError: expected "spy" to be called with arguments: [ …(3) ]

Received: 

  1st spy call:

  Array [
    "/garantias/garantia-1/articulos/articulo-1/diagnostico",
    Object {
      "device_created_at": "2026-11-13T14:00:00.000Z",
      "rol_decisor": "tecnica",
      "ruta": "taller",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]

  2nd spy call:

  Array [
    "/garantias/garantia-1/articulos/articulo-1/diagnostico",
    Object {
      "device_created_at": "2026-11-13T14:00:00.000Z",
      "rol_decisor": "tecnica",
      "ruta": "taller",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]


Number of calls: 2

 ❯ src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts:385:18
    383|     expect(post.mock.calls[0]).toEqual(post.mock.calls[1]);
    384| 
    385|     expect(post).toHaveBeenCalledWith(
       |                  ^
    386|       "/garantias/garantia-1/articulos/articulo-1/diagnostico",
    387|       {

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/7]⎯

 FAIL  src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts > Comandos de garantías > envía correctamente el comando 'dictamen'
AssertionError: expected "spy" to be called with arguments: [ …(3) ]

Received: 

  1st spy call:

  Array [
    "/garantias/garantia-1/articulos/articulo-1/dictamen",
    Object {
      "device_created_at": "2026-11-13T14:00:00.000Z",
      "dictamen": "aceptada",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]


Number of calls: 1

 ❯ src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts:434:18
    432|     );
    433| 
    434|     expect(post).toHaveBeenCalledWith(
       |                  ^
    435|       `/garantias/garantia-1/articulos/articulo-1/${ruta}`,
    436|       { ...datos, device_created_at: identidad.deviceCreatedAt },

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/7]⎯

 FAIL  src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts > Comandos de garantías > envía correctamente el comando 'cambio-fisico'
AssertionError: expected "spy" to be called with arguments: [ …(3) ]

Received: 

  1st spy call:

  Array [
    "/garantias/garantia-1/articulos/articulo-1/cambio-fisico",
    Object {
      "device_created_at": "2026-11-13T14:00:00.000Z",
      "rol_decisor": "oficina",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]


Number of calls: 1

 ❯ src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts:434:18
    432|     );
    433| 
    434|     expect(post).toHaveBeenCalledWith(
       |                  ^
    435|       `/garantias/garantia-1/articulos/articulo-1/${ruta}`,
    436|       { ...datos, device_created_at: identidad.deviceCreatedAt },

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/7]⎯

 FAIL  src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts > Comandos de garantías > envía correctamente el comando 'desenlace'
AssertionError: expected "spy" to be called with arguments: [ …(3) ]

Received: 

  1st spy call:

  Array [
    "/garantias/garantia-1/articulos/articulo-1/desenlace",
    Object {
      "desenlace": "reparado",
      "device_created_at": "2026-11-13T14:00:00.000Z",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]


Number of calls: 1

 ❯ src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts:434:18
    432|     );
    433| 
    434|     expect(post).toHaveBeenCalledWith(
       |                  ^
    435|       `/garantias/garantia-1/articulos/articulo-1/${ruta}`,
    436|       { ...datos, device_created_at: identidad.deviceCreatedAt },

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/7]⎯

 FAIL  src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts > Comandos de folio > envía correctamente 'listo-entrega'
AssertionError: expected "spy" to be called with arguments: [ …(3) ]

Received: 

  1st spy call:

  Array [
    "/garantias/garantia-1/listo-entrega",
    Object {
      "device_created_at": "2026-11-13T14:00:00.000Z",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]


Number of calls: 1

 ❯ src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts:483:18
    481|     );
    482| 
    483|     expect(post).toHaveBeenCalledWith(
       |                  ^
    484|       `/garantias/garantia-1/${ruta}`,
    485|       {

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/7]⎯

 FAIL  src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts > Comandos de folio > envía correctamente 'cancelar'
AssertionError: expected "spy" to be called with arguments: [ …(3) ]

Received: 

  1st spy call:

  Array [
    "/garantias/garantia-1/cancelar",
    Object {
      "device_created_at": "2026-11-13T14:00:00.000Z",
      "motivo": "Solicitud del cliente",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]


Number of calls: 1

 ❯ src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts:483:18
    481|     );
    482| 
    483|     expect(post).toHaveBeenCalledWith(
       |                  ^
    484|       `/garantias/garantia-1/${ruta}`,
    485|       {

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/7]⎯

 FAIL  src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts > Comandos de folio > envía correctamente 'cerrar'
AssertionError: expected "spy" to be called with arguments: [ Array(3) ]

Received: 

  1st spy call:

  Array [
    "/garantias/garantia-1/cerrar",
    Object {
      "device_created_at": "2026-11-13T14:00:00.000Z",
      "justificacion_desvio": "Entrega en domicilio alternativo",
    },
-   ObjectContaining {
-     "headers": Object {
-       "Idempotency-Key": "50f89b87-68f3-460c-a117-dfd313ddf281",
-     },
+   Object {
+     "signal": undefined,
    },
  ]


Number of calls: 1

 ❯ src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts:483:18
    481|     );
    482| 
    483|     expect(post).toHaveBeenCalledWith(
       |                  ^
    484|       `/garantias/garantia-1/${ruta}`,
    485|       {

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[7/7]⎯
```

5. **Restauración del código original:**
```bash
git checkout -- src/modules/garantiasOficina/infrastructure/http/HttpGarantiasAdapter.ts
```

6. **Ejecución nuevamente en verde tras restaurar (exit code `0`):**
```text
RUN  v2.1.9 <repo>

 ✓ src/modules/garantiasOficina/infrastructure/http/__tests__/HttpGarantiasAdapter.test.ts (18 tests) 39ms

 Test Files  1 passed (1)
      Tests  18 passed (18)
   Start at  11:28:26
   Duration  4.29s (transform 159ms, setup 558ms, collect 500ms, tests 39ms, environment 1.51s, prepare 228ms)
```

---

### Mutante F2 — El reenvío de un comando genera una clave de idempotencia nueva.

1. **Diff aplicado sobre `src/modules/garantiasOficina/components/AccionesFolioHeader.tsx`:**
```diff
diff --git a/src/modules/garantiasOficina/components/AccionesFolioHeader.tsx b/src/modules/garantiasOficina/components/AccionesFolioHeader.tsx
index c1001de..224b3ea 100644
--- a/src/modules/garantiasOficina/components/AccionesFolioHeader.tsx
+++ b/src/modules/garantiasOficina/components/AccionesFolioHeader.tsx
@@ -199,9 +199,7 @@ export function AccionesFolioHeader({
       (requiereJustificacion ||
         (pendiente.comando.justificacion_desvio ?? "") === texto);
 
-    const identidad = mismoCerrar
-      ? pendiente.identidad
-      : nuevaIdentidadComando();
+    const identidad = nuevaIdentidadComando();
 
     void ejecutar({
       tipo: "comando",
```

2. **Comando exacto ejecutado:**
```bash
npx vitest run src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx --no-color
```

3. **Prueba(s) que detecta(n) el defecto:** `AccionesFolioHeader > permite editar justificación y reintentar con la misma clave tras 422 de desvío`, `AccionesFolioHeader > conserva deviceCreatedAt al reintentar aunque avance el reloj (F3)`

4. **Salida literal del fallo — Resultado: `KILLED` (exit code `1`):**
```text
RUN  v2.1.9 <repo>

 ❯ src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx (6 tests | 2 failed) 278ms
   × AccionesFolioHeader > permite editar justificación y reintentar con la misma clave tras 422 de desvío 55ms
     → expected '30656bab-4115-40d0-947f-50581c454026' to be 'bf6da378-9876-48e7-9185-d00f69498634' // Object.is equality
   × AccionesFolioHeader > conserva deviceCreatedAt al reintentar aunque avance el reloj (F3) 36ms
     → expected '2026-11-15T10:05:00.000Z' to be '2026-11-15T10:00:00.000Z' // Object.is equality

 Test Files  1 failed (1)
      Tests  2 failed | 4 passed (6)
   Start at  11:28:32
   Duration  4.50s (transform 178ms, setup 564ms, collect 502ms, tests 278ms, environment 1.57s, prepare 310ms)

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx > AccionesFolioHeader > permite editar justificación y reintentar con la misma clave tras 422 de desvío
AssertionError: expected '30656bab-4115-40d0-947f-50581c454026' to be 'bf6da378-9876-48e7-9185-d00f69498634' // Object.is equality

Expected: "bf6da378-9876-48e7-9185-d00f69498634"
Received: "30656bab-4115-40d0-947f-50581c454026"

 ❯ src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx:110:75
    108|       justificacion_desvio: "Desvío aprobado por gerencia",
    109|     });
    110|     expect(mocks.ejecutarComandoFolio.mock.calls[0][2].claveIdempotenc…
       |                                                                           ^
    111|       mocks.ejecutarComandoFolio.mock.calls[1][2].claveIdempotencia,
    112|     );

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯

 FAIL  src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx > AccionesFolioHeader > conserva deviceCreatedAt al reintentar aunque avance el reloj (F3)
AssertionError: expected '2026-11-15T10:05:00.000Z' to be '2026-11-15T10:00:00.000Z' // Object.is equality

Expected: "2026-11-15T10:00:00.000Z"
Received: "2026-11-15T10:05:00.000Z"

 ❯ src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx:194:75
    192|         "2026-11-15T10:00:00.000Z",
    193|       );
    194|       expect(mocks.ejecutarComandoFolio.mock.calls[1][2].deviceCreated…
       |                                                                           ^
    195|         "2026-11-15T10:00:00.000Z",
    196|       );

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯
```

5. **Restauración del código original:**
```bash
git checkout -- src/modules/garantiasOficina/components/AccionesFolioHeader.tsx
```

6. **Ejecución nuevamente en verde tras restaurar (exit code `0`):**
```text
RUN  v2.1.9 <repo>

 ✓ src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx (6 tests) 294ms

 Test Files  1 passed (1)
      Tests  6 passed (6)
   Start at  11:28:39
   Duration  4.47s (transform 172ms, setup 555ms, collect 401ms, tests 294ms, environment 1.55s, prepare 273ms)
```

---

### Mutante F3 — El reenvío recalcula device_created_at.

1. **Diff aplicado sobre `src/modules/garantiasOficina/components/AccionesFolioHeader.tsx`:**
```diff
diff --git a/src/modules/garantiasOficina/components/AccionesFolioHeader.tsx b/src/modules/garantiasOficina/components/AccionesFolioHeader.tsx
index c1001de..35c62cf 100644
--- a/src/modules/garantiasOficina/components/AccionesFolioHeader.tsx
+++ b/src/modules/garantiasOficina/components/AccionesFolioHeader.tsx
@@ -200,7 +200,7 @@ export function AccionesFolioHeader({
         (pendiente.comando.justificacion_desvio ?? "") === texto);
 
     const identidad = mismoCerrar
-      ? pendiente.identidad
+      ? { ...pendiente.identidad, deviceCreatedAt: new Date().toISOString() }
       : nuevaIdentidadComando();
 
     void ejecutar({
```

2. **Comando exacto ejecutado:**
```bash
npx vitest run src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx --no-color
```

3. **Prueba(s) que detecta(n) el defecto:** `AccionesFolioHeader > conserva deviceCreatedAt al reintentar aunque avance el reloj (F3)`

4. **Salida literal del fallo — Resultado: `KILLED` (exit code `1`):**
```text
RUN  v2.1.9 <repo>

 ❯ src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx (6 tests | 1 failed) 270ms
   × AccionesFolioHeader > conserva deviceCreatedAt al reintentar aunque avance el reloj (F3) 37ms
     → expected '2026-11-15T10:05:00.000Z' to be '2026-11-15T10:00:00.000Z' // Object.is equality

 Test Files  1 failed (1)
      Tests  1 failed | 5 passed (6)
   Start at  11:28:46
   Duration  4.45s (transform 202ms, setup 647ms, collect 440ms, tests 270ms, environment 1.53s, prepare 253ms)

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx > AccionesFolioHeader > conserva deviceCreatedAt al reintentar aunque avance el reloj (F3)
AssertionError: expected '2026-11-15T10:05:00.000Z' to be '2026-11-15T10:00:00.000Z' // Object.is equality

Expected: "2026-11-15T10:00:00.000Z"
Received: "2026-11-15T10:05:00.000Z"

 ❯ src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx:194:75
    192|         "2026-11-15T10:00:00.000Z",
    193|       );
    194|       expect(mocks.ejecutarComandoFolio.mock.calls[1][2].deviceCreated…
       |                                                                           ^
    195|         "2026-11-15T10:00:00.000Z",
    196|       );

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
```

5. **Restauración del código original:**
```bash
git checkout -- src/modules/garantiasOficina/components/AccionesFolioHeader.tsx
```

6. **Ejecución nuevamente en verde tras restaurar (exit code `0`):**
```text
RUN  v2.1.9 <repo>

 ✓ src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx (6 tests) 264ms

 Test Files  1 passed (1)
      Tests  6 passed (6)
   Start at  11:28:53
   Duration  4.34s (transform 164ms, setup 534ms, collect 381ms, tests 264ms, environment 1.57s, prepare 295ms)
```

---

### Mutante F4 — errorMapper muestra un texto fijo en lugar del detail enviado por el servidor.

1. **Diff aplicado sobre `src/modules/garantiasOficina/infrastructure/mappers/errorMapper.ts`:**
```diff
diff --git a/src/modules/garantiasOficina/infrastructure/mappers/errorMapper.ts b/src/modules/garantiasOficina/infrastructure/mappers/errorMapper.ts
index b47c308..35c8b69 100644
--- a/src/modules/garantiasOficina/infrastructure/mappers/errorMapper.ts
+++ b/src/modules/garantiasOficina/infrastructure/mappers/errorMapper.ts
@@ -66,11 +66,7 @@ export function apperrorToDomainError(error: unknown): DomainError {
       codigoHuma(data) ||
       `http_${status}`;
 
-    const message =
-      primerTexto(data, ["detail", "message"]) ??
-      MENSAJES_HTTP[status] ??
-      primerTexto(data, ["title"]) ??
-      `No se pudo completar la operación (HTTP ${status}).`;
+    const message = "Error genérico del servidor.";
 
     return new DomainError(code, message);
   }
```

2. **Comando exacto ejecutado:**
```bash
npx vitest run src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts --no-color
```

3. **Prueba(s) que detecta(n) el defecto:** `mensajeErrorGarantias y apperrorToDomainError > muestra el detalle del backend ante un 422`, `mensajeErrorGarantias y apperrorToDomainError > muestra un mensaje de permisos ante un 403 sin detalle`, `mensajeErrorGarantias y apperrorToDomainError > traduce a español los códigos HTTP 401, 404, 409, 422 sin detalle y 500`, `mensajeErrorGarantias y apperrorToDomainError > extrae código de error plano y formato Huma`, `mensajeErrorGarantias y apperrorToDomainError > normalizarErrorBlob convierte un Blob JSON en objeto para leer detail y code`, `mensajeErrorGarantias y apperrorToDomainError > normalizarErrorBlob conserva el fallback HTTP en español si el Blob no es JSON`

4. **Salida literal del fallo — Resultado: `KILLED` (exit code `1`):**
```text
RUN  v2.1.9 <repo>

 ❯ src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts (9 tests | 6 failed) 44ms
   × mensajeErrorGarantias y apperrorToDomainError > muestra el detalle del backend ante un 422 9ms
     → expected 'Error genérico del servidor.' to be 'Los artículos deben estar reingresado…' // Object.is equality
   × mensajeErrorGarantias y apperrorToDomainError > muestra un mensaje de permisos ante un 403 sin detalle 1ms
     → expected 'Error genérico del servidor.' to be 'No tienes permiso para realizar esta …' // Object.is equality
   × mensajeErrorGarantias y apperrorToDomainError > traduce a español los códigos HTTP 401, 404, 409, 422 sin detalle y 500 1ms
     → expected 'Error genérico del servidor.' to be 'Tu sesión expiró o no tienes autoriza…' // Object.is equality
   × mensajeErrorGarantias y apperrorToDomainError > extrae código de error plano y formato Huma 5ms
     → expected DomainError: Error genérico del servidor. { code: '…' } to match object { …(2) }
(1 matching property omitted from actual)
   × mensajeErrorGarantias y apperrorToDomainError > normalizarErrorBlob convierte un Blob JSON en objeto para leer detail y code 21ms
     → expected DomainError: Error genérico del servidor. { code: '…' } to match object { code: 'imagen_no_encontrada', …(1) }
(1 matching property omitted from actual)
   × mensajeErrorGarantias y apperrorToDomainError > normalizarErrorBlob conserva el fallback HTTP en español si el Blob no es JSON 2ms
     → expected 'Error genérico del servidor.' to be 'No tienes permiso para realizar esta …' // Object.is equality

 Test Files  1 failed (1)
      Tests  6 failed | 3 passed (9)
   Start at  11:28:59
   Duration  3.89s (transform 94ms, setup 537ms, collect 198ms, tests 44ms, environment 1.51s, prepare 260ms)

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 6 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts > mensajeErrorGarantias y apperrorToDomainError > muestra el detalle del backend ante un 422
AssertionError: expected 'Error genérico del servidor.' to be 'Los artículos deben estar reingresado…' // Object.is equality

Expected: "Los artículos deben estar reingresados al inventario."
Received: "Error genérico del servidor."

 ❯ src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts:26:42
     24|     });
     25| 
     26|     expect(mensajeErrorGarantias(error)).toBe(
       |                                          ^
     27|       "Los artículos deben estar reingresados al inventario.",
     28|     );

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/6]⎯

 FAIL  src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts > mensajeErrorGarantias y apperrorToDomainError > muestra un mensaje de permisos ante un 403 sin detalle
AssertionError: expected 'Error genérico del servidor.' to be 'No tienes permiso para realizar esta …' // Object.is equality

Expected: "No tienes permiso para realizar esta operación."
Received: "Error genérico del servidor."

 ❯ src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts:34:42
     32|     const error = axiosConStatus(403, {}, "Request failed with status …
     33| 
     34|     expect(mensajeErrorGarantias(error)).toBe(
       |                                          ^
     35|       "No tienes permiso para realizar esta operación.",
     36|     );

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/6]⎯

 FAIL  src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts > mensajeErrorGarantias y apperrorToDomainError > traduce a español los códigos HTTP 401, 404, 409, 422 sin detalle y 500
AssertionError: expected 'Error genérico del servidor.' to be 'Tu sesión expiró o no tienes autoriza…' // Object.is equality

Expected: "Tu sesión expiró o no tienes autorización. Inicia sesión nuevamente."
Received: "Error genérico del servidor."

 ❯ src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts:40:56
     38| 
     39|   it("traduce a español los códigos HTTP 401, 404, 409, 422 sin detall…
     40|     expect(mensajeErrorGarantias(axiosConStatus(401))).toBe(
       |                                                        ^
     41|       "Tu sesión expiró o no tienes autorización. Inicia sesión nuevam…
     42|     );

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/6]⎯

 FAIL  src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts > mensajeErrorGarantias y apperrorToDomainError > extrae código de error plano y formato Huma
AssertionError: expected DomainError: Error genérico del servidor. { code: '…' } to match object { …(2) }
(1 matching property omitted from actual)

- Expected
+ Received

- Object {
+ DomainError {
    "code": "warranty_deviation_justification_required",
-   "message": "Se requiere justificación.",
  }

 ❯ src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts:65:46
     63|       errors: [{ message: "code=warranty_deviation_justification_requi…
     64|     });
     65|     expect(apperrorToDomainError(humaIgual)).toMatchObject({
       |                                              ^
     66|       code: "warranty_deviation_justification_required",
     67|       message: "Se requiere justificación.",

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/6]⎯

 FAIL  src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts > mensajeErrorGarantias y apperrorToDomainError > normalizarErrorBlob convierte un Blob JSON en objeto para leer detail y code
AssertionError: expected DomainError: Error genérico del servidor. { code: '…' } to match object { code: 'imagen_no_encontrada', …(1) }
(1 matching property omitted from actual)

- Expected
+ Received

- Object {
+ DomainError {
    "code": "imagen_no_encontrada",
-   "message": "La evidencia ya no existe.",
  }

 ❯ src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts:122:48
    120| 
    121|     const normalizado = await normalizarErrorBlob(error);
    122|     expect(apperrorToDomainError(normalizado)).toMatchObject({
       |                                                ^
    123|       code: "imagen_no_encontrada",
    124|       message: "La evidencia ya no existe.",

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/6]⎯

 FAIL  src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts > mensajeErrorGarantias y apperrorToDomainError > normalizarErrorBlob conserva el fallback HTTP en español si el Blob no es JSON
AssertionError: expected 'Error genérico del servidor.' to be 'No tienes permiso para realizar esta …' // Object.is equality

Expected: "No tienes permiso para realizar esta operación."
Received: "Error genérico del servidor."

 ❯ src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts:133:48
    131| 
    132|     const normalizado = await normalizarErrorBlob(error);
    133|     expect(mensajeErrorGarantias(normalizado)).toBe(
       |                                                ^
    134|       "No tienes permiso para realizar esta operación.",
    135|     );

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/6]⎯
```

5. **Restauración del código original:**
```bash
git checkout -- src/modules/garantiasOficina/infrastructure/mappers/errorMapper.ts
```

6. **Ejecución nuevamente en verde tras restaurar (exit code `0`):**
```text
RUN  v2.1.9 <repo>

 ✓ src/modules/garantiasOficina/infrastructure/mappers/errorMapper.test.ts (9 tests) 30ms

 Test Files  1 passed (1)
      Tests  9 passed (9)
   Start at  11:29:06
   Duration  3.77s (transform 91ms, setup 546ms, collect 225ms, tests 30ms, environment 1.49s, prepare 245ms)
```

---

### Mutante F5 — Se muestra «Autorizar cambio físico» sin tener el permiso garantias:autorizar.

1. **Diff aplicado sobre `src/modules/garantiasOficina/domain/permisos.ts`:**
```diff
diff --git a/src/modules/garantiasOficina/domain/permisos.ts b/src/modules/garantiasOficina/domain/permisos.ts
index 9e9aa6b..1fa84c4 100644
--- a/src/modules/garantiasOficina/domain/permisos.ts
+++ b/src/modules/garantiasOficina/domain/permisos.ts
@@ -18,6 +18,7 @@ export function puedeEjecutarComando(
   permisos: readonly string[],
   comando: TipoComandoArticulo,
 ): boolean {
+  if (comando === "cambio-fisico") return true;
   return permisos.includes(PERMISOS_COMANDO[comando]);
 }
```

2. **Comando exacto ejecutado:**
```bash
npx vitest run src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx --no-color
```

3. **Prueba(s) que detecta(n) el defecto:** `AccionesArticuloRow > muestra Cambio físico y Desenlace con permiso garantias:autorizar y los oculta sin él (F5)`

4. **Salida literal del fallo — Resultado: `KILLED` (exit code `1`):**
```text
RUN  v2.1.9 <repo>

 ❯ src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx (5 tests | 1 failed) 282ms
   × AccionesArticuloRow > muestra Cambio físico y Desenlace con permiso garantias:autorizar y los oculta sin él (F5) 23ms
     → expected <button type="button" …(1)></button> to be null

 Test Files  1 failed (1)
      Tests  1 failed | 4 passed (5)
   Start at  11:29:12
   Duration  4.46s (transform 172ms, setup 577ms, collect 434ms, tests 282ms, environment 1.54s, prepare 260ms)

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx > AccionesArticuloRow > muestra Cambio físico y Desenlace con permiso garantias:autorizar y los oculta sin él (F5)
AssertionError: expected <button type="button" …(1)></button> to be null

- Expected: 
null

+ Received: 
<button
  class="rounded border px-2 py-1 text-xs font-medium hover:bg-accent disabled:opacity-50"
  type="button"
>
  Cambio físico
</button>

 ❯ src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx:232:7
    230|     expect(
    231|       screen.queryByRole("button", { name: "Cambio físico" }),
    232|     ).toBeNull();
       |       ^
    233|     expect(screen.queryByRole("button", { name: "Desenlace" })).toBeNu…
    234|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
```

5. **Restauración del código original:**
```bash
git checkout -- src/modules/garantiasOficina/domain/permisos.ts
```

6. **Ejecución nuevamente en verde tras restaurar (exit code `0`):**
```text
RUN  v2.1.9 <repo>

 ✓ src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx (5 tests) 222ms

 Test Files  1 passed (1)
      Tests  5 passed (5)
   Start at  11:29:18
   Duration  4.38s (transform 169ms, setup 562ms, collect 407ms, tests 222ms, environment 1.57s, prepare 350ms)
```

---

### Mutante F6 — La bandeja deja de enviar etapa al servidor y filtra la lista en el cliente.

1. **Diff aplicado sobre `src/modules/garantiasOficina/presentation/hooks/useGarantias.ts`:**
```diff
diff --git a/src/modules/garantiasOficina/presentation/hooks/useGarantias.ts b/src/modules/garantiasOficina/presentation/hooks/useGarantias.ts
index 41c7178..58badb5 100644
--- a/src/modules/garantiasOficina/presentation/hooks/useGarantias.ts
+++ b/src/modules/garantiasOficina/presentation/hooks/useGarantias.ts
@@ -33,11 +33,21 @@ export function useBandejaGarantias(
 
     void listarGarantias(
       port,
-      { estado, origen, cliente_id, etapa, ubicacion, desde, hasta },
+      { estado, origen, cliente_id, ubicacion, desde, hasta },
       { limit: 20, cursor },
       controller.signal,
     ).then((resultado) => {
-      if (!controller.signal.aborted) setPagina(resultado);
+      if (!controller.signal.aborted) {
+        const filtrados = etapa
+          ? {
+              ...resultado,
+              items: resultado.items.filter((g) =>
+                g.articulos.some((a) => a.etapa === etapa),
+              ),
+            }
+          : resultado;
+        setPagina(filtrados);
+      }
     }).catch((e: unknown) => {
       if (!controller.signal.aborted) setError(mensajeErrorGarantias(e));
     }).finally(() => {
```

2. **Comando exacto ejecutado:**
```bash
npx vitest run src/modules/garantiasOficina/presentation/hooks/__tests__/useGarantias.test.tsx --no-color
```

3. **Prueba(s) que detecta(n) el defecto:** `useBandejaGarantias > envía el filtro etapa al puerto al listar garantías (F6)`

4. **Salida literal del fallo — Resultado: `KILLED` (exit code `1`):**
```text
RUN  v2.1.9 <repo>

 ❯ src/modules/garantiasOficina/presentation/hooks/__tests__/useGarantias.test.tsx (12 tests | 1 failed) 553ms
   × useBandejaGarantias > envía el filtro etapa al puerto al listar garantías (F6) 29ms
     → expected { estado: undefined, …(5) } to deeply equal { etapa: 'en_taller' }

 Test Files  1 failed (1)
      Tests  1 failed | 11 passed (12)
   Start at  11:29:25
   Duration  4.74s (transform 156ms, setup 581ms, collect 444ms, tests 553ms, environment 1.51s, prepare 301ms)

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/modules/garantiasOficina/presentation/hooks/__tests__/useGarantias.test.tsx > useBandejaGarantias > envía el filtro etapa al puerto al listar garantías (F6)
AssertionError: expected { estado: undefined, …(5) } to deeply equal { etapa: 'en_taller' }

- Expected
+ Received

  Object {
-   "etapa": "en_taller",
+   "cliente_id": undefined,
+   "desde": undefined,
+   "estado": undefined,
+   "hasta": undefined,
+   "origen": undefined,
+   "ubicacion": undefined,
  }

 ❯ src/modules/garantiasOficina/presentation/hooks/__tests__/useGarantias.test.tsx:158:41
    156|       expect(port.listarCalls).toHaveLength(1);
    157|     });
    158|     expect(port.listarCalls[0].filtros).toEqual({ etapa: "en_taller" }…
       |                                         ^
    159| 
    160|     rerender({ etapa: "reparado_taller" });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
```

5. **Restauración del código original:**
```bash
git checkout -- src/modules/garantiasOficina/presentation/hooks/useGarantias.ts
```

6. **Ejecución nuevamente en verde tras restaurar (exit code `0`):**
```text
RUN  v2.1.9 <repo>

 ✓ src/modules/garantiasOficina/presentation/hooks/__tests__/useGarantias.test.tsx (12 tests) 552ms

 Test Files  1 passed (1)
      Tests  12 passed (12)
   Start at  11:29:32
   Duration  4.54s (transform 157ms, setup 555ms, collect 354ms, tests 552ms, environment 1.56s, prepare 273ms)
```

---

### Mutante F7 — «Cargar más» solicita la siguiente página sin enviar cursor.

1. **Diff aplicado sobre `src/modules/garantiasOficina/components/GarantiasOficinaScreen.tsx`:**
```diff
diff --git a/src/modules/garantiasOficina/components/GarantiasOficinaScreen.tsx b/src/modules/garantiasOficina/components/GarantiasOficinaScreen.tsx
index f93e0ac..909bdf7 100644
--- a/src/modules/garantiasOficina/components/GarantiasOficinaScreen.tsx
+++ b/src/modules/garantiasOficina/components/GarantiasOficinaScreen.tsx
@@ -202,7 +202,7 @@ function BandejaGarantiasAutorizada({
 
   const { pagina, cargando, error } = useBandejaGarantias(
     filtros,
-    cursorActual,
+    undefined,
     revision + reintentoBandeja,
   );
```

2. **Comando exacto ejecutado:**
```bash
npx vitest run src/modules/garantiasOficina/components/__tests__/GarantiasOficinaScreen.test.tsx --no-color
```

3. **Prueba(s) que detecta(n) el defecto:** `GarantiasOficinaScreen > envía el cursor al presionar Cargar más`, `GarantiasOficinaScreen > acumula folios sin duplicar al presionar Cargar más`, `GarantiasOficinaScreen > reinicia la paginación al cambiar el origen`

4. **Salida literal del fallo — Resultado: `KILLED` (exit code `1`):**
```text
RUN  v2.1.9 <repo>

 ❯ src/modules/garantiasOficina/components/__tests__/GarantiasOficinaScreen.test.tsx (16 tests | 3 failed) 477ms
   × GarantiasOficinaScreen > envía el cursor al presionar Cargar más 32ms
     → expected last "spy" call to have been called with [ Any<Object>, 'cursor-2', +0 ]
   × GarantiasOficinaScreen > acumula folios sin duplicar al presionar Cargar más 131ms
     → Unable to find an accessible element with the role "button" and name `/G-002/`

     [... árbol DOM JSDOM omitido ...]
     [... árbol DOM JSDOM omitido ...]
   × GarantiasOficinaScreen > reinicia la paginación al cambiar el origen 17ms
     → expected last "spy" call to have been called with [ Any<Object>, 'cursor-2', +0 ]

 Test Files  1 failed (1)
      Tests  3 failed | 13 passed (16)
   Start at  11:29:39
   Duration  4.56s (transform 202ms, setup 545ms, collect 341ms, tests 477ms, environment 1.52s, prepare 268ms)

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/modules/garantiasOficina/components/__tests__/GarantiasOficinaScreen.test.tsx > GarantiasOficinaScreen > envía el cursor al presionar Cargar más
AssertionError: expected last "spy" call to have been called with [ Any<Object>, 'cursor-2', +0 ]

- Expected
+ Received

  Array [
    Any<Object>,
-   "cursor-2",
+   undefined,
    0,
  ]

 ❯ src/modules/garantiasOficina/components/__tests__/GarantiasOficinaScreen.test.tsx:197:27
    195|     fireEvent.click(screen.getByRole("button", { name: "Cargar más" })…
    196| 
    197|     expect(mocks.bandeja).toHaveBeenLastCalledWith(
       |                           ^
    198|       expect.any(Object),
    199|       "cursor-2",

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/3]⎯

 FAIL  src/modules/garantiasOficina/components/__tests__/GarantiasOficinaScreen.test.tsx > GarantiasOficinaScreen > acumula folios sin duplicar al presionar Cargar más
TestingLibraryElementError: Unable to find an accessible element with the role "button" and name `/G-002/`

[... árbol DOM JSDOM omitido ...]
[... árbol DOM JSDOM omitido ...]
 ❯ Object.getElementError node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ node_modules/@testing-library/dom/dist/query-helpers.js:76:38
 ❯ node_modules/@testing-library/dom/dist/query-helpers.js:52:17
 ❯ node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ src/modules/garantiasOficina/components/__tests__/GarantiasOficinaScreen.test.tsx:258:19
    256| 
    257|     expect(screen.getByRole("button", { name: /G-001/ })).toBeTruthy();
    258|     expect(screen.getByRole("button", { name: /G-002/ })).toBeTruthy();
       |                   ^
    259|     expect(screen.getByText("Mostrando 2 folios")).toBeTruthy();
    260|     expect(

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/3]⎯

 FAIL  src/modules/garantiasOficina/components/__tests__/GarantiasOficinaScreen.test.tsx > GarantiasOficinaScreen > reinicia la paginación al cambiar el origen
AssertionError: expected last "spy" call to have been called with [ Any<Object>, 'cursor-2', +0 ]

- Expected
+ Received

  Array [
    Any<Object>,
-   "cursor-2",
+   undefined,
    0,
  ]

 ❯ src/modules/garantiasOficina/components/__tests__/GarantiasOficinaScreen.test.tsx:271:27
    269|     fireEvent.click(screen.getByRole("button", { name: "Cargar más" })…
    270| 
    271|     expect(mocks.bandeja).toHaveBeenLastCalledWith(
       |                           ^
    272|       expect.any(Object),
    273|       "cursor-2",

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/3]⎯
```

5. **Restauración del código original:**
```bash
git checkout -- src/modules/garantiasOficina/components/GarantiasOficinaScreen.tsx
```

6. **Ejecución nuevamente en verde tras restaurar (exit code `0`):**
```text
RUN  v2.1.9 <repo>

 ✓ src/modules/garantiasOficina/components/__tests__/GarantiasOficinaScreen.test.tsx (16 tests) 373ms

 Test Files  1 passed (1)
      Tests  16 passed (16)
   Start at  11:29:46
   Duration  4.39s (transform 198ms, setup 534ms, collect 344ms, tests 373ms, environment 1.55s, prepare 300ms)
```

---

### Mutante F8 — La descarga de imágenes evita apiClient y no envía el token de autenticación.

1. **Diff aplicado sobre `src/modules/garantiasOficina/infrastructure/http/HttpGarantiasAdapter.ts`:**
```diff
diff --git a/src/modules/garantiasOficina/infrastructure/http/HttpGarantiasAdapter.ts b/src/modules/garantiasOficina/infrastructure/http/HttpGarantiasAdapter.ts
index 1037428..bcb7d7a 100644
--- a/src/modules/garantiasOficina/infrastructure/http/HttpGarantiasAdapter.ts
+++ b/src/modules/garantiasOficina/infrastructure/http/HttpGarantiasAdapter.ts
@@ -6,7 +6,7 @@ import type {
   SolicitudComandoFolio,
 } from "../../domain/comandos";
 import type { CatalogosGarantias } from "../../domain/catalogos";
-import type { AxiosInstance } from "axios";
+import axios, { type AxiosInstance } from "axios";
 import type {
   GarantiasPort,
   PaginaSolicitada,
@@ -232,7 +232,7 @@ export class HttpGarantiasAdapter implements GarantiasPort {
       `/imagenes/${segmento(imagenId)}`;
 
     try {
-      const { data } = await this.client.get<Blob>(ruta, {
+      const { data } = await axios.get<Blob>(`${this.client.defaults.baseURL ?? ""}${ruta}`, {
         responseType: "blob",
         signal,
       });
```

2. **Comando exacto ejecutado:**
```bash
npx vitest run src/modules/garantiasOficina/presentation/composition/__tests__/crearGarantiasPort.test.ts --no-color
```

3. **Prueba(s) que detecta(n) el defecto:** `crearGarantiasPort — composición real con apiClient (F8) > descarga imágenes usando apiClient y envía el token Authorization Bearer`

4. **Salida literal del fallo — Resultado: `KILLED` (exit code `1`):**
```text
RUN  v2.1.9 <repo>

 ❯ src/modules/garantiasOficina/presentation/composition/__tests__/crearGarantiasPort.test.ts (1 test | 1 failed) 42ms
   × crearGarantiasPort — composición real con apiClient (F8) > descarga imágenes usando apiClient y envía el token Authorization Bearer 39ms
     → expected null to be 'Bearer token-del-admin' // Object.is equality

 Test Files  1 failed (1)
      Tests  1 failed (1)
   Start at  11:29:52
   Duration  4.83s (transform 178ms, setup 551ms, collect 1.17s, tests 42ms, environment 1.53s, prepare 295ms)

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/modules/garantiasOficina/presentation/composition/__tests__/crearGarantiasPort.test.ts > crearGarantiasPort — composición real con apiClient (F8) > descarga imágenes usando apiClient y envía el token Authorization Bearer
AssertionError: expected null to be 'Bearer token-del-admin' // Object.is equality

- Expected: 
"Bearer token-del-admin"

+ Received: 
null

 ❯ src/modules/garantiasOficina/presentation/composition/__tests__/crearGarantiasPort.test.ts:48:26
     46|     );
     47| 
     48|     expect(authRecibido).toBe("Bearer token-del-admin");
       |                          ^
     49|     expect(blob).toBeInstanceOf(Blob);
     50|     expect(blob.size).toBeGreaterThan(0);

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
```

5. **Restauración del código original:**
```bash
git checkout -- src/modules/garantiasOficina/infrastructure/http/HttpGarantiasAdapter.ts
```

6. **Ejecución nuevamente en verde tras restaurar (exit code `0`):**
```text
RUN  v2.1.9 <repo>

 ✓ src/modules/garantiasOficina/presentation/composition/__tests__/crearGarantiasPort.test.ts (1 test) 40ms

 Test Files  1 passed (1)
      Tests  1 passed (1)
   Start at  11:29:59
   Duration  4.75s (transform 171ms, setup 580ms, collect 1.03s, tests 40ms, environment 1.49s, prepare 257ms)
```

---

### Mutante F9 — El Object URL de una imagen no se libera al desmontar el componente.

1. **Diff aplicado sobre `src/modules/garantiasOficina/components/VisorImagenGarantia.tsx`:**
```diff
diff --git a/src/modules/garantiasOficina/components/VisorImagenGarantia.tsx b/src/modules/garantiasOficina/components/VisorImagenGarantia.tsx
index b57a567..e59b4c0 100644
--- a/src/modules/garantiasOficina/components/VisorImagenGarantia.tsx
+++ b/src/modules/garantiasOficina/components/VisorImagenGarantia.tsx
@@ -60,7 +60,6 @@ export function VisorImagenGarantia({
 
     return () => {
       controller.abort();
-      if (urlCreada) URL.revokeObjectURL(urlCreada);
     };
   }, [abierto, garantiaId, eventoId, imagenId, port]);
```

2. **Comando exacto ejecutado:**
```bash
npx vitest run src/modules/garantiasOficina/components/__tests__/VisorImagenGarantia.test.tsx --no-color
```

3. **Prueba(s) que detecta(n) el defecto:** `VisorImagenGarantia > libera la URL temporal al cerrar`, `VisorImagenGarantia > libera la URL temporal al desmontar el componente con la imagen abierta (F9)`

4. **Salida literal del fallo — Resultado: `KILLED` (exit code `1`):**
```text
RUN  v2.1.9 <repo>

 ❯ src/modules/garantiasOficina/components/__tests__/VisorImagenGarantia.test.tsx (8 tests | 2 failed) 1214ms
   × VisorImagenGarantia > libera la URL temporal al cerrar 1040ms
     → expected "spy" to be called with arguments: [ 'blob:imagen-de-prueba' ]

Received: 



Number of calls: 0


     [... árbol DOM JSDOM omitido ...]
   × VisorImagenGarantia > libera la URL temporal al desmontar el componente con la imagen abierta (F9) 18ms
     → expected "spy" to be called with arguments: [ 'blob:imagen-de-prueba' ]

Received: 



Number of calls: 0


 Test Files  1 failed (1)
      Tests  2 failed | 6 passed (8)
   Start at  11:30:07
   Duration  5.22s (transform 114ms, setup 652ms, collect 270ms, tests 1.21s, environment 1.55s, prepare 269ms)

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/modules/garantiasOficina/components/__tests__/VisorImagenGarantia.test.tsx > VisorImagenGarantia > libera la URL temporal al cerrar
AssertionError: expected "spy" to be called with arguments: [ 'blob:imagen-de-prueba' ]

Received: 



Number of calls: 0


[... árbol DOM JSDOM omitido ...]
 ❯ src/modules/garantiasOficina/components/__tests__/VisorImagenGarantia.test.tsx:85:35
     83| 
     84|     await waitFor(() => {
     85|       expect(URL.revokeObjectURL).toHaveBeenCalledWith(
       |                                   ^
     86|         "blob:imagen-de-prueba",
     87|       );
 ❯ runWithExpensiveErrorDiagnosticsDisabled node_modules/@testing-library/dom/dist/config.js:47:12
 ❯ checkCallback node_modules/@testing-library/dom/dist/wait-for.js:124:77
 ❯ Timeout.checkRealTimersCallback node_modules/@testing-library/dom/dist/wait-for.js:118:16

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯

 FAIL  src/modules/garantiasOficina/components/__tests__/VisorImagenGarantia.test.tsx > VisorImagenGarantia > libera la URL temporal al desmontar el componente con la imagen abierta (F9)
AssertionError: expected "spy" to be called with arguments: [ 'blob:imagen-de-prueba' ]

Received: 



Number of calls: 0

 ❯ src/modules/garantiasOficina/components/__tests__/VisorImagenGarantia.test.tsx:185:33
    183|     unmount();
    184| 
    185|     expect(URL.revokeObjectURL).toHaveBeenCalledWith(
       |                                 ^
    186|       "blob:imagen-de-prueba",
    187|     );

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯
```

5. **Restauración del código original:**
```bash
git checkout -- src/modules/garantiasOficina/components/VisorImagenGarantia.tsx
```

6. **Ejecución nuevamente en verde tras restaurar (exit code `0`):**
```text
RUN  v2.1.9 <repo>

 ✓ src/modules/garantiasOficina/components/__tests__/VisorImagenGarantia.test.tsx (8 tests) 189ms

 Test Files  1 passed (1)
      Tests  8 passed (8)
   Start at  11:30:14
   Duration  4.04s (transform 117ms, setup 551ms, collect 273ms, tests 189ms, environment 1.51s, prepare 263ms)
```

---

### Mutante F10 — Las etapas de destino se obtienen de una lista escrita directamente en el cliente.

1. **Diff aplicado sobre `src/modules/garantiasOficina/components/AccionesArticuloRow.tsx`:**
```diff
diff --git a/src/modules/garantiasOficina/components/AccionesArticuloRow.tsx b/src/modules/garantiasOficina/components/AccionesArticuloRow.tsx
index 47144fe..acfd4db 100644
--- a/src/modules/garantiasOficina/components/AccionesArticuloRow.tsx
+++ b/src/modules/garantiasOficina/components/AccionesArticuloRow.tsx
@@ -99,10 +99,7 @@ export function AccionesArticuloRow({
   const port = useMemo(() => crearGarantiasPort(), []);
 
   const puedeAvanzar = permisos.includes("garantias:actualizar");
-  const siguientes =
-    transiciones.find(
-      (t) => t.origen === origen && t.etapa === articulo.etapa,
-    )?.siguientes ?? [];
+  const siguientes = ["en_taller", "reparado_taller"];
   const comandosDisponibles = TIPOS_COMANDO.filter((tipo) =>
     puedeEjecutarComando(permisos, tipo),
   );
```

2. **Comando exacto ejecutado:**
```bash
npx vitest run src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx --no-color
```

3. **Prueba(s) que detecta(n) el defecto:** `AccionesArticuloRow > ofrece avance desde listo_entrega usando únicamente transiciones inventadas del API`, `AccionesArticuloRow > abre selector con múltiples transiciones disponibles sin opciones escritas a mano`, `AccionesArticuloRow > no reintenta automáticamente en 409, conserva clave en reintento manual y la cambia al descartar`

4. **Salida literal del fallo — Resultado: `KILLED` (exit code `1`):**
```text
RUN  v2.1.9 <repo>

 ❯ src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx (5 tests | 3 failed) 182ms
   × AccionesArticuloRow > ofrece avance desde listo_entrega usando únicamente transiciones inventadas del API 90ms
     → Unable to find an accessible element with the role "button" and name "Avanzar a etapa_inventada_fin"

     [... árbol DOM JSDOM omitido ...]
     [... árbol DOM JSDOM omitido ...]
   × AccionesArticuloRow > abre selector con múltiples transiciones disponibles sin opciones escritas a mano 30ms
     → expected [ '', 'en_taller', 'reparado_taller' ] to deeply equal [ '', 'etapa_inv_b', 'etapa_inv_c' ]
   × AccionesArticuloRow > no reintenta automáticamente en 409, conserva clave en reintento manual y la cambia al descartar 13ms
     → Unable to find an accessible element with the role "button" and name "Avanzar a etapa_inventada_fin"

     [... árbol DOM JSDOM omitido ...]
     [... árbol DOM JSDOM omitido ...]
 Test Files  1 failed (1)
      Tests  3 failed | 2 passed (5)
   Start at  11:30:20
   Duration  4.34s (transform 164ms, setup 522ms, collect 400ms, tests 182ms, environment 1.61s, prepare 276ms)

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx > AccionesArticuloRow > ofrece avance desde listo_entrega usando únicamente transiciones inventadas del API
TestingLibraryElementError: Unable to find an accessible element with the role "button" and name "Avanzar a etapa_inventada_fin"

[... árbol DOM JSDOM omitido ...]
[... árbol DOM JSDOM omitido ...]
 ❯ Object.getElementError node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ node_modules/@testing-library/dom/dist/query-helpers.js:76:38
 ❯ node_modules/@testing-library/dom/dist/query-helpers.js:52:17
 ❯ node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx:59:14
     57| 
     58|     fireEvent.click(
     59|       screen.getByRole("button", { name: "Avanzar a etapa_inventada_fi…
       |              ^
     60|     );
     61| 

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/3]⎯

 FAIL  src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx > AccionesArticuloRow > abre selector con múltiples transiciones disponibles sin opciones escritas a mano
AssertionError: expected [ '', 'en_taller', 'reparado_taller' ] to deeply equal [ '', 'etapa_inv_b', 'etapa_inv_c' ]

- Expected
+ Received

  Array [
    "",
-   "etapa_inv_b",
-   "etapa_inv_c",
+   "en_taller",
+   "reparado_taller",
  ]

 ❯ src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx:98:22
     96|     ).map((o) => o.value);
     97| 
     98|     expect(opciones).toEqual(["", "etapa_inv_b", "etapa_inv_c"]);
       |                      ^
     99|   });
    100| 

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/3]⎯

 FAIL  src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx > AccionesArticuloRow > no reintenta automáticamente en 409, conserva clave en reintento manual y la cambia al descartar
TestingLibraryElementError: Unable to find an accessible element with the role "button" and name "Avanzar a etapa_inventada_fin"

[... árbol DOM JSDOM omitido ...]
[... árbol DOM JSDOM omitido ...]
 ❯ Object.getElementError node_modules/@testing-library/dom/dist/config.js:37:19
 ❯ node_modules/@testing-library/dom/dist/query-helpers.js:76:38
 ❯ node_modules/@testing-library/dom/dist/query-helpers.js:52:17
 ❯ node_modules/@testing-library/dom/dist/query-helpers.js:95:19
 ❯ src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx:125:14
    123| 
    124|     fireEvent.click(
    125|       screen.getByRole("button", { name: "Avanzar a etapa_inventada_fi…
       |              ^
    126|     );
    127| 

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/3]⎯
```

5. **Restauración del código original:**
```bash
git checkout -- src/modules/garantiasOficina/components/AccionesArticuloRow.tsx
```

6. **Ejecución nuevamente en verde tras restaurar (exit code `0`):**
```text
RUN  v2.1.9 <repo>

 ✓ src/modules/garantiasOficina/components/__tests__/AccionesArticuloRow.test.tsx (5 tests) 255ms

 Test Files  1 passed (1)
      Tests  5 passed (5)
   Start at  11:30:27
   Duration  4.39s (transform 171ms, setup 604ms, collect 406ms, tests 255ms, environment 1.63s, prepare 240ms)
```

---

### Mutante F11 — Un error HTTP 409 provoca un reintento automático.

1. **Diff aplicado sobre `src/modules/garantiasOficina/components/AccionesFolioHeader.tsx`:**
```diff
diff --git a/src/modules/garantiasOficina/components/AccionesFolioHeader.tsx b/src/modules/garantiasOficina/components/AccionesFolioHeader.tsx
index c1001de..39c0746 100644
--- a/src/modules/garantiasOficina/components/AccionesFolioHeader.tsx
+++ b/src/modules/garantiasOficina/components/AccionesFolioHeader.tsx
@@ -106,6 +106,22 @@ export function AccionesFolioHeader({
       }
       onSuccess();
     } catch (e) {
+      if (
+        operacion.tipo === "comando" &&
+        e instanceof Error &&
+        "code" in e &&
+        (e as { code?: unknown }).code === "http_409"
+      ) {
+        try {
+          await port.ejecutarComandoFolio(
+            garantiaId,
+            operacion.comando,
+            operacion.identidad,
+          );
+        } catch {
+          // Mutante F11: reintento automático tras 409
+        }
+      }
       setError(mensajeErrorGarantias(e));
       if (
         operacion.tipo === "comando" &&
```

2. **Comando exacto ejecutado:**
```bash
npx vitest run src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx --no-color
```

3. **Prueba(s) que detecta(n) el defecto:** `AccionesFolioHeader > no reintenta automáticamente ante conflicto HTTP 409`

4. **Salida literal del fallo — Resultado: `KILLED` (exit code `1`):**
```text
RUN  v2.1.9 <repo>

 ❯ src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx (6 tests | 1 failed) 258ms
   × AccionesFolioHeader > no reintenta automáticamente ante conflicto HTTP 409 44ms
     → expected "spy" to be called 1 times, but got 2 times

 Test Files  1 failed (1)
      Tests  1 failed | 5 passed (6)
   Start at  11:30:34
   Duration  4.27s (transform 174ms, setup 567ms, collect 401ms, tests 258ms, environment 1.50s, prepare 265ms)

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx > AccionesFolioHeader > no reintenta automáticamente ante conflicto HTTP 409
AssertionError: expected "spy" to be called 1 times, but got 2 times
 ❯ src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx:130:40
    128| 
    129|     await new Promise((r) => setTimeout(r, 20));
    130|     expect(mocks.ejecutarComandoFolio).toHaveBeenCalledTimes(1);
       |                                        ^
    131|     expect(onSuccess).not.toHaveBeenCalled();
    132|   });

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯
```

5. **Restauración del código original:**
```bash
git checkout -- src/modules/garantiasOficina/components/AccionesFolioHeader.tsx
```

6. **Ejecución nuevamente en verde tras restaurar (exit code `0`):**
```text
RUN  v2.1.9 <repo>

 ✓ src/modules/garantiasOficina/components/__tests__/AccionesFolioHeader.test.tsx (6 tests) 309ms

 Test Files  1 passed (1)
      Tests  6 passed (6)
   Start at  11:30:40
   Duration  4.32s (transform 167ms, setup 522ms, collect 419ms, tests 309ms, environment 1.52s, prepare 280ms)
```

---

## 4. No entregado / Pendiente — Prueba manual contra API local (`msp-api #36`) y 6 capturas operativas

> [!IMPORTANT]
> **Estado: PENDIENTE (bloqueo de credenciales de acceso local).** No se adjuntan capturas de pantalla ni salidas de ejecución manual contra `msp-api #36` porque ni Joao ni Rubén cuentan con credenciales de inicio de sesión para los dos usuarios de prueba locales en Firebase/Firebird (uno con los cinco permisos `garantias:*` y otro sin `garantias:autorizar`), lo cual impide ingresar a la pantalla y capturar las 6 vistas operativas (**Rubén Punto 5** + **Joao Punto 6**). Siguiendo el brief (`garantias-task-12-brief.md`, regla "Piezas del brief que faltan sin avisar"), se declara abiertamente como **pendiente** sin inventar capturas ni evidencias simuladas; en cuanto se disponga de dichos usuarios de prueba se anexarán las 6 capturas en un commit posterior.

| N.º | Evidencia solicitada por el brief | Estado |
|---|---|---|
| 1 | Bandeja de garantías con filtro aplicado y segunda página cargada (`Cargar más`) | PENDIENTE |
| 2 | Detalle de garantía con artículos, línea de tiempo e imágenes | PENDIENTE |
| 3 | Resultados de diagnóstico, dictamen y listo para entrega | PENDIENTE |
| 4 | Error 409 forzado (misma clave, distinto contenido) mostrando el mensaje del servidor | PENDIENTE |
| 5 | Comparativa de usuario sin `garantias:autorizar` vs usuario con `garantias:autorizar` | PENDIENTE |
| 6 | Cierre de folio con desvío (`422 warranty_deviation_justification_required`) y solicitud de justificación editable | PENDIENTE |

---

## 5. Desviaciones respecto al brief y resumen de niveles de evidencia

### Desviaciones declaradas

1. **Alta del módulo en `src/App.tsx`, `src/constants/modules.ts` y `src/utils/permissions.test.ts` no incluida:**
   - Respetando la instrucción explícita de la revisión del PR #1 (*"No toquen App.tsx, constants/modules.ts ni permissions.test.ts: el alta del módulo la hago yo"*), esos tres archivos permanecen sin cambios.
2. **Coexistencia temporal de `ComandoFolioForm.tsx` / `ComandoArticuloForm.tsx` / `GestionArticulosForm.tsx`:**
   - Conservados junto a `AccionesFolioHeader.tsx` y `AccionesArticuloRow.tsx` (usados en `GarantiasOficinaScreen.tsx`) durante la transición E7 de Rubén en `c23bc20`.

### Resumen de niveles de evidencia

- **MEDIDO:** `npm test` completo (`375 passed | 4 failed (379)` externos a `garantiasOficina`), suite del módulo + `fronterasDeModulos` (`25 passed (25)`, `163 passed (163)`), cobertura v8 (`infrastructure/mappers/` al `99.10%`, `components/` al `83.95%`), `tsc --noEmit`, ESLint del módulo (`0` problemas), `npm run lint` completo (`0` problemas dentro de `garantiasOficina`), `npm run build`, y los **11 mutantes F1–F11 (`11/11 KILLED`)** corridos sobre `0c1a7b7`.
- **LEÍDO:** verificación de archivos tocados en `feat/garantias-oficina` desde `33661ba` hasta `0c1a7b7`, alineación con el reporte Parte 1 del PR `abdimuy/msp-api#36` (`80d630c` / `e75e7e1`), y verificación de que los archivos puros de tipos/interfaces (`catalogos.ts`, `garantia.ts`, `GarantiasPort.ts`, `dtos.ts`) explican los porcentajes agregados en v8.
- **INFERIDO:** ninguna afirmación de cierre; los 6 escenarios de prueba manual con capturas permanecen explícitamente marcados como `PENDIENTE`.

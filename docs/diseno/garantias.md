# Garantías · diseño de pantallas (escritorio)

Diseño aprobado del módulo de Garantías para la oficina. Sirve para construir la
bandeja, el detalle del folio y los pasos de cada artículo con el mismo lenguaje
que ya usa **Ventas Locales**. El lado del cobrador (app Android) está en el
documento equivalente de `msp-app-kt`.

El flujo de punta a punta —quién hace cada paso y qué ve el otro— está en la
primera imagen:

![Flujo de una garantía](garantias/01-flujo.png)

## Decisiones aprobadas

Las 10 decisiones quedaron en la opción **B**:

![Decisiones](garantias/02-decisiones.png)

| # | Tema | Queda así (B) |
|---|------|---------------|
| D1 | App · entrada | Agrupada por lo que le toca al cobrador: Por entregar, Por recolectar, En la oficina y Con problema. |
| D2 | App · etapas | Cinco pasos simples: Abierto, Recolectado, En la oficina, Listo para entregar, Entregado. La etapa interna sólo en el detalle. |
| D3 | App · aviso | Contador en el menú lateral y el folio arriba en Por entregar. La notificación push queda para después. |
| D4 | Escritorio · bandeja | Igual que Ventas Locales, con Vistas de pendientes y su contador (Por recibir, En revisión, Proveedor y taller, Por entregar, Por cerrar) y la columna Siguiente paso. |
| D5 | Escritorio · artículo | Un botón principal con el paso que sigue según el servidor, y Más acciones para lo poco común. |
| D6 | App · sin señal | Aviso arriba del folio y de la lista: qué pasó en pocas palabras y qué hacer (Reintentar o Avisa a la oficina). |
| D7 | App · entrega | Espera 30 s la ubicación; si no llega, deja guardar y la oficina lo ve como Sin ubicación en la auditoría. |
| D8 | App · recolección | Al menos una foto del artículo para poder guardar. |
| D9 | Escritorio · detalle | Tabla a todo el ancho y el detalle en la ventana grande con pestañas, igual que Ventas Locales. |
| D10 | Los dos | Estados con color: en escritorio el anillo de Fase de Ventas Locales; en la app, chips de su propia paleta. |

Además se decidió:

- **Sin firma en la entrega.** La entrega se audita sólo por hora y ubicación.
- **El folio de cliente se abre desde una venta**: cliente → venta → artículos con
  falla → qué le pasó. La vigencia sale de la venta. El folio de piso se abre
  con clave y descripción.
- **La bandeja es igual a Ventas Locales.** Columna Fase con el anillo de 5 pasos
  del folio: Abierto (gris), En proceso (ámbar), Listo para entrega (azul cielo),
  Entregado (verde), Cerrado (verde con palomita). Cancelado va en gris con X.
  Un folio detenido se pinta con la pista del anillo punteada. Al pasar el
  cursor 180 ms sobre la Fase se abre la bitácora con los pasos reales del folio
  y sus fechas.
- **El detalle es la ventana grande de Ventas Locales**, con la línea de 5 pasos
  del folio (halo en el paso actual) y, por artículo, la **Ruta del artículo** con
  sólo los pasos de su ruta: proveedor, taller, cambio físico o reingreso a
  inventario. Antes del diagnóstico, lo que sigue aparece como "Según el
  diagnóstico".

## Regla: las reglas viven en el API

Nombres de fase y etapa, pasos, rutas, siguiente paso y opciones de cada botón
salen del API (catálogo y transiciones). La pantalla sólo los muestra; no arma
reglas ni decide qué botón se habilita. Si el catálogo no ha llegado, no se
pinta ninguna fila (nunca "Otro estado").

Lo que el API todavía no entrega está marcado **lo agrega el API (en curso)**:

- Quitar la firma obligatoria en la entrega.
- Abrir desde una venta: vigencia, estado de cuenta y dirección tomados de la
  venta, y consulta de ventas del cliente con sus artículos.
- Mis folios filtrado por quien lo abrió.
- Siguiente paso, días en la fase, bandera de detenido y contadores por vista.
- Ruta de cada artículo.
- Entrega sin ubicación.
- Motivo de "no se pudo entregar".

**Días para marcar detenido** (propuesta, sujeta a confirmación): abierto 2 d,
en proceso 10 d, listo para entrega 3 d. El cálculo lo hace el API.

## Estilo

Tokens y componentes de Ventas Locales: Inter Tight, componentes shadcn,
tabla con filas alternadas. Ya existen y se reutilizan (o se copian al módulo de
garantías si hace falta adaptarlos):

- `src/modules/ventasLocales/components/FaseCell.tsx` y `FaseAnillo.tsx` (más
  `fasePaleta.ts`) para la columna Fase y la bitácora.
- `src/modules/ventasLocales/components/detalle/VentaWorkflowTimeline.tsx` para la
  línea de 5 pasos del folio y la Ruta del artículo.
- `VentaDetalleModal.tsx` como referencia de la ventana grande.

## Pantallas

### Bandeja

![Bandeja](garantias/desk-bandeja.png)

Qué muestra: todos los folios en una tabla a todo el ancho. Columnas: Fase
(anillo + número de paso + tiempo), Cliente, Fecha, Ciudad, Artículo, Siguiente
paso, Origen (CLIENTE / PISO), Folio y menú de la fila.

Botones:

- **Actualizar**: vuelve a pedir la lista.
- **Buscar**: folio, cliente, artículo o teléfono.
- **Todos / Cliente / Piso**: filtra por origen.
- **Vistas** (botón con el nombre de la vista actual): abre el menú de pendientes.
- **Filtros**, **densidad** (tres tamaños de fila) y **Columnas**: igual que Ventas Locales.
- Clic en la fila: abre el detalle. **⋯**: acciones de la fila.

Bitácora al pasar el cursor por la Fase (GA-002781, detenido 10 d en "Enviado a
proveedor"):

![Bandeja con bitácora](garantias/desk-bandeja-bitacora.png)

Menú Vistas abierto, cada vista con su contador:

![Bandeja con Vistas](garantias/desk-bandeja-vistas.png)

Datos del API: lista de folios con fase (1-5, cerrado, cancelado), tiempo en la
fase, detenido y días, siguiente paso, origen, artículo principal, ciudad,
hitos con fecha para la bitácora, y contadores por vista (**lo agrega el API (en
curso)**: siguiente paso, días en la fase, detenido y contadores).

### Detalle del folio

![Detalle antes del diagnóstico](garantias/desk-detalle.png)

Qué muestra: encabezado (origen, cliente o sucursal, artículo, días abierto),
línea de datos (abierto, quién, vigencia, falla), línea de 5 pasos del folio con
halo en el actual y el texto "Paso actual", pestañas Artículos / Historial /
Imágenes / Auditoría. En Artículos, cada artículo con su Ruta y el bloque
**Siguiente paso**.

Botones:

- **Siguiente paso** (p. ej. Registrar diagnóstico: A dónde va + Quién decide):
  el único botón principal; lo que pide y sus opciones vienen del API.
- **Más acciones**: Cambio físico, Mover a otra etapa (sólo las que permite el
  servidor), Agregar artículo al folio.
- **Cancelar garantía**: sólo mientras el folio está Abierto o En proceso; pide motivo.
- **Listo para entrega**: deshabilitado hasta que todos los artículos a devolver estén listos.
- **×**: cierra la ventana.

Ruta del artículo según el diagnóstico:

| Proveedor | Taller | Cambio físico |
|---|---|---|
| ![Proveedor](garantias/desk-detalle-proveedor.png) | ![Taller](garantias/desk-detalle-taller.png) | ![Cambio físico](garantias/desk-detalle-cambio-fisico.png) |

Datos del API: folio, artículos, fase y etapa actual, ruta de cada artículo con
sus pasos y fechas (**lo agrega el API (en curso)**), siguiente paso con sus
opciones, historial, imágenes y auditoría de entrega.

### Pasos del artículo

![Pasos del artículo](garantias/desk-acciones.png)

- **Registrar dictamen** (proveedor): Aceptada, Rechazada o Sin falla + quién decide.
- **Más acciones**: menú con Cambio físico, Mover a otra etapa, Agregar artículo.
- **Autorizar cambio físico** (requiere permiso de autorizar): original queda en
  espera de destino; el reemplazo queda listo para entregar.
- **Registrar destino** del original (requiere permiso): Segunda mano,
  Desarmado o Merma. Sólo las que acepta el servidor.

### Auditoría y cierre

![Auditoría y cierre](garantias/desk-cerrar.png)

Pestaña Auditoría: distancia a la dirección del cliente (ubicación aproximada),
resultado (Sin desvío / Con desvío a más de 300 m) y hora de entrega. Sin firma.
**Cerrar garantía**: con desvío, la justificación es obligatoria;
**Confirmar cierre** / **Cancelar**. Si la entrega llegó sin ubicación, la
auditoría lo dice ("Sin ubicación") — **lo agrega el API (en curso)**.

### Vacío, cargando, error y cancelar

![Estados](garantias/desk-estados.png)

- **Vacío**: "Sin resultados" + **Limpiar filtros**.
- **Cargando**: esqueleto de filas; no se pinta nada hasta tener el catálogo.
- **Error**: "No se pudieron cargar las garantías" + **Reintentar**.
- **Cancelar garantía**: diálogo con motivo obligatorio; **Volver** / **Cancelar garantía**.
- Sin conexión: el escritorio muestra el mismo estado de error con **Reintentar**.

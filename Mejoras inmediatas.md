# Mejoras inmediatas — Ztocky

> Objetivo: que cualquier persona (joven, mayor, sin experiencia tecnológica) entienda Ztocky a simple vista y pueda usarlo sin leer un manual.
>
> Regla rectora: **una pantalla = una tarea, una acción principal y palabras de comercio, no de sistema.** La inteligencia de Ztocky queda invisible: el usuario recibe un aviso claro y un botón.
>
> Identidad visual a mantener: teal `#038786`, cian `#9cf1ef`, teal profundo `#00504f`, fondo `#f4fbfa`, navy `#161d1c`.

Convención: `[ ]` pendiente · `[x]` terminado. Antes de tachar, cumplir el **Criterio de listo**.

---

## 0. Diagnóstico: lo que hay que arreglar sí o sí

- [x] **Alta de producto técnicamente exigente**: modal con 9 campos y SKU obligatorio (`app/api/dashboard/products/route.ts:95`, `app/dashboard/products/page.tsx:671-723`).
- [x] **Empty state roto**: “Crear producto” apunta a `href="#"` (`app/dashboard/products/page.tsx:562`).
- [x] **Gastos con demasiados campos visibles**: 8 campos, IVA base/deducible, mes cerrado (`app/dashboard/expenses/page.tsx:644-755`). *(Alta en 3 preguntas; IVA y pago en “Más opciones”.)*
- [x] **Tabla de gastos en móvil**: 7 columnas con scroll horizontal (`app/dashboard/expenses/page.tsx:467-523`). *(Tarjetas en celular, tabla compacta en desktop.)*
- [x] **Finanzas solo lectura y con jerga**: “Margen sobre venta”, “Ticket promedio”, “Egresos” (`app/dashboard/finanzas/page.tsx:147-176`). *(Entró / Salió / Quedó y palabras de comercio.)*
- [x] **Mi negocio con 4 botones Guardar** separados y textos de ayuda de 11 px (`app/dashboard/my-business/page.tsx:103-298`). *(Un solo guardado, checklist y ayudas de 14-16 px.)*
- [x] **Equipo escondido**: solo en el menú del usuario, no en la barra lateral (`components/layout/user-menu.tsx:65-68`); roles OWNER/ADMIN/MEMBER y cambio de rol sin confirmar (`components/dashboard/team-manager.tsx:125-145`). *(Acceso en sidebar, roles en palabras y confirmación.)*
- [x] **Texto demasiado chico**: botones/inputs de 40 px (`components/ui/button.tsx:25`, `components/ui/input.tsx:9`), encabezados de tabla de 11 px (`app/globals.css:148-160`), nav de 10-13 px (`components/layout/sidebar.tsx:108-124`). *(Controles de 44 px, nav de 14 px y texto grande.)*
- [x] **Etiquetas sin asociar al input**: `<label>` sin `htmlFor` en productos, gastos y mi negocio. *(Todas las pantallas tocadas usan `Field`.)*
- [x] **`confirm()` del navegador** en productos, gastos y POS, en vez del `ConfirmDialog` que ya existe (`components/ui/confirm-dialog.tsx`).
- [x] **Errores crudos de API en toasts** que desaparecen en 6 segundos (`components/ui/toast.tsx:34-39`).
- [x] **Guía de uso como muro de texto**: 24 secciones y faltas de tilde (“Guia”, “Suscripcion”, “Configuracion”, “Busqueda”). *(Contenido unificado en `app/dashboard/help/page.tsx`, con 5 pasos, preguntas claras y tildes corregidas.)*

---

## 1. Fase 0 — Cimientos de amabilidad

### 1.1 Componentes base compartidos

- [x] Crear `components/ui/modal.tsx`: `role="dialog"`, `aria-modal`, cierre con Escape, foco atrapado, clique afuera, y **bottom sheet con X visible** en móvil.
- [x] Crear `components/ui/field.tsx`: `Label` + input + texto de ayuda + **error al lado del campo** (no solo toast).
- [x] Crear variantes `Select` y `Textarea` sobre el mismo `Field`, con `htmlFor`/`id` generados.
- [x] Unificar foco visible en todos los controles: borde teal + halo `#9cf1ef`.

**Criterio de listo:** cualquier modal nuevo usa el componente compartido; se puede abrir, cerrar con Escape y tabular sin salirse; el error de un campo se ve al lado del campo.

### 1.2 Confirmaciones y errores en lenguaje claro

- [x] Reemplazar `confirm()` por `ConfirmDialog` en: eliminar producto, eliminar gasto, cerrar mes, anular venta, cerrar caja. *(También proveedores, órdenes de compra, reglas y miembros.)*
- [x] Textos concretos con consecuencia: *“¿Eliminar ‘Café Brasil 1 kg’? Podés deshacerlo durante unos segundos.”*
- [x] Cerrar mes y anular venta: explicar qué pasa después dentro del diálogo.
- [x] Cambio de rol en Equipo pasa a pedir confirmación: *“Cambiar el rol de Ana a Encargada”*.
- [x] Mapa de errores amigables: “Ya existe un producto con ese SKU” → *“Ese código ya está en uso. Probá con otro.”*; “Stock insuficiente…” → *“No quedan suficientes unidades. Hay X disponibles.”*
- [x] Los errores de guardado permanecen inline aunque se cierre el toast.

**Criterio de listo:** no queda ningún `confirm(` nativo en las rutas del dashboard; ningún mensaje de Prisma/API llega literal al usuario.

### 1.3 Modo texto grande (inclusión real)

- [x] Agregar toggle **“Texto grande”** en `components/layout/user-menu.tsx`, persistido en `localStorage`.
- [x] Clase global `.large-text`: escala tipográfica ~1,15×, botones e inputs de 48 px, más espaciado entre filas y contraste reforzado.
- [x] Mantener palette de marca; es ampliación, no reemplazo del modo oscuro existente.
- [x] Aplicar sin recargar la página (CSS variables en `:root`).

**Criterio de listo:** se activa en 1 clic desde cualquier pantalla, se mantiene al navegar y se puede desactivar igual de fácil.

---

## 2. Fase 1 — El corazón: “Mi stock” simple

### 2.1 Vista principal

- [x] Renombrar la sección a **“Mi stock”** (mantener la ruta `/dashboard/products`).
- [x] Reemplazar la tabla de 9 columnas por **tarjetas grandes** en desktop y móvil.
- [x] Cada tarjeta muestra: nombre, **“Quedan X unidades”**, semáforo y controles.
- [x] Semáforo: 🔴 *Se acaba* / 🟡 *Pocos* / 🟢 *Está bien*, calculado con `minStock` y `daysRemaining` que ya vienen de la API.
- [x] Controles **− / +** para corregir el stock en el lugar, con guardado optimista y *Deshacer*.
- [x] Botón **“＋ Agregar producto”** grande (48 px), fijo arriba, siempre visible.
- [x] Buscador grande por nombre (y por código si existe), con placeholder de ejemplo.
- [x] Filtros en palabras: *Todos / Se me está acabando / Sin movimiento*, sacando “Margen” de la vista principal.
- [x] “Editar” y acciones avanzadas pasan a un menú secundario.
- [x] Paginado de **9 productos por página** en Mi stock: 3 filas de 3 en desktop, sin una tarjeta sola al final.
- [x] Sacar el cartel que repetía *“Hay X productos que necesitan atención”*; la tarjeta ahora muestra **“Ver cuáles →”**.

**Criterio de listo:** una persona ve en 3 segundos qué producto se le acaba y puede corregir el stock con un toque, sin entender columnas ni SKU.

### 2.2 Alta rápida en 3 preguntas

- [x] Paso 1 — *¿Qué vendés?*: nombre con placeholder “Ej: Café Brasil 1 kg” + foto opcional.
- [x] Paso 2 — *¿Cuántos tenés?*: número grande con −/+ + *“Avisame cuando baje de: 10”* (sugerencia 10, editable).
- [x] Paso 3 — *¿A cuánto lo vendés?*: precio de venta; *“¿Cuánto te costó?”* opcional → mostrar *“Ganás $X por unidad”*.
- [x] Generar **SKU automáticamente** antes del `POST` (ej. `ZT-<workspace>-<random>`; recordar que `sku` es `@unique` global en `prisma/schema.prisma:286`).
- [x] Código de barras como opción plegable con botón **Escanear** (reutilizar el escáner del POS).
- [x] Proveedor en **“Más opciones”**, visible solo quien quiera usarlo.
- [x] Texto tranquilizador: *“Podés completar el resto después.”*
- [x] Confirmación: **“Listo, ya lo agregué a tu stock”** + *Ver en mi stock* + *Deshacer*.
- [x] Mantener compatibilidad total con `POST /api/dashboard/products` y con la edición actual.

**Criterio de listo:** cargar un producto desde cero toma menos de 20 segundos y no pide ningún campo técnico obligatorio.

### 2.3 Importar y empty states

- [x] Renombrar “Importar” a **“Traer mi lista de productos”**.
- [x] Plantilla descargable en español: `nombre, stock, precio` (aceptar también el formato anterior por compatibilidad).
- [x] Mostrar vista previa antes de importar: *“Encontré 24 productos. ¿Los agrego?”*
- [x] Resultado en palabras: *“Se agregaron 24 productos. 2 no se pudieron: revisalos acá.”* (nada de texto crudo de Prisma).
- [x] Arreglar el link roto del empty state (`products/page.tsx:562`) → abre la alta rápida.
- [x] En el POS, empty state de `ProductGrid.tsx:150-155` → agregar botón **“Cargar el primer producto”**.

**Criterio de listo:** nadie necesita saber qué significa `currentStock` o `costPrice` para traer su lista.

---

## 3. Fase 2 — Gastos y Finanzas en palabras

### 3.1 “Anotar un gasto”

- [x] Botón principal **“＋ Anotar gasto”** en Gastos, Finanzas y acciones rápidas del Inicio.
- [x] Paso 1 — *¿En qué se fue?*: botones con ícono (Alquiler, Sueldos, Servicios, Insumos, Transporte, Impuestos, Otro).
- [x] Paso 2 — *¿Cuánto?*: monto grande, con *“Total pagado, IVA incluido”* como ayuda.
- [x] Paso 3 — *¿Cuándo?*: **Hoy / Ayer / Elegir fecha**.
- [x] Interruptor *“¿Se repite todos los meses?”* con texto claro.
- [x] IVA y método de pago dentro de **“Más opciones”** (plegable, con valor por defecto).
- [x] Descripción deja de estar marcada con `*` si no es obligatoria (o se vuelve obligatoria de verdad en el handler, `expenses/page.tsx:247-251`).
- [x] Validación inline para monto vacío/cero/negativo antes de enviar.
- [x] Confirmación: *“Listo. Anoté $85.000 de Alquiler de hoy.”* con *Deshacer*.
- [x] En móvil: tarjetas en vez de tabla con scroll horizontal.
- [x] Varianza `▲/▼ X%` pasa a tener texto: *“Subió 8% vs el mes pasado”*.

**Criterio de listo:** registrar un gasto son 3 preguntas y se puede hacer desde el celular sin scrollear horizontal.

### 3.2 “Cómo va mi negocio” (Finanzas)

- [x] Tres números grandes: **Entró / Salió / Quedó**.
- [x] Explicación debajo de “Quedó”: *“Lo que vendiste menos lo que gastaste.”*
- [x] **“¿A dónde fue tu dinero?”**: barras por categoría con nombres en palabras.
- [x] Traducciones: “Margen sobre venta” → *“Ganancia por cada $100 vendidos”*; “Ticket promedio” → *“Venta promedio”*; “Egresos” → *“Gastos”*.
- [x] Gráficos: valores visibles como texto (no solo `title` tooltip) y etiquetas de al menos 12 px.
- [x] Estado vacío con explicación y botón: *“Todavía no hay ventas. Registrá una venta o anotá un gasto para empezar.”*
- [x] Loading state real usando el `_loading` que hoy está sin uso (`finanzas/page.tsx:81`).

**Criterio de listo:** se entiende la salud del negocio sin saber contabilidad.

---

## 4. Fase 3 — Mi negocio, Equipo y ayuda contextual

### 4.1 “Datos de mi negocio”

- [x] Un solo botón **“Guardar cambios”** para los 4 bloques actuales.
- [x] Aviso si hay cambios sin guardar al salir de la pantalla.
- [x] Checklist visible: *“Tu negocio está listo: 3 de 4 pasos”* (nombre, dirección, datos fiscales, reglas).
- [x] Al lado de CUIT y Régimen impositivo: botón **“¿Qué es esto?”** con una línea de explicación.
- [x] Validación suave para email y CUIT (solo avisar, no bloquear el guardado).
- [x] Textos de ayuda de 14-16 px en vez de 11 px.

**Criterio de listo:** no hay cuatro guardados compitiendo y ningún término fiscal queda sin explicación.

### 4.2 “Mi equipo”

- [x] Agregar acceso en la barra lateral (`components/layout/sidebar.tsx`), no solo en el menú del usuario.
- [x] Roles visibles en palabras: **Dueño** (puede todo), **Encargada/Encargado** (carga productos y gastos, no anula ventas), **Empleada/Empleado** (vende y anota gastos).
- [x] Mapping interno respetando `lib/permissions.ts`: `OWNER`/`ADMIN`/`MEMBER` siguen igual en la API.
- [x] Invitar en 2 campos (email + rol en palabras) con confirmación visible: *“Invitación enviada a ana@negocio.com”*.
- [x] Validar email de verdad (hoy solo `includes("@")`, `team-manager.tsx:98-101`).
- [x] Cambio de rol con `ConfirmDialog` y mensaje de consecuencias.
- [x] Filas de miembro más aireadas: avatar, nombre, rol, acciones en dos líneas en móvil.

**Criterio de listo:** una persona entiende quién puede hacer qué sin ver OWNER/ADMIN/MEMBER.

### 4.3 Ayuda contextual

- [x] Botón flotante **“¿Necesitás ayuda?”** que cambia según la ruta. *(Descartado después: se quitó para dejar las pantallas limpias.)*
- [x] Recorrido de 3 pasos por pantalla (ej. Stock: *“Te muestro cómo cargar tu primer producto en 20 segundos”*). *(Reemplazado por consejos compactos con X y guardado.)*
- [x] Reemplazar la guía de 24 secciones por **“Primeros pasos”** con 5 ítems. *(Los 5 pasos se mudaron al Centro de ayuda; la ruta `/dashboard/guide` se eliminó.)*
- [x] Corregir faltas de tilde en todos los textos de la guía. *(Aplicado en el Centro de ayuda.)*
- [x] Agregar *“Ver ejemplo”* en los campos confusos (SKU, IVA, CUIT).

### 4.4 Ayuda simple, en un solo lugar

- [x] Sacar el botón flotante **“¿Necesitás ayuda?”** y borrar `components/ui/contextual-help.tsx`.
- [x] Unificar **Guía de uso** y **Centro de ayuda** en una sola página (`/dashboard/help`).
- [x] Dejar **Primeros pasos** adentro del Centro de ayuda, arriba y en 5 ítems.
- [x] Reescribir las preguntas frecuentes con palabras de comercio: *tu negocio*, *Vender*, *se te acaba*, sin códigos ni jerga.
- [x] Renombrar el acceso visible **Feedback** a **Reportar un problema**; el formulario y la API siguen igual.
- [x] Sacar del dropdown **Guía de uso** y **Primeros pasos**; dejar solo **Centro de ayuda** y **Reportar un problema**.
- [x] Sidebar: reemplazar **Primeros pasos** por **Centro de ayuda**.
- [x] Sacar los 3 bloques **“Ya lo hice”** de Mi stock, los 2 de Gastos y el de Finanzas.
- [x] Sacar las llamadas muertas a `complete(...)` en el alta de productos y el botón rápido de gastos.
- [x] Consejos breves: una frase + X, sin botones grandes; se guardan antes de mostrarse para no parpadear ni volver al recargar.

**Criterio de listo:** una sola página de ayuda, ningún checklist con “Ya lo hice” y ningún cartel flotante. La X de los consejos no vuelve a aparecer.

---

## 5. Demo institucional (3 minutos)

- [ ] Workspace de demo con datos de ejemplo (productos, ventas, gastos, proveedor).
- [ ] Guion paso 1: cargar producto sin saber qué es SKU, en 20 segundos.
- [ ] Guion paso 2: aviso *“Se te acaba”* y resolución con un clic.
- [ ] Guion paso 3: anotar gasto en 3 preguntas.
- [ ] Guion paso 4: ver *Entró / Salió / Quedó*.
- [ ] Guion paso 5: activar **Texto grande** en vivo (prueba de inclusión).
- [ ] Frase de cierre para la presentación: *“No le pedimos al comerciante que aprenda un sistema; el sistema se adapta a cómo él ya piensa su negocio.”*

---

## 6. Orden de trabajo y verificación final

- [x] Fase 0 → Fase 1 → Fase 2 → Fase 3. *(Demo sigue pendiente.)*
- [x] `npm run lint` sin errores nuevos. *(0 errores; quedan 36 warnings históricos de `react-hooks/set-state-in-effect` y otros.)*
- [x] `npm run build` exitoso. *(Verificado también `npx tsc --noEmit`; `/dashboard/guide` ya no figura en el build.)*
- [x] Sin **“¿Necesitás ayuda?”**, sin **“Ya lo hice”** y sin links a `/dashboard/guide` en la app.
- [x] Una sola página de ayuda; el formulario se llama visiblemente **“Reportar un problema”**.
- [ ] Revisión en **celular** de cada pantalla tocada.
- [ ] Prueba con “Texto grande” activado en cada pantalla tocada.
- [ ] Recorrido completo con una persona no técnica: cargar producto → anotar gasto → entender finanzas, **sin explicaciones previas**.
- [x] Sin errores crudos de API visibles en ningún toast.
- [x] Sin `href="#"` en botones/empty states del dashboard.

---

## Mapa rápido de archivos

| Archivo | Cambio principal |
|---|---|
| `app/globals.css` | `.large-text`, foco, tamaños mínimos |
| `components/ui/modal.tsx` **(nuevo)** | Modal compartido, accesible y mobile-first |
| `components/ui/field.tsx` **(nuevo)** | Label + ayuda + error inline + `Select`/`Textarea` |
| `components/ui/tutorial.tsx` | Consejos compactos con X, guardados antes de mostrarse |
| `components/ui/contextual-help.tsx` | Eliminado: no queda botón flotante de ayuda |
| `components/ui/example-hint.tsx` **(nuevo)** | “Ver ejemplo” en campos confusos (SKU, IVA, CUIT) |
| `components/stock/product-card.tsx` **(nuevo)** | Tarjetas de stock con semáforo y −/+ |
| `components/stock/quick-product-modal.tsx` **(nuevo)** | Alta rápida en 3 pasos con foto y escáner |
| `components/expenses/quick-expense-modal.tsx` **(nuevo)** | Anotar gasto en 3 preguntas, compartido por Gastos, Finanzas e Inicio |
| `components/expenses/quick-expense-button.tsx` **(nuevo)** | Acción rápida “Anotar gasto” en el Inicio |
| `components/finance/trend-bars.tsx` **(nuevo)** | Gráfico de 6 meses con el número escrito en cada barra |
| `lib/expense-categories.ts` / `lib/expense-client.ts` **(nuevos)** | Nombres en palabras y guardado/borrado con Deshacer |
| `lib/friendly-error.ts` **(nuevo)** | Traductor global de errores |
| `lib/product-sku.ts` **(nuevo)** | SKU automático por negocio |
| `components/ui/confirm-dialog.tsx` | Reutilizar en todos los borrados |
| `app/dashboard/products/page.tsx` | Mi stock: tarjetas, alta en 3 pasos, import en español |
| `app/dashboard/expenses/page.tsx` | Anotar gasto en 3 pasos + tarjetas en móvil + varianzas en palabras |
| `app/dashboard/finanzas/page.tsx` | Entró/Salió/Quedó + “¿A dónde fue tu dinero?” + estado vacío y loading |
| `app/dashboard/my-business/page.tsx` | Un guardado + checklist + “¿Qué es esto?” + aviso al salir |
| `app/dashboard/team/page.tsx` / `components/dashboard/team-manager.tsx` | Roles en palabras + acceso en sidebar + invitación validada |
| `app/dashboard/guide/page.tsx` | Eliminado: su contenido pasó al Centro de ayuda |
| `app/dashboard/help/page.tsx` | Única página de ayuda: 5 pasos + preguntas + “Reportar un problema” |
| `app/dashboard/feedback/page.tsx` | Visible como “Reportar un problema”; formulario y API intactos |
| `components/layout/sidebar.tsx` / `components/layout/dashboard-shell.tsx` | Centro de ayuda en el sidebar; sin ayuda flotante |
| `app/dashboard/page.tsx` | Acciones rápidas con “Anotar gasto” (abre la misma alta de 3 preguntas) |
| `app/api/dashboard/products/route.ts` | Generación de SKU automático (compatible) |
| `app/api/dashboard/import/route.ts` | Errores en lenguaje claro + columnas en español |
| `prisma/schema.prisma` / migración `add_product_image_url` | Foto opcional del producto |
| `lib/permissions.ts` | Solo referencia: no cambiar la lógica de roles |

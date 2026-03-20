# Testing Flows — ChainIQ Frontend

Guía de pruebas manual para validar los flujos principales de la aplicación. Cubre Demo Mode, Live Mode con streaming, creación de requests, navegación y estados de error.

---

## Antes de empezar

### Requisitos previos

| Item | Valor |
|------|-------|
| App corriendo | `npm run dev` → `http://localhost:5173` |
| Backend URL | `https://chainiq-api-afeaebfyc9b9e2eu.canadacentral-01.azurewebsites.net` |
| Swagger UI | `https://chainiq-api-afeaebfyc9b9e2eu.canadacentral-01.azurewebsites.net/docs` |
| GEMINI_API_KEY | Configurada en el backend (Azure App Service → Env vars) |

### Cómo verificar estado del backend antes de probar

Abre en el navegador:
```
https://chainiq-api-afeaebfyc9b9e2eu.canadacentral-01.azurewebsites.net/health
```
Respuesta esperada:
```json
{ "status": "ok", "suppliers_loaded": 151, "requests_loaded": 304, "pricing_rows": 599 }
```

---

## FLOW 1 — Startup: Backend Online vs Demo Mode

### 1A — Backend conectado (Live Mode)

**Pasos:**
1. Abre `http://localhost:5173`
2. Observa el header superior izquierdo durante ~2 segundos

**Esperado:**
- Header muestra spinner "Connecting…" por menos de 1 segundo
- Cambia a ícono WiFi verde + **"Backend Online"**
- La lista de casos en Command Center se repopula con hasta 20 requests reales del dataset (`REQ-000001`, `REQ-000002`, etc.)
- Toast verde aparece brevemente: `"Backend connected — live data loaded."`

---

### 1B — Backend offline (Demo Mode)

**Pasos:**
1. Desconecta internet o cambia temporalmente `VITE_API_URL` a una URL inválida en `.env`
2. Abre `http://localhost:5173`

**Esperado:**
- Header muestra WiFi tachado en ámbar + **"Demo Mode"**
- La lista usa datos mock: `REQ-000004`, `REQ-000001`, `REQ-000002`
- No aparece toast de error (la app cae gracefully a mock data)
- Toda la navegación funciona igual; los datos de detalle son ficticios

---

## FLOW 2 — Streaming: Procesamiento en tiempo real

Este es el flujo principal y más importante de probar.

### Prerequisito: Backend Online (ver Flow 1A)

### 2A — Request estándar (`REQ-000001`)

**Pasos:**
1. En Command Center, localiza `REQ-000001` (IT Project Management Services, ES)
2. Haz clic en el botón **"View Flow"** o en la card del caso
3. Observa la pantalla completa

**Esperado — Fase 1 (primeros ~20 segundos):**
- Navegación inmediata a **Decision Control Tower** (sin overlay de espera)
- El nodo **"Request Intelligence"** aparece en **ámbar pulsante** (active)
- Subtítulo dice: `REQ-000001 · Processing — Gemini agent running…` en ámbar
- Nodos "Policy Governance", "Supplier Arena", "Decision & Audit" aparecen en **gris** (pending)
- El panel de detalle muestra datos mock mientras el agente trabaja

**Esperado — Fase 2 (~5 segundos después):**
- "Request Intelligence" cambia a **verde** (success)
- Los 3 nodos restantes cambian simultáneamente a **ámbar pulsante** (active)

**Esperado — Resultado final:**
- Los 4 nodos quedan en **verde** (todos success)
- Subtítulo regresa a: `REQ-000001 · Click a stage to inspect its output`
- Toast verde: `"REQ-000001 processed — real agent data loaded."`
- El panel de detalle muestra datos **reales** del agente Gemini
- KPIs actualizados con datos reales (Validation Issues, Shortlist Size, etc.)
- En el tab **Request Intelligence**, el campo "Request Text" muestra el texto real del request (obtenido de `GET /request/{id}`), no un texto genérico

---

### 2B — Request con escalaciones (`REQ-000004`)

**Pasos:**
1. Selecciona `REQ-000004` (Docking Stations, DE, budget 25k — contradictory scenario)
2. Abre el flow

**Esperado al finalizar:**
- Nodo **"Policy Governance"** en **ámbar** (warning) — presupuesto insuficiente / conflicto
- Nodo **"Decision & Audit"** en **verde o ámbar** dependiendo del blocking status
- KPI "Escalations" muestra contador > 0
- Badge de alerta (⚠) visible sobre alguno de los nodos
- El tab **"Escalations"** en Decision & Audit muestra las reglas ER-001 / ER-004 activadas

---

### 2C — Request bloqueada (`cannot_proceed`)

**Pasos:**
1. Busca cualquier request con `scenario_tags: ["restricted"]` en el dataset (e.g., proveedor restringido)
2. Abre el flow

**Esperado al finalizar:**
- Nodo **"Policy Governance"** en **rojo** (error) — proveedor restringido, hard block
- Nodo **"Decision & Audit"** en **rojo** (error)
- KPI "Final Status" muestra `cannot_proceed`
- Action bar muestra botón "Resolve Escalation" en rojo

---

### 2D — Procesar el mismo request dos veces

**Pasos:**
1. Procesa `REQ-000001` (espera a que complete)
2. Navega hacia atrás (botón Back)
3. Haz clic de nuevo en `REQ-000001`

**Esperado:**
- Navegación **inmediata** a FlowDetail sin volver a llamar al backend
- No se inicia nuevo stream (el resultado ya está cacheado en `backendDecisions`)
- Los datos son los mismos que la primera vez

---

## FLOW 3 — Navegación del Decision Control Tower

### 3A — Click en cada nodo de stage

**Pasos:**
1. Abre cualquier caso procesado
2. Haz clic en el nodo **"Request Intelligence"**
3. Haz clic en **"Policy Governance"**
4. Haz clic en **"Supplier Arena"**
5. Haz clic en **"Decision & Audit"**

**Esperado por nodo:**

| Nodo | Panel que se muestra | Tabs disponibles |
|------|---------------------|------------------|
| Request Intelligence | Interpretación del request + issues de validación | Solo "Request & Validation" |
| Policy Governance | Umbral de aprobación (AT-XXX) + proveedor preferido | "Approval Threshold" / "Category & Geo Rules" |
| Supplier Arena | Tabla de proveedores rankeados con precios y scores | "Ranking" / "Pricing" / "Eligibility" |
| Decision & Audit | Lista de escalaciones (bloqueantes y no bloqueantes) | "Escalations" / "Audit Trail" |

---

### 3B — Sub-tabs dentro de Supplier Arena

**Pasos:**
1. Haz clic en el nodo "Supplier Arena"
2. En el workspace header, haz clic en "Ranking"
3. Haz clic en "Pricing"
4. Haz clic en "Eligibility"

**Esperado:**
- **Ranking**: Tabla comparativa con rank, nombre, precio total, scores (quality/risk/esg/composite)
- **Pricing**: Detalle de tier de precio aplicado, precio unitario vs expedited
- **Eligibility**: Qué proveedores son policy_compliant, cuáles fueron excluidos y por qué

---

### 3C — Sub-tabs dentro de Policy Governance

**Pasos:**
1. Haz clic en "Policy Governance"
2. Alterna entre "Approval Threshold" y "Category & Geo Rules"

**Esperado:**
- **Approval Threshold**: Muestra threshold ID (AT-001..AT-015), cuántas cotizaciones se requieren, quién aprueba, si hay deviation approval
- **Category & Geo Rules**: Reglas aplicadas por categoría (e.g., brand safety review) y por país (e.g., GDPR, data residency)

---

### 3D — Decision & Audit — caso sin escalaciones

**Pasos:**
1. Procesa un request `standard` sin conflictos (e.g., REQ-000001 si resulta en `decision_ready`)
2. Haz clic en "Decision & Audit" → "Escalations"

**Esperado:**
- Banner verde "No Escalations Required" con mensaje "All policy rules passed"
- No se muestra ninguna tarjeta de escalación
- KPI "Escalations" en la barra superior muestra `0`

---

### 3D — Decision & Audit — caso con escalaciones

**Pasos:**
1. Procesa un request con escalaciones (e.g., REQ-000004)
2. Haz clic en "Decision & Audit" → "Escalations"

**Esperado:**
- Banner rojo con conteo exacto: e.g., `"2 Blocking · 0 Warnings"`
- Tarjetas por cada escalación: regla (ER-001), trigger (texto), target (Requester Clarification), badge BLOCKING en rojo o WARNING en ámbar
- Countdown timer SLA visible (decrements en tiempo real)

---

## FLOW 4 — Creación de nuevos requests

### 4A — Quick Create (sin datos)

**Pasos:**
1. En Command Center, haz clic en **"+ New Request"** (Quick Create)

**Esperado:**
- Se crea un nuevo caso `REQ-000XXX` con valores por defecto
- Scenario: `standard`, Status: `decision_ready`, Category: `General Services`, Country: `DE`, Budget: `50,000 EUR`
- La lista en Command Center se actualiza con el nuevo caso al inicio
- Navegas automáticamente a Pipeline View mostrando el nuevo caso
- Si el backend está online: el request se persiste en PostgreSQL via `POST /requests` (fire-and-forget — no bloquea la UI)

---

### 4B — Crear request con datos específicos (desde Pipeline View)

**Pasos:**
1. Navega a **Pipeline** (sidebar)
2. Haz clic en **"+ New Request"**
3. Rellena el formulario:
   - Scenario: `threshold`
   - Category: `Laptops`
   - Country: `CH`
   - Budget: `600000`
   - Currency: `CHF`
   - Quantity: `200`
   - Required by: `2026-12-31`
   - Request text: `Need 200 laptops for Zurich office`
4. Confirma

**Esperado:**
- Nuevo caso creado con status `escalation_required` (threshold scenario → AT-004 o AT-005)
- Confidence ~58%
- En FlowDetail, los datos de interpretación reflejan exactamente los valores ingresados
- El escalation branch aparece si el presupuesto supera el threshold
- Si el backend está online: verifica con `GET /requests` (Swagger) que el nuevo ID aparece en el listado — fue guardado en PostgreSQL

---

### 4C — Validaciones del formulario

**Pasos:**
1. Intenta crear un request con Budget = 0 o Quantity = 0

**Esperado:**
- Se usan valores por defecto (50,000 / 100) en lugar de 0 — no hay crasheo
- Los issues de validación V-001 / V-002 aparecen en Request Intelligence

---

## FLOW 5 — Pipeline View

### 5A — Filtrar por status

**Pasos:**
1. Navega a **Pipeline** (sidebar)
2. Observa las columnas: `Decision Ready`, `Escalation Required`, `Awaiting Clarification`, `Cannot Proceed`

**Esperado:**
- Cada caso aparece en la columna correspondiente a su `status`
- Los colores de los badges coinciden con los del Command Center
- `decision_ready` → verde, `escalation_required` → ámbar, `awaiting_clarification` → azul, `cannot_proceed` → rojo

---

### 5B — Abrir un caso desde Pipeline

**Pasos:**
1. Haz clic en cualquier caso en Pipeline View
2. Observa la selección
3. Haz clic en **"View Flow"** para ese caso

**Esperado:**
- El caso queda resaltado (selected state)
- Al hacer clic en "View Flow", navega a FlowDetail e inicia el streaming si el backend está online

---

## FLOW 6 — Supplier Hub

### 6A — Ver tabla de proveedores (Live Mode)

**Pasos:**
1. Haz clic en el ícono de proveedores en el sidebar (camión/warehouse)

**Esperado con backend online:**
- Spinner breve mientras carga datos de `GET /suppliers`
- Tabla con los ~151 proveedores reales del dataset (PostgreSQL)
- Columnas: nombre, categoría, regiones de servicio, scores (quality/risk/esg), preferred/restricted
- Filtro por categoría L1/L2 y por país funcional
- En Demo Mode: tabla carga instantáneamente desde el CSV local (datos reducidos)

---

## FLOW 7 — Policy Hub

### 7A — Ver reglas de política (Live Mode)

**Pasos:**
1. Haz clic en el ícono de políticas en el sidebar (escudo)

**Esperado con backend online:**
- Tabla de umbrales de aprobación AT-001..AT-015 (EUR / CHF / USD) — datos reales de `GET /policies/thresholds`
- Reglas de escalación ER-001..ER-008 con sus triggers y targets — datos reales de `GET /policies/escalation-rules`
- Categorías y reglas geográficas (desde `data/policies.json` — no hay endpoint para esto aún)
- Preferred/Restricted suppliers (desde `data/policies.json`)
- En Demo Mode: todos los datos desde `policies.json` local

---

## FLOW 8 — Casos edge y errores

### 8A — Backend cae durante streaming

**Simulación:**
1. Inicia un streaming de cualquier caso
2. Mientras está en progreso (durante la Fase 1, los ~20s), desconecta internet

**Esperado:**
- Toast ámbar: `"Agent error: [mensaje de red]. Showing demo data."`
- `liveStageStatuses` se limpia → FlowDetail vuelve a mostrar los colores derivados del `case.status`
- La app no crashea; el usuario puede seguir navegando con datos mock

---

### 8B — Request ID inexistente

**Simulación (via Swagger UI):**
1. Abre `https://chainiq-api-afeaebfyc9b9e2eu.canadacentral-01.azurewebsites.net/docs`
2. Llama a `POST /process/stream` con `{ "request_id": "REQ-999999" }`

**Esperado del backend:**
- Responde con evento SSE `{ "stage": "error", "message": "..." }` o HTTP 400
- En el frontend: toast ámbar + fallback a demo data

---

### 8C — Navegar back durante streaming

**Pasos:**
1. Inicia streaming en cualquier caso
2. Mientras está en Fase 1, haz clic en el botón **"← Back"** en CaseBanner

**Esperado:**
- Navegas de vuelta a Command Center
- El stream se aborta (cleanup via `AbortController`)
- No hay leaks de estado ni toasts inesperados al volver

---

### 8D — Abrir dos casos en secuencia rápida

**Pasos:**
1. Haz clic en `REQ-000001` → inicia streaming
2. Sin esperar a que termine, haz clic en `REQ-000002`

**Esperado:**
- El stream de `REQ-000001` se cancela (`streamCleanupRef.current?.()`)
- El stream de `REQ-000002` arranca inmediatamente
- Los `liveStageStatuses` muestran el progreso de `REQ-000002` solamente
- No hay mezcla de datos entre los dos requests

---

## FLOW 9 — Color Legend del Control Tower

Referencia rápida de lo que significa cada color en los nodos:

| Color | Estado | Significado |
|-------|--------|-------------|
| 🟢 Verde sólido | `success` | Etapa completada sin problemas |
| 🟡 Ámbar pulsante | `active` | Etapa en procesamiento ahora mismo |
| 🟡 Ámbar sólido con ⚠ | `warning` | Etapa completada, pero con issues (presupuesto bajo, reglas activadas) |
| 🔴 Rojo sólido con ✗ | `error` | Etapa bloqueada — proveedor restringido, política violada, no puede continuar |
| ⬜ Gris | `pending` | Etapa aún no procesada |

---

## Checklist rápido de regresión

Antes de un demo o despliegue, verificar estos puntos en ~5 minutos:

- [ ] Header muestra "Backend Online" (verde) al cargar
- [ ] Command Center carga casos reales del dataset (hasta 20 IDs del backend)
- [ ] Click en un caso navega inmediatamente a FlowDetail
- [ ] Nodo "Request Intelligence" aparece en ámbar pulsante al abrir
- [ ] Después de ~20s, nodo intelligence pasa a verde + los 3 restantes a ámbar
- [ ] Después de ~5s más, todos los nodos pasan a verde
- [ ] Toast de éxito aparece al final del streaming
- [ ] Request Intelligence muestra texto real del request (`GET /request/{id}`)
- [ ] Click en cada nodo muestra el panel correcto
- [ ] Sub-tabs de Supplier Arena funcionan (Ranking / Pricing / Eligibility)
- [ ] Un caso `standard` sin escalaciones muestra banner verde "No Escalations Required"
- [ ] Un caso `escalation_required` muestra tarjetas de escalación con conteo correcto
- [ ] Quick Create crea un nuevo caso, navega a Pipeline, y persiste en backend (verificar `/requests`)
- [ ] Supplier Hub carga ~151 proveedores reales del backend
- [ ] Policy Hub carga thresholds AT-001..AT-015 y reglas ER-001..ER-008 del backend
- [ ] Demo Mode funciona con internet desconectado (mock data visible en todos los módulos)

---

## Notas para el demo en vivo (START Hack 2026)

1. **Preprocesa 2–3 casos antes del demo** — en Live Mode, la primera llamada al backend puede tardar ~25s. Tener resultados ya cacheados (`backendDecisions`) asegura navegación instantánea.

2. **Requests recomendados para demo:**
   - `REQ-000004` — Docking Stations, scenario contradictory → muestra escalaciones y warning nodes
   - `REQ-000001` — IT PM Services, scenario standard → muestra flujo limpio, todos verdes
   - Cualquier restricted → muestra el hard-block en rojo

3. **Si el backend está frío** (Azure App Service puede dormir tras inactividad), la primera llamada puede tardar hasta 45s. Haz un request de calentamiento vía `/health` antes del demo.

4. **Demo Mode es perfectamente válido para demos** — los datos mock están diseñados para mostrar los 3 escenarios principales (contradictory, standard, missing_info).

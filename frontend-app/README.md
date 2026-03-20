# Frontend - ChainIQ

Aplicacion React + Vite para el flujo de procurement inteligente.

## Stack
- React 19
- TypeScript
- Vite
- Tailwind utility classes
- motion (animaciones)

## Estructura principal
- src/App.tsx: orquestador principal de vistas, estado global y navegacion por modulos.
- src/components/Sidebar.tsx: menu lateral y cambio de modulo.
- src/components/Header.tsx: estado general de la app.
- src/lib/api.ts: cliente HTTP para consumir backend.
- src/types.ts: tipos compartidos de dominio.

## Flujo completo de la app

### 1. Entrada a la aplicacion
1. La app inicia en `SplashScreen` (animacion de marca).
2. Al completar, pasa a `LoginPage`.
3. Si autentica correctamente, entra a `MainApp`.

### 2. Inicializacion de datos
1. `App.tsx` ejecuta `checkHealth()`.
2. Si backend esta online, carga en paralelo:
   - `getRequestsPaginated(...)`
   - `getRequestsSummary()`
3. Se arma el estado inicial de `cases` para poblar dashboard y pipeline.

### 3. Navegacion por modulos
La navegacion se controla con `activeModule` desde `Sidebar` y se renderiza en `App.tsx`:
- `command` -> `CommandCenter`
- `pipeline` -> `PipelineView`
- `flow-detail` -> `FlowDetail`
- `suppliers` -> `SupplierHub`
- `workers` -> `WorkersHub`
- `policies` -> `PolicyHub`
- `communication` -> `CommunicationHub`
- `settings` -> `SettingsHub`

### 4. Flujo de Request Intelligence
1. Usuario abre un request desde dashboard/pipeline.
2. Se intenta leer cache con `getDecisionCache(requestId)`.
3. Si existe cache, se hidrata `FlowDetail` inmediatamente.
4. Si no existe, se ejecuta `streamRequest(...)` (SSE por etapas):
   - intelligence
   - governance
   - sourcing
   - decision
5. Al evento final, se mapea decision a UI con:
   - `sourcingDecisionToFlow(...)`
   - `mapDecisionToStatus(...)`
   - `mapDecisionToConfidence(...)`

### 5. Creacion de nuevo request
1. `handleCreateRequest(...)` crea el objeto local (UX inmediata).
2. Se inserta en estado para feedback instantaneo.
3. En paralelo se persiste por API usando `createRequest(...)`.
4. Backend dispara pipeline asincrono (segun implementacion backend actual).

### 6. Modulo Internal Workers
Archivo principal: `src/components/WorkersHub.tsx`
1. Carga personal interno con `getStaff()`.
2. Carga requests por trabajador con `getStaffRequests(userId)`.
3. Permite asignar/reasignar con `assignRequest(requestId, userId)`.
4. Visualiza KPIs por trabajador: pending, escalated, completed.

### 7. Modulo Policies & Rules
Archivo principal: `src/components/PolicyHub.tsx`
1. Carga reglas/umbrales desde API (fallback local en `data/policies.json`).
2. Tabs funcionales:
   - Approval Thresholds
   - Preferred Suppliers
   - Restricted Suppliers
   - Category Rules
   - Geography Rules
   - Escalation Rules
   - Documentation & Legal
3. Operaciones CRUD para reglas mediante endpoints de policies.
4. Gestion documental integrada con endpoints `/documents/*`.

### 8. Modulo Communication
Archivo principal: `src/components/CommunicationHub.tsx`
1. Lista cuentas conectadas (`/communication/accounts`).
2. Conecta proveedores (`/communication/connect`).
3. Lista chats por cuenta (`/communication/chats`).
4. Carga mensajes (`/communication/chat/{chatId}/messages`).
5. Envia mensajes (`/communication/messages/send`).

## Variables de entorno
Crear `.env` basado en `.env.example`:
- `VITE_API_URL=https://chainiq-crud-api.azurewebsites.net`

## Scripts
- `npm run dev`: entorno local
- `npm run build`: build de produccion
- `npm run preview`: previsualizacion local del build

## Flujo tecnico resumido (alto nivel)
1. UI captura accion.
2. `lib/api.ts` invoca endpoint backend.
3. Respuesta se transforma a modelos de UI.
4. Componentes actualizan estado y renderizan vistas.
5. Toasts/feedback informan exito o error al usuario.

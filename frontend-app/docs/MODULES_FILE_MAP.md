# Mapa de Archivos por Modulo

Este documento resume que archivos participan en estos modulos:
- Internal Workers
- Policies & Rules
- Communication

## 1) Internal Workers

### Frontend (UI y navegacion)
- src/components/WorkersHub.tsx
  - Vista principal del modulo: tabla/listado de trabajadores, detalle por usuario, filtro por status, modal de asignacion.
- src/components/Sidebar.tsx
  - Boton de menu Internal Workers (id: workers).
- src/App.tsx
  - Enrutamiento/render del modulo (case workers -> WorkersHub).
- src/lib/api.ts
  - Cliente HTTP usado por WorkersHub:
    - getStaff()
    - getStaffRequests(userId)
    - assignRequest(requestId, userId)

### Backend (endpoints y logica)
- ../chainiq-azure-functions/src/functions/staff.ts
  - GET /staff
  - PATCH /requests/{requestId}/assign
  - GET /staff/{userId}/requests

### Datos/DB relacionados
- ../migration/add_assigned_to_requests.js
  - Migracion para agregar assigned_to en requests.
- ../migration/create_users_table.js
  - Tabla users usada como base de trabajadores internos.

---

## 2) Policies & Rules

### Frontend (UI y navegacion)
- src/components/PolicyHub.tsx
  - Pantalla completa de politicas, tabs, filtros, CRUD visual y seccion de documentos.
- src/components/Sidebar.tsx
  - Boton de menu Policies & Rules (id: policies).
- src/App.tsx
  - Enrutamiento/render del modulo (case policies -> PolicyHub).
- src/lib/api.ts
  - Cliente HTTP para consumo de reglas/politicas:
    - getPoliciesThresholds()
    - getPoliciesEscalationRules()
    - getPoliciesPreferredSuppliers()
    - getPoliciesRestrictedSuppliers()
    - getPoliciesCategoryRules()
    - getPoliciesGeographyRules()
- data/policies.json
  - Fallback/local seed para politica cuando no hay respuesta remota.

### Backend (endpoints y logica)
- ../chainiq-azure-functions/src/functions/policies.ts
  - GET:
    - /policies/thresholds
    - /policies/escalation-rules
    - /policies/preferred-suppliers
    - /policies/restricted-suppliers
    - /policies/category-rules
    - /policies/geography-rules
  - POST:
    - /policies/thresholds
    - /policies/escalation-rules
    - /policies/category-rules
    - /policies/geography-rules
  - DELETE:
    - /policies/rule/{ruleId}
- ../chainiq-azure-functions/src/functions/documents.ts
  - Endpoints usados por la pestaña Documentation & Legal en PolicyHub:
    - POST /documents/upload
    - GET /documents
    - DELETE /documents/{documentId}
    - POST /documents/query
    - GET /documents/{documentId}/download

---

## 3) Communication

### Frontend (UI y navegacion)
- src/components/CommunicationHub.tsx
  - Vista de proveedores de mensajeria, cuentas conectadas, chats, mensajes y envio.
- src/components/Sidebar.tsx
  - Boton de menu Communication (id: communication).
- src/App.tsx
  - Enrutamiento/render del modulo (case communication -> CommunicationHub).

### Backend (endpoints y logica)
- ../chainiq-azure-functions/src/functions/communication.ts
  - GET:
    - /communication/accounts
    - /communication/chats
    - /communication/messages
    - /communication/chat/{chatId}/messages
  - POST:
    - /communication/connect
    - /communication/messages/send
    - /communication/webhook

---

## 4) Archivo transversal de estilos/utilidades

- src/lib/utils.ts
  - Utilidades compartidas usadas por varios componentes (por ejemplo cn()).

Si agregas un nuevo modulo en Sidebar/App, recuerda actualizar este mapa.
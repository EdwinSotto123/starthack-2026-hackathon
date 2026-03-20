# Backend - ChainIQ (CRUD API + Function-Oriented Layout)

Estructura preparada para repositorio profesional, con el CRUD API completo y una vista organizada por funcion.

## Objetivo de esta estructura
Separar el backend en carpetas por funcion para facilitar:
- ownership por dominio
- revisiones de PR
- trazabilidad de cambios
- futura migracion a microservicios o BFF modular

## Estructura
- `src/functions/*.ts`: codigo fuente REAL y ejecutable del CRUD API (Azure Functions)
- `src/db.ts`: acceso a base de datos
- `src/agents/shared.ts`: utilidades compartidas de agentes
- `functions/<nombre>/index.ts`: mirror por funcion (organizacion visual para repo)
- `migrate.js`: utilitario de migracion
- `host.json`: configuracion host functions
- `package.json`, `tsconfig.json`: build y toolchain

## Donde esta el CRUD API operativo
El backend operativo vive en:
- `src/functions/agentDecision.ts`
- `src/functions/agentIntel.ts`
- `src/functions/agentPolicy.ts`
- `src/functions/agentProcess.ts`
- `src/functions/agentResults.ts`
- `src/functions/agentSuppliers.ts`
- `src/functions/auth.ts`
- `src/functions/communication.ts`
- `src/functions/documents.ts`
- `src/functions/policies.ts`
- `src/functions/requests.ts`
- `src/functions/staff.ts`
- `src/functions/suppliers.ts`

La carpeta `functions/` se mantiene como estructura de presentacion (una carpeta por funcion) para facilitar lectura y future refactor.

## Funciones incluidas
- agentDecision
- agentIntel
- agentPolicy
- agentProcess
- agentResults
- agentSuppliers
- auth
- communication
- documents
- policies
- requests
- staff
- suppliers

## Dominios funcionales
- Agentes IA: `agent*`
- Auth: `auth`
- Procurement core: `requests`, `suppliers`, `policies`
- Workforce: `staff`
- Document intelligence: `documents`
- Omnichannel communication: `communication`

## Convencion recomendada
Para cada carpeta `functions/<name>/`:
1. `index.ts`: handler HTTP
2. `service.ts`: logica de negocio
3. `schema.ts`: validacion de payloads
4. `repository.ts`: queries SQL

Esta separacion aun no se aplica en todos los modulos, pero la estructura actual ya deja el camino listo.

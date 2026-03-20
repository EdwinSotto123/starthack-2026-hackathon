# ChainIQ - Audit-Ready AI Procurement Platform

ChainIQ turns fragmented sourcing requests into structured, compliant, and explainable procurement decisions.

Built for enterprise teams, the platform combines deterministic data operations with AI reasoning, policy enforcement, document intelligence (RAG), and omnichannel communication automation.

## Why this project matters

Procurement teams often lose time across disconnected tools: email threads, supplier spreadsheets, policy PDFs, and manual approval workflows.

ChainIQ centralizes that workflow into one system where teams can:

- Analyze requests from natural language
- Enforce policy in real time
- Compare suppliers with transparent scoring
- Produce audit trails automatically
- Trigger outbound communication through connected channels

## Core capabilities

- Request Intelligence
   - Converts free-text requests into structured procurement variables.
- Policy Governance
   - Applies thresholds, geography constraints, preferred/restricted suppliers, and escalation rules.
- Supplier Arena
   - Builds ranked shortlists using pricing, lead times, quality/risk/ESG, and historical outcomes.
- Decision and Audit
   - Generates explainable recommendations with full traceability.
- Internal Workers Operations
   - Assigns and tracks requests across internal staff by status.
- Policies and Rules Console
   - Manages governance logic through operational UI workflows.
- Documents RAG
   - Uploads and indexes procurement documents, then answers context-aware questions.
- Communication Automation (Unipile)
   - Connects channels, reads conversations, and sends messages through unified APIs.

## Architecture at a glance

### Frontend

- React + TypeScript + Vite
- Modular UX for Dashboard, Pipeline, Flow Detail, Suppliers, Workers, Policies, and Communication

### Backend

- Azure Functions (Node.js/TypeScript)
- HTTP function endpoints grouped by domain
- PostgreSQL for operational and analytical procurement data

### AI pipeline

Four-stage agent orchestration:

1. Request Intelligence
2. Policy Governance
3. Supplier Arena
4. Decision and Audit

Results are persisted for reuse and traceability.

### RAG stack

- Azure Blob Storage for source files
- Azure AI Search for indexing/retrieval
- Query endpoint for grounded responses

### Communication stack

- Unipile integration for account connection, chats, message retrieval, outbound sends, and webhook events

## Azure Functions usage

The backend is implemented as domain-specific HTTP functions:

- Agents: `agentIntel`, `agentPolicy`, `agentSuppliers`, `agentDecision`, `agentProcess`, `agentResults*`
- CRUD domains: `requests`, `suppliers`, `policies`, `staff`, `auth`
- Document intelligence: `documents/*`
- Communication automation: `communication/*`

Two backend representations are included:

- Executable consolidated source: `Backend/src/functions/*.ts`
- Professional split structure: `Backend/function-crud-api/professional-azure-functions/`

## Repository structure

```text
start-global-2026-frontend-v2/
├── Frontend/                        # Clean frontend package
├── Backend/                         # Professionalized backend package
├── src/                             # Active frontend app source
├── chainiq-azure-functions/         # Original backend workspace
├── docs/                            # Technical documentation
└── data/                            # Support datasets
```

## Key API surface

- Requests
   - `GET /requests`
   - `GET /request/{requestId}`
   - `POST /requests`
   - `PUT/PATCH /requests/{requestId}`
   - `DELETE /requests/{requestId}`

- Policies
   - `GET/POST /policies/thresholds`
   - `GET/POST /policies/category-rules`
   - `GET/POST /policies/geography-rules`
   - `GET/POST /policies/escalation-rules`
   - `DELETE /policies/rule/{ruleId}`

- Staff
   - `GET /staff`
   - `GET /staff/{userId}/requests`
   - `PATCH /requests/{requestId}/assign`

- Documents and RAG
   - `POST /documents/upload`
   - `GET /documents`
   - `DELETE /documents/{documentId}`
   - `POST /documents/query`
   - `GET /documents/{documentId}/download`

- Communication (Unipile)
   - `GET /communication/accounts`
   - `GET /communication/chats`
   - `GET /communication/chat/{chatId}/messages`
   - `POST /communication/connect`
   - `POST /communication/messages/send`
   - `POST /communication/webhook`

## Local setup

### Frontend

```bash
cd Frontend
npm install
npm run dev
```

Recommended environment variable:

```env
VITE_API_URL=https://chainiq-crud-api.azurewebsites.net
```

### Backend (Azure Functions)

```bash
cd Backend
npm install
npm run build
```

Create `local.settings.json` from `local.settings.example.json` and set:

- `DATABASE_URL`
- `AZURE_STORAGE_CONNECTION_STRING`
- `AZURE_SEARCH_ENDPOINT`
- `AZURE_SEARCH_KEY`
- `AZURE_OPENAI_ENDPOINT`
- `AZURE_OPENAI_KEY`
- `AGENT_MODEL`
- Unipile credentials/settings

## End-to-end operational flow

1. A user creates or selects a procurement request.
2. Backend validation and the agent pipeline are executed.
3. Policies and supplier scoring are applied.
4. The system returns a recommendation with audit evidence.
5. Internal workers can assign, escalate, and track execution.
6. Communication workflows can be triggered via Unipile.
7. Uploaded documents are queried through RAG to support decisions.

## Project status

- Production-ready modular architecture
- Domain-scalable backend layout
- Audit-focused decision output with deterministic + AI hybrid processing

## Additional documentation

- `docs/BACKEND_ARCHITECTURE.md`
- `docs/BACKEND_STREAMING.md`
- `docs/FRONTEND_ARCHITECTURE.md`

# Arquitectura — ChainIQ Audit-Ready Sourcing Agent

## Tabla de Contenidos

- [Descripción General](#descripción-general)
- [Stack Tecnológico](#stack-tecnológico)
- [Variables de Entorno](#variables-de-entorno)
- [Estructura de Carpetas](#estructura-de-carpetas)
- [Arquitectura en Capas](#arquitectura-en-capas)
- [Datasets y Carga de Datos](#datasets-y-carga-de-datos)
- [Motor de Herramientas (Tools)](#motor-de-herramientas-tools)
- [Agente Gemini (Function Calling Loop)](#agente-gemini-function-calling-loop)
- [Reglas de Escalación](#reglas-de-escalación)
- [Output Estructurado](#output-estructurado)
- [Interfaz de Usuario (Streamlit)](#interfaz-de-usuario-streamlit)
- [REST API (FastAPI)](#rest-api-fastapi)
- [Streaming SSE (POST /process/stream)](#streaming-sse-post-processstream)
- [Comandos Disponibles](#comandos-disponibles)

---

## Descripción General

**ChainIQ Sourcing Agent** es un prototipo de agente autónomo de procurement que convierte solicitudes de compra en texto libre en decisiones estructuradas, auditables y conformes con la política interna de la organización.

El sistema combina:
- **Gemini 2.5 Flash** (Google AI Studio) para razonamiento, extracción de información y explicación en lenguaje natural (incluyendo solicitudes multilingüe)
- **Python determinístico** para todas las consultas de datos y cálculos de precios — garantizando exactitud numérica sin alucinar
- **Streamlit** como interfaz de demostración con visualización de resultados en tiempo real

### URL de acceso

| Entorno | Servicio | URL |
|---|---|---|
| Desarrollo local | Streamlit UI | `http://localhost:8501` |
| Desarrollo local | REST API | `http://localhost:8000` |
| Desarrollo local | Swagger UI | `http://localhost:8000/docs` |
| Azure (producción) | REST API | `https://chainiq-api-afeaebfyc9b9e2eu.canadacentral-01.azurewebsites.net` |
| Azure (producción) | Swagger UI | `https://chainiq-api-afeaebfyc9b9e2eu.canadacentral-01.azurewebsites.net/docs` |

---

## Stack Tecnológico

| Paquete | Versión | Uso |
|---|---|---|
| **google-genai** | ≥1.0.0 | SDK oficial de Gemini — function calling, streaming |
| **streamlit** | ≥1.35.0 | UI de demostración — visualización de resultados |
| **fastapi** | ≥0.111.0 | REST API — endpoints para frontend e integración externa |
| **uvicorn** | ≥0.29.0 | Servidor ASGI para FastAPI |
| **pandas** | ≥2.0.0 | DataFrames en memoria para el motor de tools del agente |
| **sqlalchemy** | ≥2.0.0 | ORM para PostgreSQL — modelos, queries, sesiones |
| **psycopg2** | ≥2.9.0 | Driver PostgreSQL para SQLAlchemy |
| **python-dotenv** | ≥1.0.0 | Carga de variables de entorno desde `.env` |

**Modelo LLM:** `gemini-2.5-flash`
**API:** Google AI Studio (`aistudio.google.com`)
**Base de datos:** PostgreSQL 15 — GCP Cloud SQL (`136.111.213.229:5432`)

---

## Variables de Entorno

Crear un archivo `.env` en la raíz del proyecto (ver `.env.example`):

```env
GEMINI_API_KEY=your_google_ai_studio_api_key_here
DATABASE_URL=postgresql://postgres:StartHack2026!@136.111.213.229:5432/postgres
```

La API key también puede ingresarse directamente en la barra lateral de la UI de Streamlit (no persiste entre sesiones).

---

## Estructura de Carpetas

```
ChainIQ-START-Hack-2026-/
│
├── app.py                          # Punto de entrada — UI Streamlit
├── api.py                          # REST API — FastAPI
├── requirements.txt                # Dependencias Python
├── .env                            # API keys + DATABASE_URL (no commitear)
├── .env.example                    # Plantilla de variables de entorno
│
├── agent/
│   ├── __init__.py
│   ├── data_loader.py              # Carga todos los datasets desde PostgreSQL al startup
│   ├── tools.py                    # Funciones de herramienta + declaraciones Gemini
│   └── agent.py                    # Loop de agente con function calling de Gemini
│
├── db/
│   ├── __init__.py
│   ├── models.py                   # SQLAlchemy ORM — 14 modelos / tablas
│   ├── schema.sql                  # DDL de referencia
│   ├── seed_00_truncate.py         # Limpia todas las tablas
│   ├── seed_01_schema.py           # Crea tablas (CREATE TABLE IF NOT EXISTS)
│   ├── seed_02_categories.py       # Pobla categories (30 filas)
│   ├── seed_03_suppliers.py        # Pobla suppliers + supplier_categories + service_regions
│   ├── seed_04_pricing.py          # Pobla pricing (599 filas)
│   ├── seed_05_requests.py         # Pobla requests + request_delivery_countries
│   ├── seed_06_historical_awards.py# Pobla historical_awards (590 filas)
│   └── seed_07_policies.py         # Pobla todas las tablas de políticas
│
├── data/                           # Archivos fuente usados solo para el seed inicial
│   ├── requests.json
│   ├── suppliers.csv
│   ├── pricing.csv
│   ├── categories.csv
│   ├── policies.json
│   └── historical_awards.csv
│
├── examples/
│   ├── example_request.json
│   └── example_output.json
│
└── docs/
    ├── BACKEND_ARCHITECTURE.md     # Este archivo
    └── BACKEND_STREAMING.md        # Detalle del protocolo SSE
```

---

## Arquitectura en Capas

```
Usuario / Streamlit UI (app.py)
         │
         │  request_input (dict | free text)
         ▼
┌─────────────────────────────────────────────────────────────┐
│                    agent.process_request()                   │
│                                                             │
│  1. Construye mensaje inicial → Gemini 2.5 Flash            │
│  2. Gemini responde con function_calls                       │
│  3. Python ejecuta tools determinísticos                     │
│  4. Resultados de tools → de vuelta a Gemini                 │
│  5. Repite hasta que Gemini NO llama más herramientas        │
│  6. Extrae JSON final del texto de respuesta                 │
└─────────────────────────────────────────────────────────────┘
         │
         │  dict (JSON estructurado)
         ▼
┌─────────────────────────────────────────────────────────────┐
│              Visualización en Streamlit                      │
│  Tab Summary | Validation | Suppliers | Policy |            │
│  Escalations | Audit Trail                                   │
└─────────────────────────────────────────────────────────────┘
```

### Responsabilidades por capa

| Capa | Archivo | Responsabilidad |
|---|---|---|
| **UI** | `app.py` | Selección de request, disparo del agente, visualización de resultados |
| **API** | `api.py` | REST endpoints — FastAPI con ORM SQLAlchemy |
| **Agente** | `agent/agent.py` | Orquestación del loop de function calling con Gemini |
| **Tools** | `agent/tools.py` | Consultas determinísticas a DataFrames en memoria (sin LLM) |
| **Data** | `agent/data_loader.py` | Carga desde PostgreSQL al startup — expone DataFrames y dicts |
| **ORM** | `db/models.py` | 14 modelos SQLAlchemy — mapean la BD relacional |
| **LLM** | Gemini 2.5 Flash | NLP, razonamiento, multilingüe, explicación de decisiones |

---

## Base de Datos (PostgreSQL)

La BD corre en GCP Cloud SQL (`136.111.213.229:5432`). Tiene 14 tablas mapeadas con SQLAlchemy ORM en `db/models.py`.

### Tablas y volumen

| Tabla | Filas | Descripción |
|---|---|---|
| `categories` | 30 | Taxonomía L1/L2 |
| `suppliers` | 40 | Datos maestros de proveedor |
| `supplier_categories` | 151 | Proveedor × categoría (scores, flags) |
| `supplier_service_regions` | 376 | Países donde opera cada proveedor |
| `pricing` | 599 | Tiers de precio por supplier/categoría/región |
| `requests` | 304+ | Solicitudes de compra |
| `request_delivery_countries` | 416+ | Países de entrega por request |
| `historical_awards` | 590 | Decisiones históricas de sourcing |
| `approval_thresholds` | 15 | Umbrales AT-001..AT-015 (EUR/CHF/USD) |
| `policy_preferred_suppliers` | 61 | Proveedores preferidos por política |
| `policy_restricted_suppliers` | 5 | Proveedores restringidos por política |
| `category_rules` | 10 | Reglas CR-XXX por categoría |
| `geography_rules` | 8 | Reglas GR-XXX por país |
| `escalation_rules` | 8 | Reglas ER-001..ER-008 |
| `sourcing_decisions` | crece | Caché de `SourcingDecision` por `request_id` (JSONB) |

### Scripts de seed (orden obligatorio)

```bash
python db/seed_00_truncate.py       # Limpia todas las tablas
python db/seed_01_schema.py         # Crea tablas
python db/seed_02_categories.py
python db/seed_03_suppliers.py
python db/seed_04_pricing.py
python db/seed_05_requests.py
python db/seed_06_historical_awards.py
python db/seed_07_policies.py
```

---

## Datasets y Carga de Datos

El módulo `data_loader.py` carga todos los datos **una sola vez al importarse** (singleton de Python) usando el ORM SQLAlchemy, y los expone como DataFrames y dicts para que `tools.py` no necesite cambios:

```python
suppliers         # pd.DataFrame — JOIN supplier_categories + suppliers + service_regions
pricing           # pd.DataFrame — tabla pricing completa
categories        # pd.DataFrame — taxonomía de categorías
historical_awards # pd.DataFrame — JOIN historical_awards + suppliers (para supplier_name)
requests_by_id    # dict[str, dict] — solicitudes con delivery_countries como lista
approval_thresholds        # list[dict] — AT-001..AT-015
preferred_suppliers_list   # list[dict] — proveedores preferidos por política
restricted_suppliers_list  # list[dict] — proveedores restringidos por política
category_rules             # list[dict] — reglas CR-XXX
geography_rules            # list[dict] — reglas GR-XXX
escalation_rules           # list[dict] — reglas ER-001..ER-008
```

> Los nuevos requests guardados vía `POST /requests` se añaden inmediatamente a `requests_by_id` en memoria, sin necesidad de reiniciar el servidor.

### Mapas de región

```python
COUNTRY_TO_REGION = {
    "DE": "EU", "FR": "EU", "NL": "EU", ..., "CH": "CH",
    "US": "Americas", "CA": "Americas", "BR": "Americas", "MX": "Americas",
    "SG": "APAC", "AU": "APAC", "IN": "APAC", "JP": "APAC",
    "UAE": "MEA", "ZA": "MEA",
}
```

---

## Motor de Herramientas (Tools)

Definidas en `agent/tools.py`. Todas retornan JSON string (requerido por Gemini function calling).

### Herramientas disponibles

| Herramienta | Descripción | Parámetros clave |
|---|---|---|
| `get_suppliers` | Filtra proveedores por categoría y país de entrega. Enriquece con preferred/restricted de `policies.json` | `category_l1`, `category_l2`, `delivery_country` |
| `get_pricing` | Calcula el tier de precio correcto para un proveedor y cantidad. Retorna precio estándar y expedited | `supplier_id`, `category_l2`, `quantity`, `delivery_country` |
| `get_approval_threshold` | Determina tier de aprobación, número de cotizaciones requeridas y aprobadores | `currency`, `amount` |
| `get_category_rules` | Reglas específicas de categoría (revisión de seguridad, CV review, brand safety, etc.) | `category_l1`, `category_l2` |
| `get_geography_rules` | Reglas regulatorias por país (residencia de datos, LGPD, GDPR, etc.) | `countries` (lista) |
| `get_historical_awards` | Decisiones históricas de sourcing como precedente contextual | `category_l2`, `country`, `limit` |
| `evaluate_escalations` | **Motor de escalaciones determinístico** — Gemini pasa los hechos del análisis, Python aplica cada regla ER y retorna la lista exacta. Llamada obligatoria como último paso. | `budget_is_null`, `preferred_supplier_is_restricted`, `contract_value`, `compliant_suppliers_count`, etc. |
| `get_request` | Obtiene una solicitud del dataset por su ID | `request_id` |

### Lógica clave en tools

**`get_suppliers`:**
- Filtra por `category_l1` + `category_l2`
- Verifica que `delivery_country` esté en `service_regions` (campo semicolon-delimited)
- Cross-referencia `policies.json` para preferred y restricted — el flag `is_restricted` en suppliers.csv NO es definitivo
- Maneja restricciones condicionales por país y por umbral de valor

**`get_pricing`:**
- Mapea `delivery_country` → `region` → `pricing_region` (CH usa región EU para pricing)
- Selecciona tier por `min_quantity ≤ quantity ≤ max_quantity`
- Si la cantidad supera el máximo tier, usa el tier más alto disponible
- Precio expedited = precio estándar × 1.08 si no está en la data

**`get_approval_threshold`:**
- Soporta EUR, CHF y USD (con fields ligeramente distintos en policies.json)
- Normaliza ambos formatos (`min_amount`/`max_amount` y `min_value`/`max_value`)

---

## Agente Gemini (Two-Phase Design)

> **Por qué dos fases:** Gemini no permite usar `tools` (function calling) y `response_schema` (structured output) en la misma llamada. El diseño de dos fases aprovecha ambas capacidades secuencialmente.

**Modo bloqueante (`process_request`):**
```
process_request(request_input, api_key)
        │
        ▼
┌──────────────────────────────────────────────────────┐
│  FASE 1 — _run_phase1()  (Function Calling Loop)     │
│                                                      │
│  temperature=0.1, tools=gemini_tools                 │
│  (sin response_schema)                               │
│                                                      │
│  Loop:                                               │
│    generate_content() →                              │
│    ├── function_calls? → ejecuta tools → loop        │
│    └── no function_calls? → extrae texto análisis    │
│                                                      │
│  Retorna: string con análisis completo               │
└──────────────────┬───────────────────────────────────┘
                   │  analysis (texto)
                   ▼
┌──────────────────────────────────────────────────────┐
│  FASE 2 — _run_phase2()  (Structured Output)         │
│                                                      │
│  temperature=0.0, response_mime_type="application/json"│
│  response_schema=SourcingDecision  (TypedDict)       │
│  (sin tools)                                         │
│                                                      │
│  Convierte el análisis al schema validado            │
│  Retorna: SourcingDecision dict (JSON garantizado)   │
└──────────────────┬───────────────────────────────────┘
                   │  dict
                   ▼
              return result
```

**Modo streaming (`process_request_streaming`):**
```
process_request_streaming(request_input, api_key)  ← async generator
        │
        ├─ yield {"stage": "intelligence", "status": "active"}
        │
        ▼
┌──────────────────────────────────────────────────────┐
│  FASE 1 — asyncio.to_thread(_run_phase1, ...)        │
│  (no bloquea el event loop — ~15–25s)                │
└──────────────────┬───────────────────────────────────┘
        │
        ├─ yield {"stage": "intelligence", "status": "complete"}
        ├─ yield {"stage": "governance",   "status": "active"}
        ├─ yield {"stage": "sourcing",     "status": "active"}
        ├─ yield {"stage": "decision",     "status": "active"}
        │
        ▼
┌──────────────────────────────────────────────────────┐
│  FASE 2 — asyncio.to_thread(_run_phase2, ...)        │
│  (no bloquea el event loop — ~5s)                    │
└──────────────────┬───────────────────────────────────┘
        │
        ├─ yield {"stage": "governance", "status": "complete", "data": {policy_evaluation}}
        ├─ yield {"stage": "sourcing",   "status": "complete", "data": {supplier_shortlist, ...}}
        ├─ yield {"stage": "decision",   "status": "complete", "data": {escalations, ...}}
        └─ yield {"stage": "final",      "status": "complete", "data": <SourcingDecision>}
```

### Fase 1 — Recolección de datos (Function Calling)

- **Temperature = 0.1** — razonamiento consistente
- El agente sigue **8 pasos obligatorios**: parse → suppliers → pricing → threshold → category rules → geography rules → historical awards → **evaluate_escalations** (último, siempre)
- Puede hacer N llamadas a herramientas en cualquier orden hasta tener toda la información
- Produce un análisis en texto libre estructurado en **3 partes**:

```
PART 1 — RAW DATA TABLE
  Para cada supplier (copia valores exactos sin interpretar):
  SUPPLIER: <id> | <name> | quality=<int> | risk=<int> | esg=<int> | capacity=<int>
  PRICING:  unit=<float> | total=<float> | exp_unit=<float> | exp_total=<float> | std_lead=<int> | exp_lead=<int>

PART 2 — ANALYSIS
  - Validation issues (info faltante, contradictions, policy conflicts, gap de budget)
  - Qué suppliers son compliant y por qué se excluyen otros
  - Recomendación final con reasoning

PART 3 — ESCALATIONS (verbatim de evaluate_escalations())
  Una línea por escalación:
  ESCALATION: escalation_id=ESC-001 | rule=ER-001 | trigger=<texto> | escalate_to=<target> | blocking=true
  Si no hay escalaciones: ESCALATION: none
```

> **Por qué PART 1 y PART 3 explícitas:** Fase 2 lee valores directamente de estas secciones en lugar de parsear texto narrativo — evita que se intercambien campos como `rule` y `trigger`, o que se usen valores aproximados en vez de exactos.

### Fase 2 — Structured Output (response_schema)

- **Temperature = 0.0** — formateo 100% determinístico
- Usa `response_schema=SourcingDecision` — TypedDict que define el schema completo
- Gemini garantiza que el output respete exactamente la estructura, tipos y campos
- No puede producir JSON inválido ni olvidar campos — la API lo valida

### TypedDict Schema (SourcingDecision)

Definido en `agent/agent.py`, compuesto por clases TypedDict anidadas:

```python
class SourcingDecision(TypedDict):
    request_id: str
    processed_at: str
    request_interpretation: RequestInterpretation  # categoría, qty, budget, países...
    validation: Validation                          # completeness + issues[]
    policy_evaluation: PolicyEvaluation            # threshold + preferred supplier + rules
    supplier_shortlist: list[SupplierInShortlist]  # ranking con precios y scores
    suppliers_excluded: list[ExcludedSupplier]     # excluidos con razón
    escalations: list[Escalation]                  # ER-001..ER-008 con blocking flag
    recommendation: Recommendation                 # proceed | cannot_proceed | conditions
    audit_trail: AuditTrail                        # políticas chequeadas, fuentes usadas
```

### System Prompts

| Prompt | Fase | Propósito |
|---|---|---|
| `PHASE1_SYSTEM` | 1 | Instruye al agente a usar herramientas en orden y registrar valores exactos de cada tool (scores, precios, lead times) en el análisis |
| `PHASE2_SYSTEM` | 2 | Instruye al formateador con reglas estrictas por campo para garantizar datos correctos en el output |

#### Reglas críticas de formato que enforcea PHASE2_SYSTEM

| Campo | Regla |
|---|---|
| `category_l1` | Solo: `"IT"`, `"Facilities"`, `"Professional Services"`, `"Marketing"` |
| `delivery_countries` | Códigos ISO 2 letras únicamente: `["DE"]`, nunca `["Germany"]` |
| `original_language` | Código ISO 639-1: `"en"`, `"de"`, `"fr"`, `"es"`, `"pt"`, `"ja"` |
| `quality_score` / `risk_score` / `esg_score` | Valor entero EXACTO del resultado de `get_suppliers` — nunca 0 por defecto |
| `capacity_per_month` | Entero EXACTO de `get_suppliers` — null solo si el tool retornó null |
| `escalation.rule` | Solo IDs: `"ER-001"` … `"ER-008"` — leído de PART 3, nunca texto descriptivo |
| `escalation.trigger` | Texto descriptivo del trigger — leído de PART 3, campo separado de `rule` |
| `expedited_unit_price` / `expedited_total_price` | `Optional[float]` — NUNCA `0.0`, usar `null` si no hay dato |
| `standard_lead_time_days` | Siempre ≥ `expedited_lead_time_days` — leído de `std_lead=` en PART 1 |
| `data_sources_used` | Nombres de archivo exactos: `"suppliers.csv"`, `"pricing.csv"`, etc. |
| `policies_checked` | IDs exactos: `AT-001..AT-005`, `ER-001..ER-008`, `GR-XXX` |

---

## Reglas de Escalación

| Regla | Trigger | Destino |
|---|---|---|
| ER-001 | Budget o quantity nulos/insuficientes | Requester Clarification |
| ER-002 | Proveedor preferido está restringido | Procurement Manager |
| ER-003 | Valor supera umbral de tier elevado | Head of Strategic Sourcing |
| ER-004 | No se encontró proveedor conforme | Head of Category |
| ER-005 | Restricción de residencia de datos no satisfecha | Security and Compliance Review |
| ER-006 | Cantidad supera capacidad mensual del proveedor | Sourcing Excellence Lead |
| ER-007 | Riesgo de brand safety en Marketing | Marketing Governance Lead |
| ER-008 | Proveedor no registrado/sancionado en país de entrega | Regional Compliance Lead |

---

## Output Estructurado

El agente produce un JSON con las siguientes secciones (ver `examples/example_output.json` para un ejemplo completo):

```json
{
  "request_id": "REQ-000004",
  "processed_at": "2026-03-18T...",

  "request_interpretation": {
    "category_l1": "IT", "category_l2": "Docking Stations",
    "quantity": 240, "budget_amount": 25199.55, "currency": "EUR",
    "delivery_countries": ["DE"], "days_until_required": 6,
    "preferred_supplier_stated": "Dell Enterprise Europe",
    "original_language": "en", "translated_summary": null
  },

  "validation": {
    "completeness": "fail",
    "issues_detected": [{ "issue_id": "V-001", "severity": "critical", ... }]
  },

  "policy_evaluation": {
    "approval_threshold": { "threshold_id": "AT-002", "quotes_required": 2, ... },
    "preferred_supplier": { "status": "eligible", "is_restricted": false, ... },
    "category_rules_applied": [],
    "geography_rules_applied": []
  },

  "supplier_shortlist": [
    { "rank": 1, "supplier_name": "Bechtle Workplace Solutions",
      "total_price": 35712.00, "policy_compliant": true, ... }
  ],

  "suppliers_excluded": [{ "supplier_id": "SUP-0008", "reason": "..." }],

  "escalations": [
    { "escalation_id": "ESC-001", "rule": "ER-001", "blocking": true,
      "escalate_to": "Requester Clarification", "trigger": "..." }
  ],

  "recommendation": {
    "status": "cannot_proceed",
    "reason": "...",
    "recommended_supplier": "Bechtle Workplace Solutions"
  },

  "audit_trail": {
    "policies_checked": ["AT-002", "ER-001"],
    "supplier_ids_evaluated": ["SUP-0001", "SUP-0007"],
    "data_sources_used": ["requests.json", "suppliers.csv", "pricing.csv", "policies.json"]
  }
}
```

---

## Interfaz de Usuario (Streamlit)

### Estructura de la UI (`app.py`)

```
Sidebar
├── API Key input (Gemini)
├── Input mode toggle
│   ├── "Select from dataset"
│   │   ├── Filter by scenario_tag
│   │   └── Dropdown de 304 requests
│   └── "Free text request"
│       └── Text area libre
└── Request preview + raw JSON

Main Panel
├── Request banner (texto + metadatos)
├── [⚡ Process Request] button
└── Resultado (6 tabs):
    ├── 📊 Summary — recomendación + métricas clave
    ├── ✅ Validation — issues con severidad visual
    ├── 🏭 Suppliers — tabla comparativa + detalle por card
    ├── ⚖️ Policy — threshold, preferred supplier, reglas
    ├── 🚨 Escalations — blocking (rojo) / non-blocking (amarillo)
    └── 📄 Audit Trail — políticas, fuentes, JSON completo + download
```

### Caching

```python
@st.cache_resource  # data_loader — carga los datasets 1 sola vez
@st.cache_resource  # get_request_list — lista de requests para el dropdown
```

---

## REST API (FastAPI)

Definida en `api.py`. Levanta con `uvicorn api:app --host 0.0.0.0 --port 8000`.
Swagger UI disponible en `/docs` (generado automáticamente por FastAPI).

### Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/health` | Estado del servicio + conteos desde BD |
| `GET` | `/requests` | Lista paginada con campos completos — filtros: `category_l2`, `country`, `scenario`, `page`, `limit` |
| `GET` | `/requests/summary` | KPIs agregados: total, by_scenario, top categorías/países, budget total |
| `GET` | `/request/{id}` | Datos crudos de un request (desde caché en memoria) |
| `GET` | `/request/{id}/decision` | SourcingDecision cacheada — `{found: true, decision}` o `{found: false}` |
| `POST` | `/requests` | Guarda un nuevo request en BD y caché en memoria |
| `GET` | `/historical-awards` | Historial de adjudicaciones — filtros: `supplier_id`, `request_id`, `category_l2`, `country`, `awarded` |
| `GET` | `/categories` | Taxonomía L1/L2 agrupada para dropdowns |
| `GET` | `/suppliers` | Lista paginada — filtros: `category_l2`, `country`, `preferred`, `restricted`, `page`, `limit` |
| `GET` | `/suppliers/{id}` | Detalle completo de un proveedor con todas sus categorías |
| `GET` | `/policies/thresholds` | Umbrales de aprobación AT-001..AT-015 |
| `GET` | `/policies/escalation-rules` | Reglas ER-001..ER-008 |
| `GET` | `/policies/preferred-suppliers` | Proveedores preferidos por política (con supplier_name) |
| `GET` | `/policies/restricted-suppliers` | Proveedores restringidos por política (con supplier_name) |
| `GET` | `/policies/category-rules` | Reglas CR-XXX — filtros opcionales: `category_l1`, `category_l2` |
| `GET` | `/policies/geography-rules` | Reglas GR-XXX — filtro opcional: `country` |
| `POST` | `/process` | Procesa request → `SourcingDecision`. Chequea caché primero; guarda resultado al terminar |
| `POST` | `/process/stream` | Streaming SSE. Respuesta instantánea si ya cacheado, 20–30s si no |

---

#### `GET /health`

Estado del servicio y conteo de registros cargados en memoria.

```json
{
  "status": "ok",
  "suppliers_loaded": 151,
  "requests_loaded": 304,
  "pricing_rows": 599
}
```

---

#### `GET /requests`

Lista todos los request IDs disponibles en `requests.json`.

```json
{
  "request_ids": ["REQ-000001", "REQ-000002", "...", "REQ-000304"]
}
```

---

#### `GET /request/{request_id}`

Datos crudos de una solicitud de compra. Devuelve `404` si no existe.

```json
{
  "request_id": "REQ-000005",
  "created_at": "2026-03-27T08:01:00Z",
  "request_channel": "teams",
  "request_language": "de",
  "business_unit": "Data & Analytics",
  "country": "DE",
  "site": "Hamburg",
  "requester_id": "USR-3005",
  "requester_role": "Workplace Lead",
  "submitted_for_id": "USR-8005",
  "category_l1": "IT",
  "category_l2": "Desktop Workstations",
  "title": "High-performance desktop workstation order",
  "request_text": "Need 50 desktop workstations for design and data teams...",
  "currency": "EUR",
  "budget_amount": 120000,
  "quantity": 50,
  "unit_of_measure": "device",
  "required_by_date": "2026-06-03",
  "preferred_supplier_mentioned": null,
  "incumbent_supplier": "Lenovo Commercial EU",
  "contract_type_requested": "purchase",
  "delivery_countries": ["DE"],
  "data_residency_constraint": false,
  "esg_requirement": false,
  "status": "new",
  "scenario_tags": ["standard"]
}
```

---

#### `GET /categories`

Todas las categorías L1/L2 agrupadas. Usar para poblar dropdowns en el frontend.

```json
{
  "categories": {
    "IT": [
      "Laptops", "Smartphones", "Desktop Workstations", "Docking Stations",
      "Monitors", "Rugged Devices", "Managed Cloud Platform Services",
      "Cloud Networking", "Replacement / Break-Fix Pool Devices"
    ],
    "Facilities": [
      "Office Chairs", "Meeting Room Furniture", "Office Supplies"
    ],
    "Professional Services": [
      "IT Project Management Services", "Software Development Services",
      "Cloud Architecture Consulting", "Data Engineering Services"
    ],
    "Marketing": [
      "Content Production Services", "Digital Advertising Services"
    ]
  }
}
```

---

#### `GET /suppliers`

Lista proveedores. Soporta filtros opcionales por query params.

| Query param | Tipo | Ejemplo | Descripción |
|---|---|---|---|
| `category_l2` | string | `Laptops` | Filtrar por subcategoría |
| `country` | string | `DE` | Filtrar por país de servicio (ISO 2 letras) |

**Respuesta:**
```json
{
  "total": 5,
  "suppliers": [
    {
      "supplier_id": "SUP-0001",
      "supplier_name": "Dell Enterprise Europe",
      "category_l1": "IT",
      "category_l2": "Laptops",
      "country_hq": "DE",
      "service_regions": "DE;FR;NL;BE;AT;CH;IT;ES;PL",
      "currency": "EUR",
      "pricing_model": "tiered",
      "quality_score": 87,
      "risk_score": 16,
      "esg_score": 73,
      "preferred_supplier": true,
      "is_restricted": false,
      "restriction_reason": null,
      "contract_status": "active",
      "data_residency_supported": false,
      "capacity_per_month": 18000,
      "notes": null
    }
  ]
}
```

---

#### `GET /suppliers/{supplier_id}`

Detalle de un proveedor por ID (e.g. `SUP-0001`). Devuelve `404` si no existe.

Misma estructura que un elemento de `/suppliers`, sin el wrapper `total`/`suppliers`.

---

#### `GET /policies/thresholds`

Umbrales de aprobación por moneda (EUR, CHF, USD). Definen cuántas cotizaciones se requieren y quién aprueba según el valor del contrato.

```json
{
  "approval_thresholds": [
    {
      "threshold_id": "AT-001",
      "currency": "EUR",
      "min_amount": 0,
      "max_amount": 24999.99,
      "min_supplier_quotes": 1,
      "managed_by": ["business"],
      "deviation_approval_required_from": []
    },
    {
      "threshold_id": "AT-002",
      "currency": "EUR",
      "min_amount": 25000,
      "max_amount": 99999.99,
      "min_supplier_quotes": 2,
      "managed_by": ["business", "procurement"],
      "deviation_approval_required_from": ["Procurement Manager"]
    },
    {
      "threshold_id": "AT-003",
      "currency": "EUR",
      "min_amount": 100000,
      "max_amount": 499999.99,
      "min_supplier_quotes": 3,
      "managed_by": ["procurement"],
      "deviation_approval_required_from": ["Head of Category"]
    },
    {
      "threshold_id": "AT-004",
      "currency": "EUR",
      "min_amount": 500000,
      "max_amount": 4999999.99,
      "min_supplier_quotes": 3,
      "managed_by": ["procurement"],
      "deviation_approval_required_from": ["Head of Strategic Sourcing"]
    },
    {
      "threshold_id": "AT-005",
      "currency": "EUR",
      "min_amount": 5000000,
      "max_amount": 999999999.99,
      "min_supplier_quotes": 3,
      "managed_by": ["procurement"],
      "deviation_approval_required_from": ["CPO"]
    }
  ]
}
```

> El array completo incluye 15 entradas: AT-001..AT-005 (EUR), AT-006..AT-010 (CHF), AT-011..AT-015 (USD).

---

#### `GET /policies/escalation-rules`

Reglas de escalación ER-001..ER-008 con sus triggers y destinos.

```json
{
  "escalation_rules": [
    { "rule_id": "ER-001", "trigger": "missing_required_information",
      "action": "escalate", "escalate_to": "Requester Clarification" },
    { "rule_id": "ER-002", "trigger": "preferred_supplier_restricted",
      "action": "escalate", "escalate_to": "Procurement Manager" },
    { "rule_id": "ER-003", "trigger": "value_exceeds_threshold",
      "action": "escalate", "escalate_to": "Head of Strategic Sourcing" },
    { "rule_id": "ER-004", "trigger": "no_compliant_supplier_found",
      "action": "escalate", "escalate_to": "Head of Category" },
    { "rule_id": "ER-005", "trigger": "data_residency_constraint_conflict",
      "action": "escalate", "escalate_to": "Security and Compliance Review" },
    { "rule_id": "ER-006", "trigger": "single_supplier_capacity_risk",
      "action": "escalate", "escalate_to": "Sourcing Excellence Lead" },
    { "rule_id": "ER-007", "trigger": "brand_safety_review_needed",
      "action": "escalate", "escalate_to": "Marketing Governance Lead" },
    { "rule_id": "ER-008", "trigger": "Supplier not registered or sanctioned-screened in delivery country",
      "action": "escalate", "escalate_to": "Regional Compliance Lead" }
  ]
}
```

---

#### `POST /process`

**Endpoint principal.** Procesa una solicitud y devuelve un `SourcingDecision` completo.

**Body (JSON):**
```json
{ "request_id": "REQ-000005" }
```
o con texto libre:
```json
{ "free_text": "We need 50 laptops for Berlin by June, budget 80000 EUR, prefer Dell." }
```

> ⚠️ Invoca Gemini 2.5 Flash — tarda 15–30 segundos.

**Respuesta — `SourcingDecision` completo:**
```json
{
  "request_id": "REQ-000005",
  "processed_at": "2026-03-19T09:00:00Z",

  "request_interpretation": {
    "category_l1": "IT",
    "category_l2": "Desktop Workstations",
    "quantity": 50,
    "unit_of_measure": "units",
    "budget_amount": 120000.0,
    "currency": "EUR",
    "delivery_countries": ["DE"],
    "required_by_date": "2026-06-03",
    "days_until_required": 77,
    "data_residency_required": false,
    "esg_requirement": false,
    "preferred_supplier_stated": null,
    "incumbent_supplier": "Lenovo Commercial EU",
    "original_language": "de",
    "translated_summary": "50 desktop workstations for design/data teams, Hamburg, budget ~120k EUR"
  },

  "validation": {
    "completeness": "fail",
    "issues_detected": [
      {
        "issue_id": "V-001",
        "severity": "high",
        "type": "financial",
        "description": "Budget 120,000 EUR is below lowest compliant price of 128,250 EUR.",
        "action_required": "Adjust budget or accept cost overrun."
      }
    ]
  },

  "policy_evaluation": {
    "approval_threshold": {
      "threshold_id": "AT-003",
      "basis": "Total contract value",
      "quotes_required": 3,
      "managed_by": ["procurement"],
      "deviation_approval": ["Head of Category"]
    },
    "preferred_supplier": {
      "supplier": "none",
      "status": "not_applicable",
      "is_preferred": false,
      "covers_delivery_country": false,
      "is_restricted": false,
      "policy_note": "No preferred supplier stated."
    },
    "category_rules_applied": ["CR-001"],
    "geography_rules_applied": ["GR-001"]
  },

  "supplier_shortlist": [
    {
      "rank": 1,
      "supplier_id": "SUP-0008",
      "supplier_name": "Computacenter Devices",
      "preferred": false,
      "incumbent": false,
      "pricing_tier_applied": "Standard",
      "unit_price": 2565.0,
      "total_price": 128250.0,
      "currency": "EUR",
      "standard_lead_time_days": 27,
      "expedited_lead_time_days": 18,
      "expedited_unit_price": 2770.2,
      "expedited_total_price": 138510.0,
      "quality_score": 81,
      "risk_score": 27,
      "esg_score": 64,
      "capacity_per_month": 14000,
      "meets_lead_time": true,
      "meets_budget": false,
      "policy_compliant": true,
      "covers_delivery_country": true,
      "recommendation_note": "Lowest price among compliant suppliers."
    }
  ],

  "suppliers_excluded": [
    {
      "supplier_id": "SUP-0008",
      "supplier_name": "Example Restricted Co.",
      "reason": "Restricted by policy for selected device sourcing events."
    }
  ],

  "escalations": [
    {
      "escalation_id": "ESC-001",
      "rule": "ER-001",
      "trigger": "Missing required information: budget_amount",
      "escalate_to": "Requester Clarification",
      "blocking": true
    }
  ],

  "recommendation": {
    "status": "proceed_with_conditions",
    "reason": "Best available supplier exceeds stated budget by 8,250 EUR.",
    "recommended_supplier": "SUP-0008",
    "recommended_supplier_rationale": "Lowest compliant price, meets lead time.",
    "minimum_budget_required": 128250.0,
    "minimum_budget_currency": "EUR"
  },

  "audit_trail": {
    "policies_checked": ["AT-003", "CR-001", "GR-001", "ER-001"],
    "supplier_ids_evaluated": ["SUP-0002", "SUP-0003", "SUP-0008"],
    "pricing_tiers_applied": "Standard",
    "data_sources_used": [
      "requests.json", "suppliers.csv", "pricing.csv",
      "categories.csv", "policies.json", "historical_awards.csv"
    ],
    "historical_awards_consulted": true,
    "historical_award_note": null
  }
}
```

**Valores posibles por campo:**

| Campo | Valores posibles |
|---|---|
| `recommendation.status` | `"proceed"` · `"proceed_with_conditions"` · `"cannot_proceed"` |
| `validation.completeness` | `"pass"` · `"fail"` |
| `validation.issues_detected[].severity` | `"critical"` · `"high"` · `"medium"` · `"low"` |
| `escalations[].rule` | `"ER-001"` .. `"ER-008"` |
| `escalations[].blocking` | `true` · `false` |
| `preferred_supplier.status` | `"eligible"` · `"restricted"` · `"wrong_category"` · `"wrong_region"` · `"not_found"` · `"not_applicable"` |

---

### Códigos de error HTTP

| Código | Cuándo ocurre |
|---|---|
| `400` | `/process` o `/process/stream` sin `request_id` ni `free_text` |
| `404` | `/request/{id}` o `/suppliers/{id}` con ID inexistente |
| `500` | `GEMINI_API_KEY` no configurada · error interno del agente |

> En `/process/stream`, los errores que ocurren **después** de iniciar el stream se emiten como evento SSE `{"stage": "error", "message": "..."}` en lugar de un código HTTP 500, ya que la respuesta ya comenzó a enviarse.

---

### Integración con frontend

Para un frontend (React, Vue, etc.), el flujo típico es:

```
1. GET /categories                         → poblar dropdown de categoría
2. GET /suppliers?category_l2=X&country=Y  → tabla de proveedores disponibles
3. GET /policies/thresholds                → mostrar reglas de aprobación
4. POST /process/stream                    → procesar solicitud con progreso en tiempo real
   └─ o POST /process                      → modo bloqueante (sin streaming)
```

CORS habilitado para `*` con `expose_headers: ["Content-Type"]` — cualquier origen puede consumir la API, incluido el streaming SSE.

---

## Streaming SSE (POST /process/stream)

El endpoint `POST /process/stream` devuelve `text/event-stream` (SSE) con un evento JSON por etapa.

### Secuencia de eventos

| # | Evento | Cuándo se emite |
|---|---|---|
| 1 | `{"stage": "intelligence", "status": "active"}` | Inmediato — Phase 1 comienza |
| 2 | `{"stage": "intelligence", "status": "complete"}` | Phase 1 terminó (~15–25s) |
| 3 | `{"stage": "governance", "status": "active"}` | Inmediato — Phase 2 comienza |
| 4 | `{"stage": "sourcing", "status": "active"}` | Inmediato |
| 5 | `{"stage": "decision", "status": "active"}` | Inmediato |
| 6 | `{"stage": "governance", "status": "complete", "data": {...}}` | Phase 2 terminó (~5s) |
| 7 | `{"stage": "sourcing", "status": "complete", "data": {...}}` | Inmediato |
| 8 | `{"stage": "decision", "status": "complete", "data": {...}}` | Inmediato |
| 9 | `{"stage": "final", "status": "complete", "data": <SourcingDecision>}` | Inmediato |

En caso de error: `{"stage": "error", "message": "<descripción>"}`.

### Datos parciales por etapa

| Stage | Campos en `data` |
|---|---|
| `governance` complete | `policy_evaluation` |
| `sourcing` complete | `supplier_shortlist`, `suppliers_excluded` |
| `decision` complete | `escalations`, `recommendation`, `audit_trail` |
| `final` complete | `SourcingDecision` completo (idéntico a `POST /process`) |

### Consumo desde el frontend (fetch + ReadableStream)

```ts
// EventSource no soporta POST — se usa fetch con ReadableStream
const controller = new AbortController();

fetch(`${API_BASE}/process/stream`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ request_id: 'REQ-000005' }),
  signal: controller.signal,
}).then(async (res) => {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const event = JSON.parse(line.slice(6));

      if (event.stage === 'final') {
        onComplete(event.data);          // SourcingDecision completo
      } else if (event.stage === 'error') {
        onError(event.message);
      } else {
        onStageUpdate(event);            // actualizar indicadores de progreso
      }
    }
  }
});

// Cancelar si el usuario abandona la página:
// controller.abort();
```

### Notas para Azure App Service

Azure App Service bufferiza respuestas por defecto. Para SSE:

1. Añadir App Setting: `WEBSITE_DYNAMIC_CACHE=0`
2. El header `X-Accel-Buffering: no` ya está incluido en la respuesta
3. Si se usa Application Gateway o Front Door, deshabilitar response buffering en el backend pool

---

## Comandos Disponibles

```bash
# Instalar dependencias (con venv activado)
pip install -r requirements.txt

# Configurar API key
cp .env.example .env
# editar .env y poner tu GEMINI_API_KEY

# Ejecutar la aplicación
streamlit run app.py

# Probar el agente directamente desde Python
python -c "
from agent.agent import process_request
import json, os
result = process_request('REQ-000004', api_key=os.environ['GEMINI_API_KEY'])
print(json.dumps(result, indent=2))
"

# Probar herramientas sin LLM
python -c "
from agent.tools import get_suppliers, get_pricing, get_approval_threshold
print(get_suppliers('IT', 'Laptops', 'DE'))
print(get_pricing('SUP-0001', 'Laptops', 500, 'DE'))
print(get_approval_threshold('EUR', 400000))
"
```

---

## Decisiones de Diseño Clave

| Decisión | Rationale |
|---|---|
| **LLM solo para razonamiento, Python para datos** | Evita alucinaciones en cálculos numéricos y lookups de política — el LLM interpreta y explica, Python calcula |
| **Temperature = 0.1** | Razonamiento consistente y reproducible — crítico para compliance |
| **PostgreSQL + SQLAlchemy ORM** | Base de datos relacional persistente — soporta nuevos requests en tiempo real, queries tipadas, y escala a producción |
| **DataFrames en memoria para tools** | El agente lee de DataFrames cargados al startup — latencia cero en cada tool call, sin queries en tiempo de inferencia |
| **Caché en memoria para requests nuevos** | `POST /requests` actualiza `dl.requests_by_id` inmediatamente — el agente puede procesar el request sin reiniciar |
| **Caché JSONB para SourcingDecision** | `POST /process` y `/process/stream` guardan el resultado en `sourcing_decisions`. Las visitas repetidas al mismo request retornan en <1s sin re-ejecutar Gemini |
| **Function calling vs. RAG** | Function calling permite al LLM decidir qué datos necesita, en qué orden, sin pre-indexar todo |
| **JSON output estricto** | Schema fijo facilita auditoría, parsing, y exportación — el agente está instruido a no añadir markdown |
| **Streamlit** | Prototipo visual demo-ready en horas, sin backend API separado |

---

## Escalabilidad en Producción

El backend ya tiene PostgreSQL y FastAPI en producción. Los siguientes pasos para escalar:

1. **Autenticación**: OAuth2 + JWT para integración con sistemas de procurement existentes
2. **Audit log persistente**: Almacenar cada `SourcingDecision` en BD con timestamp, usuario, y output completo
3. **Caché de LLM**: Cachear responses de Gemini para solicitudes similares (reducción de costos)
4. **Webhooks de escalación**: Notificaciones automáticas a los targets de escalación vía email/Teams/Slack
5. **Recarga dinámica de datos**: Endpoint `POST /reload` para refrescar los DataFrames en memoria sin reiniciar
6. **Fine-tuning / context caching**: Para organizaciones con políticas muy específicas, usar Gemini context caching
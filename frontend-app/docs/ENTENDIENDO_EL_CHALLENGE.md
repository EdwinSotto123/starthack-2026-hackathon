# Entendiendo el Challenge — ChainIQ @ START Hack 2026

---

## El negocio en palabras simples

**ChainIQ es una empresa de procurement** (compras corporativas). Su trabajo es ayudar a grandes organizaciones a comprar cosas: laptops, sillas de oficina, servicios de consultoría, infraestructura de IT, etc.

En una empresa grande, comprar algo no es tan simple como ir al supermercado. Hay reglas:

- Necesitas pedir cotizaciones a varios proveedores
- Hay límites de gasto que requieren aprobaciones de distintos niveles
- Algunos proveedores están restringidos o en lista negra
- Hay regulaciones por país (GDPR en Europa, residencia de datos, etc.)
- Cada decisión debe quedar documentada para auditorías

El problema es que **todo esto lo hacen personas manualmente**, y es lento, costoso y propenso a errores.

---

## El problema concreto que ChainIQ quiere resolver

Imagina que eres empleado de una empresa y necesitas 500 laptops. Le mandas un mensaje a procurement que dice algo así:

> *"Hola, necesito 500 laptops para el equipo de ventas en Alemania para finales de este mes. Preferiblemente Dell, presupuesto de 400k EUR. Urge."*

Un experto en procurement tiene que:

1. Entender qué está pidiendo exactamente
2. Detectar si falta información o hay contradicciones
3. Buscar proveedores que cubran Alemania para esa categoría
4. Calcular precios según el volumen pedido
5. Verificar si Dell está restringido o si hay alguien mejor
6. Ver cuántas cotizaciones necesita según el monto
7. Decidir si puede proceder o necesita escalar a su jefe
8. Documentar todo por si viene una auditoría

Esto lo hacen miles de veces al año. **ChainIQ quiere automatizarlo con IA.**

---

## Lo que nos piden construir

Un agente que recibe ese mensaje de texto libre y produce automáticamente una decisión estructurada y auditable.

### Entrada
```
"Need 500 laptops delivered to Germany by end of April 2026.
Budget is 400,000 EUR. We prefer Dell but are open to alternatives."
```

### Salida esperada
- ✅ Categoría detectada: IT / Laptops
- ✅ Proveedores encontrados y rankeados con precios reales
- ✅ Verificación de políticas: ¿necesita 2 o 3 cotizaciones? ¿Dell está restringido?
- ✅ Problemas detectados: ¿presupuesto insuficiente? ¿fecha imposible?
- ✅ Escalaciones: ¿a quién hay que avisar si algo no cuadra?
- ✅ Razón de la decisión explicada en lenguaje claro

---

## Los datos que nos dieron — qué hay dentro y para qué sirve cada uno

---

### 1. `requests.json` — Las solicitudes de compra (304 registros)

**Qué es:** Los "mensajes" que mandan los empleados de la empresa cuando necesitan comprar algo. Son texto libre, en cualquier idioma, con errores, información incompleta y contradicciones — exactamente como en la vida real.

**Ejemplo real (standard):**
```
REQ-000001 — "Need 400 consulting days of IT project management support
starting next month. Budget is 400,000 EUR. Preferred: Accenture."
Categoría: Professional Services / IT Project Management Services
País de entrega: ES | Budget: 400,000 EUR | Cantidad: 400 días
```

**Ejemplo real (missing_info):**
```
REQ-000002 — "Need cloud compute capacity estimated at 120,000 instance
hours per month. Please move quickly. Budget should stay near 14,400 EUR."
Categoría: IT / Cloud Compute
País: NL | Budget: 14,400 EUR | Cantidad: NULL ← falta!
```

**Ejemplo real (restricted):**
```
REQ-000006 — "Need 6,000 devices to replenish spare and break-fix pool.
Budget is 5,580,000 EUR. Preferred: Boutique Creator Network."
Categoría: IT / Replacement / Break-Fix Pool Devices
País: ES | Budget: 5,580,000 EUR
```
> Boutique Creator Network es un proveedor de Marketing, no de IT — el agente debe detectar que el proveedor preferido es de la categoría incorrecta.

**Distribución de las 304 solicitudes:**

| Idioma | Cantidad | Escenario | Cantidad |
|--------|---------|-----------|---------|
| Inglés | 267 | Standard (sin problemas) | 141 |
| Alemán | 20 | Missing info | 28 |
| Francés | 14 | Lead time crítico | 29 |
| Otros (ES/PT/JA) | 3 | Threshold límite | 29 |
| | | Contradictory | 21 |
| | | Restricted supplier | 18 |
| | | Capacity exceeded | 18 |
| | | Multilingual/multi-country | 18+3 |

**Categorías de compra:**

| Categoría | Solicitudes | Ejemplos |
|-----------|------------|---------|
| IT | 159 (52%) | Laptops, Cloud, Docking Stations, Storage |
| Facilities | 49 (16%) | Sillas, escritorios, muebles de oficina |
| Professional Services | 56 (18%) | Consultoría IT, desarrollo de software, ciberseguridad |
| Marketing | 40 (13%) | Campañas SEM, redes sociales, producción de contenido |

**Rol en nuestro proceso:** Es la ENTRADA. Nuestro agente recibe uno de estos requests (por ID o texto libre) y lo procesa completo.

---

### 2. `categories.csv` — El catálogo de productos (30 filas)

**Qué es:** Define todas las categorías de compra que existen en esta empresa. Es el "menú" oficial — si algo no está aquí, no existe para el sistema.

**Estructura completa:**

| Categoría L1 | Subcategorías (L2) | Unidad | Modelo de precio |
|-------------|-------------------|--------|-----------------|
| **IT Hardware** | Laptops, Mobile Workstations, Desktop Workstations, Monitors, Docking Stations, Smartphones, Tablets, Rugged Devices, Accessories Bundles, Replacement/Break-Fix | device | tiered (precio baja según volumen) |
| **IT Cloud** | Cloud Compute, Cloud Storage, Cloud Networking, Managed Cloud Platform, Cloud Security Services | instance_hour / TB / seat | usage / subscription |
| **Facilities** | Workstations & Desks, Office Chairs, Meeting Room Furniture, Storage Cabinets, Reception & Lounge | unit / set / project | tiered / fixed |
| **Professional Services** | Cloud Architecture Consulting, Cybersecurity Advisory, Data Engineering, Software Development, IT Project Management | consulting_day | day_rate / blended_rate |
| **Marketing** | Search Engine Marketing, Social Media Advertising, Content Production, Marketing Analytics, Influencer Campaign Management | campaign / project / subscription | performance / fixed |

**Rol en nuestro proceso:** Gemini usa esto para confirmar que la categoría detectada del texto libre existe exactamente en el catálogo. También define qué modelo de precio esperar (tiered vs. day_rate vs. subscription).

---

### 3. `suppliers.csv` — Los proveedores (40 proveedores, 151 filas)

**Qué es:** La base de datos maestra de todos los proveedores con los que la empresa puede trabajar. Hay 40 proveedores distintos, pero cada uno puede aparecer en múltiples filas porque atiende varias categorías.

**Por qué son 151 filas si solo hay 40 proveedores:**
Dell Enterprise Europe (SUP-0001) aparece 5 veces — una por cada categoría IT que cubre (Laptops, Mobile Workstations, Docking Stations, etc.). Los scores y precios pueden variar por categoría.

**Qué datos tiene cada fila:**

| Campo | Qué significa | Ejemplo |
|-------|--------------|---------|
| `supplier_id` | ID único (SUP-0001 al SUP-0040) | SUP-0001 |
| `supplier_name` | Nombre comercial | Dell Enterprise Europe |
| `category_l1 / category_l2` | Para qué categoría aplica esa fila | IT / Laptops |
| `service_regions` | Países donde puede entregar (separados por ;) | DE;FR;NL;BE;AT;CH |
| `quality_score` | Score de calidad (0-100) | 87 |
| `risk_score` | Score de riesgo operacional (menor = mejor) | 16 |
| `esg_score` | Score de sostenibilidad (0-100) | 73 |
| `preferred_supplier` | ¿Está en la lista de proveedores preferidos? | True |
| `is_restricted` | ¿Tiene alguna restricción de uso? | False |
| `data_residency_supported` | ¿Puede garantizar que los datos no salgan del país? | False |
| `capacity_per_month` | Máximo de unidades que puede entregar por mes | 18,000 |

**Proveedores restringidos en `policies.json` (5 casos reales):**

| Proveedor | Categoría | Restricción |
|-----------|-----------|------------|
| SUP-0008 (Computacenter) | Laptops | Restringido en CH y DE |
| SUP-0008 (Computacenter) | Mobile Workstations | Restringido en CH |
| SUP-0011 | Cloud Storage | Restringido en CH (residencia de datos) |
| SUP-0045 | Influencer Campaign | Restringido globalmente si valor > 75,000 EUR |
| SUP-0017 | Cloud Storage | Restringido en US, CA, AU, IN (soberanía de datos) |

> **Trampa importante:** El campo `is_restricted` en el CSV puede decir `False` aunque el proveedor tenga restricciones. Las restricciones condicionales (por país o por monto) están SOLO en `policies.json`. Nuestro agente siempre consulta ambos.

**Rol en nuestro proceso:** `get_suppliers()` filtra esta tabla para encontrar qué proveedores cubren el país de entrega y la categoría pedida, y les agrega las flags de preferred/restricted desde policies.json.

---

### 4. `pricing.csv` — La estructura de precios (599 filas)

**Qué es:** Define cuánto cobra cada proveedor según el volumen que pidas y la región de entrega. No hay un precio fijo — hay tiers: cuanto más compras, más barato.

**Ejemplo real — Dell (SUP-0001) / Laptops / región EU:**

| Cantidad pedida | Precio por unidad | Lead time estándar | Lead time urgente | Precio urgente |
|----------------|------------------|-------------------|-------------------|----------------|
| 1 – 99 | 980 EUR | 27 días | 22 días | 1,058 EUR |
| 100 – 499 | 930 EUR | 25 días | 17 días | 1,004 EUR |
| 500 – 1,999 | 890 EUR | 19 días | 13 días | 961 EUR |
| 2,000+ | 860 EUR | 15 días | 10 días | 929 EUR |

Si pides 240 unidades → tier 100-499 → 930 EUR/unidad → total 223,200 EUR.

**Reglas de región:**
- DE, FR, NL, BE, AT, IT, ES, PL, UK → región **EU**
- CH → también usa precios **EU** (excepción de ChainIQ)
- US, CA, BR, MX → región **Americas**
- SG, AU, IN, JP → región **APAC**
- UAE, ZA → región **MEA**

**Rol en nuestro proceso:** `get_pricing()` busca el tier correcto para (proveedor + categoría + cantidad + región) y retorna el precio exacto — sin que el LLM lo calcule ni lo estime.

---

### 5. `policies.json` — Las reglas de la empresa (6 secciones)

**Qué es:** El libro de reglas de procurement. Todo lo que un empleado de ChainIQ tiene que saber para tomar una decisión correcta. Tiene 6 secciones:

**Sección 1 — `approval_thresholds`:** Cuántas cotizaciones y quién firma

| Threshold | Rango EUR | Cotizaciones | Quien gestiona |
|-----------|----------|-------------|----------------|
| AT-001 | 0 – 24,999 | 1 | Business |
| AT-002 | 25,000 – 99,999 | 2 | Business + Procurement |
| AT-003 | 100,000 – 499,999 | 3 | Procurement (Head of Category aprueba desviaciones) |
| AT-004 | 500,000 – 4,999,999 | 3 | Procurement (Head of Strategic Sourcing aprueba desviaciones) |
| AT-005 | 5,000,000+ | 3 | Procurement (CPO aprueba desviaciones) |

**Sección 2 — `preferred_suppliers`:** 61 combinaciones de (proveedor + categoría + región) donde hay un proveedor favorito. No es obligatorio usarlos, pero son el punto de partida.

**Sección 3 — `restricted_suppliers`:** 5 casos de proveedores con restricciones. Ojo: las restricciones pueden ser por país o por monto, no siempre son globales.

**Sección 4 — `category_rules`:** 10 reglas especiales por categoría. Ejemplos:
- IT / Laptops: requiere comparación competitiva obligatoria
- IT / Cloud Compute: requiere revisión de seguridad
- Marketing / Influencer: requiere revisión de brand safety

**Sección 5 — `geography_rules`:** 8 reglas por país. Ejemplos reales:
- **GR-001 (CH):** Solicitudes de cloud en Suiza prefieren proveedores con residencia de datos suiza
- **GR-002 (DE):** Solicitudes urgentes de hardware en Alemania requieren que el lead time cumpla el deadline pedido
- **GR-003 (FR):** Servicios para Francia deben soportar entrega en francés
- **GR-004 (ES):** Rollouts grandes en España deben incluir soporte de instalación

**Sección 6 — `escalation_rules`:** Los 8 códigos ER (ver tabla arriba).

**Rol en nuestro proceso:** Consultada por `get_approval_threshold()`, `get_category_rules()`, `get_geography_rules()`, `get_suppliers()` (para restricted/preferred), y `evaluate_escalations()`.

---

### 6. `historical_awards.csv` — Las decisiones pasadas (590 filas)

**Qué es:** El registro de lo que se decidió en el pasado para casos similares. No es una regla — es contexto. De las 304 solicitudes del dataset, 180 tienen historial (124 todavía están "en proceso").

**Qué datos tiene:**

| Campo | Qué significa |
|-------|--------------|
| `award_id` | ID de la decisión (AWD-000001) |
| `request_id` | A qué solicitud corresponde |
| `award_date` | Fecha en que se tomó la decisión (≠ fecha de entrega) |
| `supplier_id / supplier_name` | Proveedor evaluado en esa decisión |
| `total_value` | Valor total de esa oferta |
| `awarded` | True = ganador, False = alternativa evaluada |
| `award_rank` | Posición en el ranking (1 = recomendado) |
| `decision_rationale` | Por qué se eligió o descartó |
| `policy_compliant` | Si cumplía con las políticas |
| `escalation_required` | Si fue necesario escalar |
| `escalated_to` | A quién se escaló |
| `savings_pct` | Ahorro % vs. presupuesto |
| `lead_time_days` | Lead time real del proveedor |

**Números clave:**
- 590 filas totales = 220 ganadores + 370 alternativas evaluadas
- 193 de las 590 decisiones requirieron escalación (33%)
- Targets de escalación históricos: Procurement Manager, Head of Category, Head of Strategic Sourcing

**Trampa importante del dataset:**
> La `award_date` es cuando SE TOMÓ la decisión, no cuando se entregó. Es normal que la award_date sea posterior al `required_by_date` — eso no es un error, es el tiempo de proceso normal de procurement.

**Rol en nuestro proceso:** `get_historical_awards()` busca decisiones pasadas para el mismo (categoría + país) y las usa como precedente contextual — el LLM puede mencionar en el análisis si el caso es similar a algo que ya se manejó antes.

---

### Cómo fluyen los 6 archivos en nuestro proceso

```
requests.json          → Entrada: el texto del empleado
      ↓
      Gemini interpreta el texto
      ↓
categories.csv         → Confirma que la categoría existe en el catálogo
      ↓
suppliers.csv          → Filtra proveedores por categoría + país
policies.json          → Verifica preferred/restricted por proveedor
      ↓
pricing.csv            → Calcula precio exacto por tier (cantidad + región)
      ↓
policies.json          → Determina threshold de aprobación y cotizaciones
policies.json          → Aplica reglas de categoría y geografía
      ↓
historical_awards.csv  → Busca precedentes similares (contexto)
      ↓
evaluate_escalations() → Python decide qué ER rules aplican
      ↓
Gemini (Phase 2)       → Formatea todo como JSON estructurado y auditable
      ↓
Streamlit UI           → Lo muestra al usuario con tabs de Summary / Suppliers / Policy / Escalations / Audit
```

---

## Los tipos de solicitudes que existen (los escenarios)

Las 304 solicitudes están diseñadas para testear distintas situaciones difíciles:

| Tipo | Ejemplo | Dificultad |
|------|---------|-----------|
| **Standard** | Solicitud completa, sin conflictos | Base mínima esperada |
| **Missing info** | Budget o cantidad es null | El agente debe escalar para pedir info |
| **Restricted** | El proveedor preferido está en lista negra | El agente debe detectarlo y escalar |
| **Lead time crítico** | Necesitan entrega en 2 días | Imposible de cumplir, debe notificar |
| **Threshold** | El presupuesto está justo en el límite de aprobación | Requiere exactitud en el cálculo |
| **Contradictory** | "Quiero 100 unidades" pero el campo dice 500 | Debe detectar la contradicción |
| **Multilingual** | La solicitud llega en alemán, francés o japonés | Debe entender y responder igual |
| **Capacity** | Piden 20,000 unidades pero el proveedor solo hace 5,000/mes | Debe escalar al equipo de logística |

---

## Las reglas de la empresa (Políticas)

### Cuántas cotizaciones necesitas según el monto (EUR)

| Monto | Cotizaciones | Quién aprueba |
|-------|-------------|---------------|
| < 25,000 EUR | 1 | El propio negocio |
| 25,000 – 100,000 EUR | 2 | Negocio + Procurement |
| 100,000 – 500,000 EUR | 3 | Head of Category |
| 500,000 – 5,000,000 EUR | 3 | Head of Strategic Sourcing |
| > 5,000,000 EUR | 3 | CPO (Chief Procurement Officer) |

### Cuándo hay que escalar (y a quién)

| Código | Cuándo | A quién va |
|--------|--------|-----------|
| ER-001 | Falta información crítica (budget, cantidad) | Requester |
| ER-002 | El proveedor preferido está restringido | Procurement Manager |
| ER-003 | El valor supera el umbral más alto | Head of Strategic Sourcing |
| ER-004 | No existe ningún proveedor que cubra el país y categoría | Head of Category |
| ER-005 | Requiere que los datos se queden en el país y ningún proveedor lo soporta | Security & Compliance |
| ER-006 | La cantidad pedida supera la capacidad mensual del proveedor | Sourcing Excellence Lead |
| ER-007 | Hay riesgo de brand safety en una campaña de Marketing | Marketing Governance Lead |
| ER-008 | El proveedor no está registrado/sancionado en ese país | Regional Compliance Lead |

---

## Qué buscan los jueces (y cómo puntúan)

| Criterio | Peso | Lo que realmente miran |
|----------|------|----------------------|
| **Robustness & Escalation Logic** | 25% | ¿Maneja bien los casos difíciles? ¿Las escalaciones van al lugar correcto? |
| **Feasibility** | 25% | ¿La arquitectura es real y deployable? ¿No es solo un demo trucho? |
| **Creativity** | 20% | ¿El approach es innovador? ¿Hay algo que otros no tienen? |
| **Reachability** | 20% | ¿Resuelve un problema real? ¿Agregaría valor a ChainIQ? |
| **Visual Design** | 10% | ¿La pantalla es clara? ¿Un auditor puede seguir la lógica? |

### La frase más importante del challenge

> *"Un sistema que produce respuestas confiadas pero incorrectas puntuará más bajo que uno que correctamente identifica la incertidumbre y escala."*

**No les importa que siempre tengas una respuesta. Les importa que sepas cuándo NO tenerla y escalar correctamente.**

---

## Cómo nuestra solución responde al challenge

| Lo que piden | Cómo lo hacemos |
|-------------|-----------------|
| Interpretar texto libre en cualquier idioma | Gemini 2.5 Flash — traduce y extrae datos internamente |
| Calcular precios correctos por volumen | Python determinístico — `get_pricing()` lee directo del CSV |
| Aplicar reglas de políticas | Python determinístico — `get_approval_threshold()`, `get_category_rules()` |
| Detectar proveedores restringidos | Python — cross-referencia `suppliers.csv` + `policies.json` |
| Decidir escalaciones | Python determinístico — `evaluate_escalations()` aplica cada regla ER |
| Explicar el razonamiento | Gemini — genera el análisis en lenguaje natural |
| Output auditable | TypedDict schema fijo — garantiza estructura JSON válida siempre |
| Precedentes históricos | `get_historical_awards()` — busca decisiones pasadas similares |

### Por qué nuestra arquitectura es diferente a "solo usar un LLM"

La mayoría de equipos probablemente le pregunta al LLM directamente:
> *"¿Qué proveedor recomiendas y cuánto costaría?"*

El problema: el LLM puede alucinar precios, olvidar reglas, o aplicar escalaciones incorrectas.

Nosotros usamos el LLM **solo para lo que un LLM hace bien** — entender lenguaje natural — y Python para todo lo que necesita ser exacto: precios, thresholds, escalaciones. Eso es lo que el jurado de Feasibility (25%) quiere ver.

---

## Para la presentación (8 minutos)

### Caso 1 — Standard (caso `proceed`) — 2 min
Mostrar una solicitud bien formada que termina con un proveedor recomendado, precios calculados correctamente y el threshold de aprobación correcto.

### Caso 2 — Edge case (ER-001 o ER-002) — 2 min
Mostrar una solicitud con budget null o proveedor restringido. Demostrar que la escalación va exactamente al lugar correcto.

### Supplier comparison view — 1 min
Mostrar la tabla comparativa con scores de calidad, riesgo, ESG y precios.

### Explicación del sistema — 2 min
- "El LLM interpreta, Python calcula" — diagrama de dos fases
- `evaluate_escalations()` como motor de reglas determinístico
- Cómo escala a producción (FastAPI + PostgreSQL + webhooks)

### Cierre — 1 min
Qué impacto tendría en el negocio de ChainIQ.

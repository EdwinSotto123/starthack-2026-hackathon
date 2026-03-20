# Proyecto ChainIQ START Hack 2026
## Audit-Ready Autonomous Sourcing Agent

## 1. Resumen Ejecutivo

Este proyecto propone un sistema agéntico de sourcing que transforma solicitudes de compra ambiguas en decisiones estructuradas, trazables y auditables.

La propuesta está diseñada para responder exactamente a lo que espera ChainIQ:

- decisiones consistentes y gobernadas por política
- escalamiento correcto cuando no hay condiciones para decidir automáticamente
- transparencia completa para auditoría
- rapidez operativa sin perder supervisión humana

Mensaje clave para jurado:
No es un chatbot de procurement. Es un motor de decisión gobernado, explicable y listo para operación empresarial.

---

## 2. Qué quiere la empresa realmente

Según el reto, ChainIQ necesita resolver un problema operativo real:

- solicitudes en texto libre, incompletas o contradictorias
- aplicación manual de reglas internas, lenta y dependiente de experiencia individual
- necesidad de justificar decisiones ante auditorías

Por eso, el producto debe demostrar 3 capacidades críticas:

1. Interpretar y estructurar solicitudes no confiables.
2. Aplicar políticas de forma determinista y demostrable.
3. Escalar correctamente cuando hay incertidumbre, conflicto o incumplimiento.

---

## 3. Propuesta de valor

### Resultado de negocio

- menor tiempo de ciclo de sourcing
- mayor consistencia entre compradores
- menor riesgo de incumplimiento de política
- trazabilidad end-to-end para auditoría

### Resultado técnico

- arquitectura modular por agentes especializados
- separación estricta entre elegibilidad, compliance y ranking
- registro inmutable de evidencias y reglas aplicadas

---

## 4. Arquitectura Agéntica Propuesta

## 4.1 Principios de diseño

- Policy-first: nunca recomendar sin validar cumplimiento
- Explainability-by-design: toda decisión debe ser justificable
- Human-in-the-loop: escalamiento explícito cuando aplique
- Determinismo en cálculos: tier de precio, lead time y thresholds reproducibles

## 4.2 Agentes del sistema

1. Intake Agent
- recibe la solicitud
- crea Case ID
- versiona request original

2. Understanding Agent
- extrae estructura desde texto libre
- detecta idioma y normaliza entidades
- cruza texto vs campos para contradicciones

3. Completeness & Contradiction Agent
- valida campos obligatorios
- marca inconsistencias de cantidad, presupuesto, fecha, instrucción conflictiva

4. Policy Interpretation Agent
- carga reglas aplicables por moneda, categoría y geografía
- normaliza diferencias de schema en políticas

5. Supplier Eligibility Agent
- filtra proveedores por categoría, cobertura geográfica, moneda y restricciones
- valida preferencia vs policy

6. Pricing & Lead Time Agent
- aplica tier correcto por cantidad
- calcula total, moq, standard/expedited lead time
- evalúa factibilidad contra fecha requerida

7. Compliance Decision Agent
- evalúa umbral de aprobación y quotes requeridas
- aplica category_rules y geography_rules
- produce estatus compliant/no_compliant por proveedor y por caso

8. Ranking Agent
- rankea solo opciones compliant
- score explícito por precio, calidad, riesgo, tiempo, ESG

9. Escalation Agent
- dispara ER-001..ER-008 según contexto
- clasifica escalaciones bloqueantes y no bloqueantes

10. Explainability & Audit Agent
- construye salida final audit-ready
- explica inclusión/exclusión de proveedores y reglas aplicadas

11. Case Manager Agent
- gobierna estados del caso
- coordina reintentos y ciclo de aclaración/aprobación humana

---

## 5. Flujo de decisión de punta a punta

1. llega solicitud no estructurada
2. se interpreta y normaliza
3. se validan faltantes y contradicciones
4. se cargan reglas de política relevantes
5. se filtran proveedores elegibles
6. se calcula pricing por tier y viabilidad por lead time
7. se evalúa compliance integral
8. se genera shortlist y ranking
9. se determina escalación (si aplica)
10. se emite recomendación y paquete de auditoría

---

## 6. Flujo visual impactante para presentación

## 6.1 Arquitectura en una vista

```mermaid
flowchart LR
  A[Stakeholder Request] --> B[Intake Agent]
  B --> C[Understanding Agent]
  C --> D[Completeness & Contradiction Agent]
  D --> E[Policy Interpretation Agent]
  E --> F[Supplier Eligibility Agent]
  F --> G[Pricing & Lead Time Agent]
  G --> H[Compliance Decision Agent]
  H --> I[Ranking Agent]
  H --> J[Escalation Agent]
  I --> K[Recommendation]
  J --> K
  K --> L[Explainability & Audit Agent]
  L --> M[Audit-Ready Output]
  J --> N[Human Reviewer]
  N --> O[Case Manager Agent]
  O --> E
```

## 6.2 Máquina de estados del caso

```mermaid
stateDiagram-v2
  [*] --> Received
  Received --> Parsed
  Parsed --> ValidationPassed
  Parsed --> ValidationFailed
  ValidationFailed --> AwaitingClarification
  AwaitingClarification --> Parsed
  ValidationPassed --> ComplianceEvaluated
  ComplianceEvaluated --> DecisionReady
  ComplianceEvaluated --> EscalationRequired
  EscalationRequired --> AwaitingHumanAction
  AwaitingHumanAction --> ComplianceEvaluated
  DecisionReady --> Finalized
  Finalized --> [*]
```

## 6.3 Visual principal para demo

Pantalla 1: Request Intelligence
- request original
- extracción estructurada
- contradicciones detectadas
- nivel de confianza

Pantalla 2: Supplier Comparison Board
- tabla comparativa con compliant status
- precio total por tier
- lead time estándar/expedite
- score y ranking

Pantalla 3: Policy & Escalation Control Tower
- reglas activadas
- violaciones detectadas
- escalación recomendada con target
- decisión final: proceed o cannot proceed

Pantalla 4: Audit Trail
- datasets consultados
- reglas aplicadas
- proveedores excluidos y razones
- rationale final para auditor

---

## 7. Contrato de salida recomendado

Para cada request, devolver:

- request_interpretation
- validation
- policy_evaluation
- supplier_shortlist
- suppliers_excluded
- escalations
- recommendation
- audit_trail

Regla de oro:
Cada campo debe tener evidencia verificable y razón explícita.

---

## 8. Lógica de scoring y decisión

## 8.1 Separación de planos

Plano 1: Factibilidad
- cobertura geográfica
- capacidad
- lead time
- residencia de datos

Plano 2: Compliance
- umbral de aprobación
- mínimo de quotes
- restricciones por proveedor
- category_rules y geography_rules

Plano 3: Optimización
- precio
- calidad
- riesgo
- ESG
- incumbencia/preferencia

## 8.2 Ejemplo de scoring

Score de ranking solo para proveedores compliant:

Score = 0.35 Precio + 0.20 Calidad + 0.20 Riesgo + 0.15 LeadTime + 0.10 ESG

Regla de decisión:
- si existe escalación bloqueante, no hay auto-award
- si no existe bloqueo y hay suficientes cotizaciones compliant, se recomienda proveedor rank 1

---

## 9. Escalaciones clave y enrutamiento

- ER-001 missing_required_information -> Requester Clarification
- ER-002 preferred_supplier_restricted -> Procurement Manager
- ER-003 value_exceeds_threshold -> Head of Strategic Sourcing
- ER-004 no_compliant_supplier_found -> Head of Category
- ER-005 data_residency_constraint_conflict -> Security and Compliance Review
- ER-006 single_supplier_capacity_risk -> Sourcing Excellence Lead
- ER-007 brand_safety_review_needed -> Marketing Governance Lead
- ER-008 supplier screening issue (USD scope) -> Regional Compliance Lead

---

## 10. Guion de demo (5 min demo + 3 min explicación)

## 10.1 Demo de 5 minutos

Minuto 1
- mostrar request estándar
- ver extracción estructurada automática

Minuto 2
- ver shortlist y ranking compliant
- explicar por qué proveedor 1 queda arriba

Minuto 3
- mostrar request edge case contradictorio/restringido
- evidenciar conflictos y violación de política

Minuto 4
- enseñar escalación automática con target correcto
- resaltar bloqueo de auto-award

Minuto 5
- abrir audit trail
- demostrar trazabilidad completa de la decisión

## 10.2 Explicación técnica de 3 minutos

- arquitectura por agentes
- separación factibilidad/compliance/ranking
- mecanismo de human-in-the-loop
- camino de escalabilidad productiva

---

## 11. Métricas para validar impacto

- precision en detección de policy violations
- accuracy de escalación correcta
- porcentaje de decisiones auto-resueltas sin riesgo
- tiempo medio de evaluación por request
- completitud del paquete de auditoría

---

## 12. Roadmap de implementación

Fase 1 (MVP Hackathon)
- flujo completo para 2 escenarios: standard + edge case
- salida audit-ready con explicación

Fase 2
- robustez multilenguaje
- score calibrado por categoría
- panel visual de control

Fase 3
- aprendizaje por feedback humano
- simulación de approval routing completo
- hardening para operación enterprise

---

## 13. Mensaje final para jueces

Nuestra solución convierte procurement en un proceso inteligente, gobernado y auditable.

No busca automatizar por automatizar: decide cuando puede, escala cuando debe y siempre explica por qué.

Ese equilibrio entre velocidad, cumplimiento y trazabilidad es exactamente el valor que ChainIQ necesita para escalar sourcing con confianza.

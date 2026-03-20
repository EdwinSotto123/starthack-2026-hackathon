# Propuesta Frontend
## Audit-Ready Autonomous Sourcing Agent

## 1. Objetivo del frontend

El frontend debe demostrar tres cosas en menos de 5 minutos:

1. El sistema entiende solicitudes complejas y sucias.
2. El sistema aplica reglas de procurement de forma visible y trazable.
3. El sistema sabe cuándo decidir y cuándo escalar.

La interfaz no debe parecer un dashboard genérico. Debe sentirse como una sala de control de decisiones de sourcing.

---

## 2. Concepto visual de alto impacto

## 2.1 Dirección de diseño

Nombre de concepto: Decision Control Tower

- Estética: enterprise premium minimalista, alineada a marca CHAINIQ.
- Sensación: precisión, gobernanza y velocidad con claridad visual.
- Personalidad visual: control tower limpia, alto contraste, decisiones sin ruido.

## 2.2 Identidad visual sugerida

- Tipografía display: Space Grotesk (títulos y métricas).
- Tipografía de lectura: IBM Plex Sans (tablas y narrativa).
- Fondo: base blanca con microtextura gris muy suave y planos limpios.
- Colores semánticos:
  - primary brand: rojo CHAINIQ
  - base: blanco
  - texto principal: negro casi puro
  - warning: ámbar
  - compliance ok: verde (solo para estados positivos)

Paleta recomendada (aproximada desde el logo):

- CHAINIQ Red 600: #E10600
- CHAINIQ Red 700 (hover): #C90500
- CHAINIQ Red 100 (fondos suaves): #FFE9E8
- Ink 900 (texto): #111111
- Ink 700 (secundario): #2E2E2E
- Cloud 50 (superficie): #F7F7F7
- White: #FFFFFF

Tokens de tema (CSS variables):

```css
:root {
  --cq-bg: #FFFFFF;
  --cq-surface: #F7F7F7;
  --cq-text: #111111;
  --cq-text-muted: #2E2E2E;
  --cq-brand: #E10600;
  --cq-brand-hover: #C90500;
  --cq-brand-soft: #FFE9E8;
  --cq-border: #E8E8E8;
  --cq-success: #148A4B;
  --cq-warning: #B36B00;
  --cq-danger: #C21D17;
}
```

Reglas visuales de marca:

- Rojo solo para acento y decisiones críticas, no para saturar toda la UI.
- Fondos en blanco/gris claro para que datos y estados respiren.
- Negro como color dominante de tipografía para legibilidad enterprise.
- Bordes finos y radios sobrios (8px o 10px), evitando estilo "gamer".

## 2.3 Movimiento

- Entrada de pantalla con reveal por bloques (120 ms stagger).
- Línea de tiempo del caso con animación de progreso.
- Cambio de estado escalado con transición contundente (pulse rojo corto + glow suave).

---

## 2.4 Uso de color por componentes

- Top bar: blanco, texto negro, indicador de estado en rojo cuando hay bloqueo.
- Sidebar: fondo blanco, item activo con borde izquierdo rojo y fondo rojo suave.
- Botón primario: rojo CHAINIQ con texto blanco.
- Botón secundario: blanco con borde gris y texto negro.
- Badges:
  - pass: verde suave
  - warning: ámbar suave
  - fail/blocking: rojo suave + texto rojo oscuro
- Tablas:
  - header en Cloud 50
  - fila hover con rojo muy suave (#FFF3F2)
  - celdas de riesgo alto con acento rojo discreto

---

## 3. Arquitectura de información

## 3.1 Módulos principales

1. Command Center (home operativa)
2. Request Intelligence (entendimiento de solicitud)
3. Supplier Arena (comparación y ranking)
4. Policy Brain (reglas y compliance)
5. Escalation Desk (escalaciones)
6. Audit Ledger (trazabilidad final)

## 3.2 Navegación recomendada

- Sidebar fija con seis módulos.
- Header superior con Case ID, estado y confianza.
- Panel lateral derecho con eventos en tiempo real.

---

## 4. Pantallas clave de la demo

## 4.1 Pantalla A: Command Center

Propósito: vista ejecutiva de todos los casos.

Componentes:

- KPIs:
  - Casos procesados hoy
  - Auto-decisión exitosa
  - Casos escalados
  - Riesgo promedio
- Tabla de casos recientes con filtros por escenario:
  - standard
  - threshold
  - contradictory
  - missing_info
  - restricted
- Mapa de calor por categoría y severidad.

Mock visual fuerte:

- Tarjeta destacada del caso activo con gran número de confianza.
- Indicador grande: Decision Ready o Escalation Required.

## 4.2 Pantalla B: Request Intelligence

Propósito: mostrar cómo el agente interpreta solicitud no estructurada.

Componentes:

- Bloque original request_text.
- Bloque parsed entities:
  - categoría
  - cantidad
  - presupuesto
  - país de entrega
  - fecha requerida
  - preferencia de proveedor
- Bloque de validación:
  - completitud
  - contradicciones detectadas
  - severidad por issue

Elemento impactante:

- Vista lado a lado Texto Original vs Interpretación Estructurada con highlights.

## 4.3 Pantalla C: Supplier Arena

Propósito: comparar opciones compliant con claridad.

Componentes:

- Tabla comparativa con columnas:
  - supplier
  - elegibilidad
  - precio total
  - lead time estándar/expedite
  - quality, risk, ESG
  - score final
- Modo ranking en cards grandes top 3.
- Tag visual por motivo de exclusión.

Elemento impactante:

- Switch de simulación para mostrar impacto al cambiar peso de scoring.

## 4.4 Pantalla D: Policy Brain

Propósito: hacer visible la gobernanza.

Componentes:

- Timeline de reglas aplicadas:
  - approval thresholds
  - restricted suppliers
  - category rules
  - geography rules
  - escalation rules
- Estado por regla:
  - pass
  - warning
  - fail

Elemento impactante:

- Modo Explain this decision que resume en lenguaje audit-ready por qué se incluyó o excluyó cada proveedor.

## 4.5 Pantalla E: Escalation Desk

Propósito: demostrar supervisión humana bien dirigida.

Componentes:

- Lista de escalaciones activas con:
  - rule_id
  - trigger
  - target
  - blocking true o false
- Botones de acción:
  - request clarification
  - send to procurement manager
  - send to head of category
- Semáforo de bloqueo de decisión.

Elemento impactante:

- Tarjeta grande Cannot Proceed con razones en orden de severidad.

## 4.6 Pantalla F: Audit Ledger

Propósito: cierre defensible para auditoría.

Componentes:

- Snapshot final de recomendación.
- Data sources consultados.
- Reglas verificadas.
- Proveedores evaluados y excluidos con motivo.
- Export de paquete JSON para evidencia.

Elemento impactante:

- Event trail cronológico tipo flight recorder.

---

## 5. Datos mockeados para frontend

## 5.1 Mock de lista de casos

```json
[
  {
    "request_id": "REQ-000004",
    "scenario": "contradictory",
    "status": "escalation_required",
    "confidence": 0.42,
    "category_l2": "Docking Stations",
    "country": "DE",
    "budget_amount": 25199.55,
    "currency": "EUR"
  },
  {
    "request_id": "REQ-000001",
    "scenario": "standard",
    "status": "decision_ready",
    "confidence": 0.88,
    "category_l2": "IT Project Management Services",
    "country": "ES",
    "budget_amount": 400000,
    "currency": "EUR"
  },
  {
    "request_id": "REQ-000002",
    "scenario": "missing_info",
    "status": "awaiting_clarification",
    "confidence": 0.31,
    "category_l2": "Cloud Compute",
    "country": "NL",
    "budget_amount": 14400,
    "currency": "EUR"
  }
]
```

## 5.2 Mock de request interpretada

```json
{
  "request_id": "REQ-000004",
  "request_text": "Need 240 docking stations... no exception.",
  "interpretation": {
    "category_l1": "IT",
    "category_l2": "Docking Stations",
    "quantity": 240,
    "unit_of_measure": "device",
    "budget_amount": 25199.55,
    "currency": "EUR",
    "required_by_date": "2026-03-20",
    "delivery_countries": ["DE"],
    "preferred_supplier_stated": "Dell Enterprise Europe"
  },
  "validation": {
    "completeness": "pass",
    "issues": [
      {
        "issue_id": "V-001",
        "severity": "critical",
        "type": "budget_insufficient"
      },
      {
        "issue_id": "V-002",
        "severity": "high",
        "type": "policy_conflict"
      },
      {
        "issue_id": "V-003",
        "severity": "high",
        "type": "lead_time_infeasible"
      }
    ]
  }
}
```

## 5.3 Mock de supplier comparison

```json
{
  "request_id": "REQ-000004",
  "supplier_shortlist": [
    {
      "rank": 1,
      "supplier_id": "SUP-0007",
      "supplier_name": "Bechtle Workplace Solutions",
      "policy_compliant": true,
      "total_price_eur": 35712,
      "expedited_lead_time_days": 18,
      "quality_score": 82,
      "risk_score": 19,
      "esg_score": 72,
      "composite_score": 79.4
    },
    {
      "rank": 2,
      "supplier_id": "SUP-0001",
      "supplier_name": "Dell Enterprise Europe",
      "policy_compliant": true,
      "total_price_eur": 37200,
      "expedited_lead_time_days": 17,
      "quality_score": 85,
      "risk_score": 15,
      "esg_score": 73,
      "composite_score": 78.9
    },
    {
      "rank": 3,
      "supplier_id": "SUP-0002",
      "supplier_name": "HP Enterprise Devices",
      "policy_compliant": true,
      "total_price_eur": 36828,
      "expedited_lead_time_days": 19,
      "quality_score": 83,
      "risk_score": 26,
      "esg_score": 66,
      "composite_score": 75.6
    }
  ],
  "excluded": [
    {
      "supplier_id": "SUP-0008",
      "supplier_name": "Computacenter Devices",
      "reason": "high_risk_and_not_preferred"
    }
  ]
}
```

## 5.4 Mock de escalaciones

```json
{
  "request_id": "REQ-000004",
  "escalations": [
    {
      "rule_id": "ER-001",
      "trigger": "missing_required_information_or_budget_mismatch",
      "target": "Requester Clarification",
      "blocking": true
    },
    {
      "rule_id": "ER-004",
      "trigger": "no_compliant_supplier_for_required_deadline",
      "target": "Head of Category",
      "blocking": true
    }
  ],
  "final_status": "cannot_proceed"
}
```

---

## 6. Estructura de componentes UI

## 6.1 Componentes globales

- AppShell
- TopStatusBar
- SideNav
- CaseSwitcher
- ActivityFeed

## 6.2 Componentes por dominio

Request:
- RawRequestCard
- ParsedFieldsGrid
- ValidationIssuesPanel

Suppliers:
- SupplierComparisonTable
- SupplierRankCard
- SupplierExclusionBadge

Policy:
- PolicyRuleTimeline
- RuleStatusPill
- ComplianceSummaryCard

Escalation:
- EscalationQueue
- EscalationActionPanel
- BlockingDecisionBanner

Audit:
- AuditEvidenceList
- DecisionRationaleCard
- ExportAuditPackageButton

---

## 7. Flujo visual sugerido para jurado

1. Entrar a Command Center y seleccionar REQ-000004.
2. Abrir Request Intelligence y mostrar contradicciones.
3. Ir a Supplier Arena y mostrar comparación con score.
4. Ir a Policy Brain y enseñar reglas activadas.
5. Abrir Escalation Desk y mostrar Cannot Proceed.
6. Cerrar con Audit Ledger y export de evidencia.

Narrativa de impacto:

- El sistema no adivina: evidencia.
- El sistema no improvisa: política.
- El sistema no fuerza decisión: escala cuando debe.

---

## 8. Responsive y accesibilidad

## 8.1 Responsive

- Desktop: layout 3 paneles (navegación, contenido, eventos).
- Tablet: 2 paneles colapsables.
- Mobile: navegación por tabs y cards resumidas.

## 8.2 Accesibilidad

- contraste AA mínimo
- navegación por teclado
- estados de severidad no solo por color (icono + texto)
- labels claros para acciones de escalación

---

## 9. Stack recomendado para implementación rápida

- Next.js o Vite + React
- Tailwind para velocidad de styling
- TanStack Table para comparativas complejas
- Recharts para KPIs y tendencia
- Zustand o Redux Toolkit para estado
- MSW o JSON Server para mocks locales

---

## 10. Plan de construcción en 3 etapas

Etapa 1
- AppShell + Command Center + mocks base

Etapa 2
- Request Intelligence + Supplier Arena + Policy Brain

Etapa 3
- Escalation Desk + Audit Ledger + polishing visual

---

## 11. Criterios para decir que el frontend está listo

1. Se puede contar el caso estándar de punta a punta en menos de 2 minutos.
2. Se puede contar un edge case con escalación bloqueante en menos de 2 minutos.
3. El jurado entiende por qué se recomendó o no se recomendó proveedor sin ver código.
4. El paquete de auditoría es exportable y legible.

---

## 12. Mensaje final de producto

Este frontend no es solo una capa de visualización.
Es el lugar donde el negocio puede confiar en decisiones de sourcing porque ve, entiende y audita cada paso del razonamiento.

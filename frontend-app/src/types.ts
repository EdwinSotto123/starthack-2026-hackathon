import requestsJsonRaw from '../data/requests.json?raw';

export interface Case {
  request_id: string;
  scenario: 'standard' | 'threshold' | 'contradictory' | 'missing_info' | 'restricted';
  status: 'decision_ready' | 'escalation_required' | 'awaiting_clarification' | 'cannot_proceed';
  confidence: number;
  category_l2: string;
  country: string;
  budget_amount: number;
  currency: string;
}

export interface RequestInterpretation {
  request_id: string;
  request_text: string;
  interpretation: {
    category_l1: string;
    category_l2: string;
    quantity: number;
    unit_of_measure: string;
    budget_amount: number;
    currency: string;
    required_by_date: string;
    delivery_countries: string[];
    preferred_supplier_stated: string;
  };
  validation: {
    completeness: string;
    issues: {
      issue_id: string;
      severity: 'critical' | 'high' | 'medium' | 'low';
      type: string;
    }[];
  };
}

export interface Supplier {
  rank: number;
  supplier_id: string;
  supplier_name: string;
  policy_compliant: boolean;
  total_price_eur: number;
  expedited_lead_time_days: number;
  quality_score: number;
  risk_score: number;
  esg_score: number;
  composite_score: number;
}

export interface SupplierComparison {
  request_id: string;
  supplier_shortlist: Supplier[];
  excluded: {
    supplier_id: string;
    supplier_name: string;
    reason: string;
  }[];
}

export interface Escalation {
  rule_id: string;
  trigger: string;
  target: string;
  blocking: boolean;
}

export interface EscalationData {
  request_id: string;
  escalations: Escalation[];
  final_status: string;
}

export interface NewRequestDraft {
  scenario: Case['scenario'];
  category_l2: string;
  country: string;
  budget_amount: number;
  currency: string;
  quantity: number;
  unit_of_measure: string;
  required_by_date: string;
  request_text: string;
  preferred_supplier_stated: string;
}

export interface NegotiationEvent {
  event_id: string;
  timestamp: string;
  supplier_id: string;
  supplier_name: string;
  event_type: 'rfq_sent' | 'quote_received' | 'counter_offer_sent' | 'counter_response' | 'meeting_scheduled' | 'clarification_request' | 'terms_accepted' | 'declined' | 'no_response';
  original_unit_price?: number;
  proposed_unit_price?: number;
  savings_pct?: number;
  message: string;
}

export interface NegotiationSupplierStatus {
  supplier_id: string;
  supplier_name: string;
  status: 'negotiating' | 'accepted' | 'declined' | 'no_response' | 'meeting_pending';
  original_total: number;
  negotiated_total: number;
  savings_pct: number;
  rounds_completed: number;
  last_activity: string;
  response_time_hours: number;
}

export interface NegotiationData {
  request_id: string;
  suppliers_contacted: number;
  responses_received: number;
  meetings_scheduled: number;
  clarifications_sent: number;
  best_savings_pct: number;
  avg_savings_pct: number;
  negotiation_status: 'in_progress' | 'completed' | 'awaiting_responses';
  timeline: NegotiationEvent[];
  supplier_statuses: NegotiationSupplierStatus[];
  total_original_value: number;
  total_negotiated_value: number;
  negotiation_started_at: string;
  negotiation_duration_hours: number;
}

export interface RequestFlowBundle {
  interpretation: RequestInterpretation;
  suppliers: SupplierComparison;
  escalations: EscalationData;
  negotiation: NegotiationData;
}

interface RawRequestRecord {
  request_id?: string;
  status?: string;
  scenario_tags?: string[];
  category_l1?: string;
  category_l2?: string;
  request_text?: string;
  currency?: string;
  budget_amount?: number | null;
  quantity?: number | null;
  unit_of_measure?: string;
  required_by_date?: string;
  delivery_countries?: string[];
  preferred_supplier_mentioned?: string | null;
  country?: string;
}

function stripComments(raw: string): string {
  return raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
}

function parseDatasetRequests(): RawRequestRecord[] {
  try {
    const cleaned = stripComments(requestsJsonRaw);
    const parsed = JSON.parse(cleaned) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is RawRequestRecord => typeof item === 'object' && item !== null);
  } catch {
    return [];
  }
}

function inferScenario(tags: string[] | undefined): Case['scenario'] {
  const lower = (tags ?? []).map((t) => t.toLowerCase());
  if (lower.includes('missing_info')) return 'missing_info';
  if (lower.includes('contradictory')) return 'contradictory';
  if (lower.includes('restricted')) return 'restricted';
  if (lower.includes('threshold')) return 'threshold';
  return 'standard';
}

function inferCaseStatus(record: RawRequestRecord, scenario: Case['scenario']): Case['status'] {
  const source = (record.status ?? '').toLowerCase();
  if (source.includes('pending') || source.includes('review')) return 'escalation_required';
  if (scenario === 'missing_info') return 'awaiting_clarification';
  if (scenario === 'restricted') return 'cannot_proceed';
  if (scenario === 'contradictory' || scenario === 'threshold') return 'escalation_required';
  return 'decision_ready';
}

function confidenceForStatus(status: Case['status']): number {
  if (status === 'decision_ready') return 0.86;
  if (status === 'escalation_required') return 0.51;
  if (status === 'awaiting_clarification') return 0.33;
  return 0.24;
}

function buildCaseFromRequest(record: RawRequestRecord): Case | null {
  if (!record.request_id || !record.category_l2 || !record.currency) {
    return null;
  }
  const scenario = inferScenario(record.scenario_tags);
  const status = inferCaseStatus(record, scenario);
  return {
    request_id: record.request_id,
    scenario,
    status,
    confidence: confidenceForStatus(status),
    category_l2: record.category_l2,
    country: record.country ?? record.delivery_countries?.[0] ?? 'DE',
    budget_amount: typeof record.budget_amount === 'number' ? record.budget_amount : 0,
    currency: record.currency,
  };
}

const DATASET_REQUESTS = parseDatasetRequests();

/** Authoritative scenario → status mapping. Used in App.tsx and CommandCenter.tsx. */
export const SCENARIO_STATUS_MAP: Record<Case['scenario'], Case['status']> = {
  standard: 'decision_ready',
  threshold: 'escalation_required',
  contradictory: 'escalation_required',
  missing_info: 'awaiting_clarification',
  restricted: 'cannot_proceed',
};

/** Authoritative scenario → confidence mapping. */
export const SCENARIO_CONFIDENCE_MAP: Record<Case['scenario'], number> = {
  standard: 0.87, threshold: 0.58, contradictory: 0.44, missing_info: 0.33, restricted: 0.21,
};

export const DATASET_CASES: Case[] = DATASET_REQUESTS
  .map(buildCaseFromRequest)
  .filter((item): item is Case => item !== null);

export const MOCK_CASES: Case[] = [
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
];

export const MOCK_INTERPRETATION: RequestInterpretation = {
  "request_id": "REQ-000004",
  "request_text": "Need 240 docking stations for the Berlin office by next Friday. Budget is tight, around 25k EUR. Prefer Dell Enterprise Europe but open to others if they are cheaper. No exception on the deadline.",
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
};

export const MOCK_SUPPLIERS: SupplierComparison = {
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
};

export const MOCK_ESCALATIONS: EscalationData = {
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
};

export const MOCK_INTERPRETATION_STANDARD: RequestInterpretation = {
  "request_id": "REQ-000001",
  "request_text": "Need IT project management support for a 6-month rollout in Madrid. Budget up to 400k EUR and start in early April.",
  "interpretation": {
    "category_l1": "Professional Services",
    "category_l2": "IT Project Management Services",
    "quantity": 1,
    "unit_of_measure": "engagement",
    "budget_amount": 400000,
    "currency": "EUR",
    "required_by_date": "2026-04-05",
    "delivery_countries": ["ES"],
    "preferred_supplier_stated": "None"
  },
  "validation": {
    "completeness": "pass",
    "issues": []
  }
};

export const MOCK_SUPPLIERS_STANDARD: SupplierComparison = {
  "request_id": "REQ-000001",
  "supplier_shortlist": [
    {
      "rank": 1,
      "supplier_id": "SUP-0011",
      "supplier_name": "Iberia PM Advisory",
      "policy_compliant": true,
      "total_price_eur": 387000,
      "expedited_lead_time_days": 10,
      "quality_score": 86,
      "risk_score": 14,
      "esg_score": 75,
      "composite_score": 83.7
    },
    {
      "rank": 2,
      "supplier_id": "SUP-0012",
      "supplier_name": "Nova Delivery Partners",
      "policy_compliant": true,
      "total_price_eur": 392000,
      "expedited_lead_time_days": 11,
      "quality_score": 84,
      "risk_score": 17,
      "esg_score": 72,
      "composite_score": 81.9
    },
    {
      "rank": 3,
      "supplier_id": "SUP-0013",
      "supplier_name": "Euro Program Services",
      "policy_compliant": true,
      "total_price_eur": 398500,
      "expedited_lead_time_days": 9,
      "quality_score": 82,
      "risk_score": 20,
      "esg_score": 69,
      "composite_score": 79.6
    }
  ],
  "excluded": [
    {
      "supplier_id": "SUP-0019",
      "supplier_name": "Legacy Contractors GmbH",
      "reason": "restricted_supplier"
    }
  ]
};

export const MOCK_ESCALATIONS_STANDARD: EscalationData = {
  "request_id": "REQ-000001",
  "escalations": [],
  "final_status": "decision_ready"
};

export const MOCK_INTERPRETATION_MISSING_INFO: RequestInterpretation = {
  "request_id": "REQ-000002",
  "request_text": "Need cloud compute resources ASAP for a new analytics workload in Amsterdam. Keep the cost low.",
  "interpretation": {
    "category_l1": "Cloud",
    "category_l2": "Cloud Compute",
    "quantity": 0,
    "unit_of_measure": "instance",
    "budget_amount": 14400,
    "currency": "EUR",
    "required_by_date": "2026-03-29",
    "delivery_countries": ["NL"],
    "preferred_supplier_stated": "None"
  },
  "validation": {
    "completeness": "warning",
    "issues": [
      {
        "issue_id": "V-010",
        "severity": "high",
        "type": "missing_required_information"
      },
      {
        "issue_id": "V-011",
        "severity": "medium",
        "type": "unclear_capacity_requirements"
      }
    ]
  }
};

export const MOCK_SUPPLIERS_MISSING_INFO: SupplierComparison = {
  "request_id": "REQ-000002",
  "supplier_shortlist": [
    {
      "rank": 1,
      "supplier_id": "SUP-0021",
      "supplier_name": "CloudWorks EU",
      "policy_compliant": false,
      "total_price_eur": 15200,
      "expedited_lead_time_days": 3,
      "quality_score": 79,
      "risk_score": 29,
      "esg_score": 70,
      "composite_score": 72.2
    },
    {
      "rank": 2,
      "supplier_id": "SUP-0022",
      "supplier_name": "Nimbus Platforms",
      "policy_compliant": true,
      "total_price_eur": 16120,
      "expedited_lead_time_days": 4,
      "quality_score": 82,
      "risk_score": 22,
      "esg_score": 74,
      "composite_score": 75.3
    }
  ],
  "excluded": [
    {
      "supplier_id": "SUP-0028",
      "supplier_name": "FastScale Ops",
      "reason": "insufficient_information_to_quote"
    }
  ]
};

export const MOCK_ESCALATIONS_MISSING_INFO: EscalationData = {
  "request_id": "REQ-000002",
  "escalations": [
    {
      "rule_id": "ER-001",
      "trigger": "missing_required_information",
      "target": "Requester Clarification",
      "blocking": true
    }
  ],
  "final_status": "awaiting_clarification"
};

export function generateNegotiationData(
  requestId: string,
  shortlist: Supplier[],
  _budgetAmount: number,
): NegotiationData {
  const baseDate = new Date('2026-03-18T09:00:00Z');
  const events: NegotiationEvent[] = [];
  const supplierStatuses: NegotiationSupplierStatus[] = [];

  shortlist.forEach((supplier, idx) => {
    const rfqTime = new Date(baseDate.getTime() + idx * 900_000);
    const responseDelay = (idx + 1) * 2.5;
    const responseTime = new Date(rfqTime.getTime() + responseDelay * 3_600_000);

    events.push({
      event_id: `N-${requestId}-${supplier.supplier_id}-01`,
      timestamp: rfqTime.toISOString(),
      supplier_id: supplier.supplier_id,
      supplier_name: supplier.supplier_name,
      event_type: 'rfq_sent',
      message: `RFQ proposal dispatched to ${supplier.supplier_name} with specification package and volume requirements.`,
    });

    const savingsBasis = Number(Math.max(0, (100 - supplier.composite_score) * 0.15 + idx * 0.8).toFixed(1));
    const quotedPrice = Math.round(supplier.total_price_eur * (1 - savingsBasis / 100));

    if (idx < shortlist.length - 1 || shortlist.length <= 3) {
      events.push({
        event_id: `N-${requestId}-${supplier.supplier_id}-02`,
        timestamp: responseTime.toISOString(),
        supplier_id: supplier.supplier_id,
        supplier_name: supplier.supplier_name,
        event_type: 'quote_received',
        original_unit_price: supplier.total_price_eur,
        proposed_unit_price: quotedPrice,
        savings_pct: savingsBasis,
        message: `${supplier.supplier_name} submitted quote: €${quotedPrice.toLocaleString()} with ${supplier.expedited_lead_time_days}-day lead time.`,
      });

      if (idx === 0) {
        const counterPrice = Math.round(quotedPrice * 0.94);
        const counterTime = new Date(responseTime.getTime() + 4 * 3_600_000);
        events.push({
          event_id: `N-${requestId}-${supplier.supplier_id}-03`,
          timestamp: counterTime.toISOString(),
          supplier_id: supplier.supplier_id,
          supplier_name: supplier.supplier_name,
          event_type: 'counter_offer_sent',
          proposed_unit_price: counterPrice,
          message: `Counter-offer sent to ${supplier.supplier_name}: €${counterPrice.toLocaleString()} (-6% volume discount) with 60-day payment terms.`,
        });

        const acceptTime = new Date(counterTime.getTime() + 6 * 3_600_000);
        const finalPrice = Math.round(counterPrice * 1.01);
        const finalSavings = Number(((1 - finalPrice / supplier.total_price_eur) * 100).toFixed(1));
        events.push({
          event_id: `N-${requestId}-${supplier.supplier_id}-04`,
          timestamp: acceptTime.toISOString(),
          supplier_id: supplier.supplier_id,
          supplier_name: supplier.supplier_name,
          event_type: 'terms_accepted',
          proposed_unit_price: finalPrice,
          savings_pct: finalSavings,
          message: `${supplier.supplier_name} accepted revised terms. Final price: €${finalPrice.toLocaleString()} (${finalSavings}% savings).`,
        });

        supplierStatuses.push({
          supplier_id: supplier.supplier_id,
          supplier_name: supplier.supplier_name,
          status: 'accepted',
          original_total: supplier.total_price_eur,
          negotiated_total: finalPrice,
          savings_pct: finalSavings,
          rounds_completed: 3,
          last_activity: acceptTime.toISOString(),
          response_time_hours: responseDelay,
        });
      } else if (idx === 1) {
        const meetTime = new Date(responseTime.getTime() + 5 * 3_600_000);
        events.push({
          event_id: `N-${requestId}-${supplier.supplier_id}-03`,
          timestamp: meetTime.toISOString(),
          supplier_id: supplier.supplier_id,
          supplier_name: supplier.supplier_name,
          event_type: 'meeting_scheduled',
          message: `Clarification meeting scheduled with ${supplier.supplier_name} to discuss SLA commitments and delivery timeline.`,
        });

        supplierStatuses.push({
          supplier_id: supplier.supplier_id,
          supplier_name: supplier.supplier_name,
          status: 'meeting_pending',
          original_total: supplier.total_price_eur,
          negotiated_total: quotedPrice,
          savings_pct: savingsBasis,
          rounds_completed: 2,
          last_activity: meetTime.toISOString(),
          response_time_hours: responseDelay,
        });
      } else {
        supplierStatuses.push({
          supplier_id: supplier.supplier_id,
          supplier_name: supplier.supplier_name,
          status: 'negotiating',
          original_total: supplier.total_price_eur,
          negotiated_total: quotedPrice,
          savings_pct: savingsBasis,
          rounds_completed: 1,
          last_activity: responseTime.toISOString(),
          response_time_hours: responseDelay,
        });
      }
    } else {
      events.push({
        event_id: `N-${requestId}-${supplier.supplier_id}-02`,
        timestamp: new Date(rfqTime.getTime() + 48 * 3_600_000).toISOString(),
        supplier_id: supplier.supplier_id,
        supplier_name: supplier.supplier_name,
        event_type: 'no_response',
        message: `No response from ${supplier.supplier_name} after 48-hour response window.`,
      });

      supplierStatuses.push({
        supplier_id: supplier.supplier_id,
        supplier_name: supplier.supplier_name,
        status: 'no_response',
        original_total: supplier.total_price_eur,
        negotiated_total: supplier.total_price_eur,
        savings_pct: 0,
        rounds_completed: 0,
        last_activity: rfqTime.toISOString(),
        response_time_hours: 0,
      });
    }
  });

  events.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  const responded = supplierStatuses.filter((s) => s.status !== 'no_response');
  const bestSavings = Math.max(...supplierStatuses.map((s) => s.savings_pct), 0);
  const avgSavings = responded.length
    ? Number((responded.reduce((sum, s) => sum + s.savings_pct, 0) / responded.length).toFixed(1))
    : 0;

  return {
    request_id: requestId,
    suppliers_contacted: shortlist.length,
    responses_received: responded.length,
    meetings_scheduled: supplierStatuses.filter((s) => s.status === 'meeting_pending').length,
    clarifications_sent: events.filter((e) => e.event_type === 'clarification_request').length,
    best_savings_pct: bestSavings,
    avg_savings_pct: avgSavings,
    negotiation_status: supplierStatuses.some((s) => s.status === 'accepted') ? 'completed' : 'in_progress',
    timeline: events,
    supplier_statuses: supplierStatuses,
    total_original_value: supplierStatuses.reduce((sum, s) => sum + s.original_total, 0),
    total_negotiated_value: supplierStatuses.reduce((sum, s) => sum + s.negotiated_total, 0),
    negotiation_started_at: events[0]?.timestamp ?? new Date().toISOString(),
    negotiation_duration_hours: 72,
  };
}

export const MOCK_FLOW_BY_REQUEST: Record<string, RequestFlowBundle> = {
  "REQ-000001": {
    interpretation: MOCK_INTERPRETATION_STANDARD,
    suppliers: MOCK_SUPPLIERS_STANDARD,
    escalations: MOCK_ESCALATIONS_STANDARD,
    negotiation: generateNegotiationData('REQ-000001', MOCK_SUPPLIERS_STANDARD.supplier_shortlist, 400000),
  },
  "REQ-000002": {
    interpretation: MOCK_INTERPRETATION_MISSING_INFO,
    suppliers: MOCK_SUPPLIERS_MISSING_INFO,
    escalations: MOCK_ESCALATIONS_MISSING_INFO,
    negotiation: generateNegotiationData('REQ-000002', MOCK_SUPPLIERS_MISSING_INFO.supplier_shortlist, 14400),
  },
  "REQ-000004": {
    interpretation: MOCK_INTERPRETATION,
    suppliers: MOCK_SUPPLIERS,
    escalations: MOCK_ESCALATIONS,
    negotiation: generateNegotiationData('REQ-000004', MOCK_SUPPLIERS.supplier_shortlist, 25199.55),
  },
};

function buildDatasetFlow(record: RawRequestRecord): RequestFlowBundle {
  const budget = typeof record.budget_amount === 'number' ? record.budget_amount : 0;
  const quantity = typeof record.quantity === 'number' ? record.quantity : 0;
  const requestId = record.request_id ?? 'REQ-UNKNOWN';
  const preferred = record.preferred_supplier_mentioned ?? 'None';
  const issues: RequestInterpretation['validation']['issues'] = [];

  if (budget <= 0) {
    issues.push({ issue_id: 'V-001', severity: 'high', type: 'missing_budget' });
  }
  if (quantity <= 0) {
    issues.push({ issue_id: 'V-002', severity: 'high', type: 'missing_quantity' });
  }
  if ((record.scenario_tags ?? []).includes('contradictory')) {
    issues.push({ issue_id: 'V-003', severity: 'critical', type: 'contradictory_request_details' });
  }
  if ((record.scenario_tags ?? []).includes('restricted')) {
    issues.push({ issue_id: 'V-004', severity: 'high', type: 'preferred_supplier_restricted' });
  }

  const completeness = issues.length === 0 ? 'pass' : issues.some((i) => i.severity === 'critical') ? 'fail' : 'warning';

  const interpretation: RequestInterpretation = {
    request_id: requestId,
    request_text: record.request_text ?? 'No request text provided.',
    interpretation: {
      category_l1: record.category_l1 ?? 'Unknown',
      category_l2: record.category_l2 ?? 'Unknown',
      quantity,
      unit_of_measure: record.unit_of_measure ?? 'unit',
      budget_amount: budget,
      currency: record.currency ?? 'EUR',
      required_by_date: record.required_by_date ?? 'N/A',
      delivery_countries: record.delivery_countries ?? [],
      preferred_supplier_stated: preferred,
    },
    validation: {
      completeness,
      issues,
    },
  };

  const fallbackSuppliers = MOCK_SUPPLIERS.supplier_shortlist.slice(0, 3).map((supplier, index) => ({
    ...supplier,
    rank: index + 1,
    composite_score: Number((supplier.composite_score - (index * 1.3)).toFixed(1)),
  }));

  const suppliers: SupplierComparison = {
    request_id: requestId,
    supplier_shortlist: fallbackSuppliers,
    excluded: issues.length
      ? [{ supplier_id: 'SUP-POLICY', supplier_name: 'Policy Exception Bucket', reason: 'validation_or_policy_issue_detected' }]
      : [],
  };

  const escalations: EscalationData = {
    request_id: requestId,
    escalations: issues.length
      ? [{ rule_id: 'ER-001', trigger: 'missing_or_conflicting_information', target: 'Requester Clarification', blocking: true }]
      : [],
    final_status: issues.length ? 'awaiting_clarification' : 'decision_ready',
  };

  const negotiation = generateNegotiationData(requestId, fallbackSuppliers, budget);

  return { interpretation, suppliers, escalations, negotiation };
}

export function getMockFlowForRequest(requestId: string): RequestFlowBundle {
  const datasetRecord = DATASET_REQUESTS.find((record) => record.request_id === requestId);
  if (datasetRecord) {
    return buildDatasetFlow(datasetRecord);
  }
  return MOCK_FLOW_BY_REQUEST[requestId] ?? MOCK_FLOW_BY_REQUEST['REQ-000004'];
}

export function buildFlowFromDraft(newCase: Case, draft: NewRequestDraft): RequestFlowBundle {
  const issues: RequestInterpretation['validation']['issues'] = [];

  if (draft.budget_amount <= 0) {
    issues.push({ issue_id: 'V-101', severity: 'high', type: 'missing_budget' });
  }
  if (draft.quantity <= 0) {
    issues.push({ issue_id: 'V-102', severity: 'high', type: 'missing_quantity' });
  }
  if (draft.scenario === 'contradictory') {
    issues.push({ issue_id: 'V-103', severity: 'critical', type: 'contradictory_request_details' });
  }
  if (draft.scenario === 'restricted') {
    issues.push({ issue_id: 'V-104', severity: 'high', type: 'preferred_supplier_restricted' });
  }

  const completeness = issues.length === 0 ? 'pass' : issues.some((i) => i.severity === 'critical') ? 'fail' : 'warning';

  const interpretation: RequestInterpretation = {
    request_id: newCase.request_id,
    request_text: draft.request_text || 'New request created from Request Intelligence form.',
    interpretation: {
      category_l1: 'Dynamic',
      category_l2: draft.category_l2,
      quantity: draft.quantity,
      unit_of_measure: draft.unit_of_measure || 'unit',
      budget_amount: draft.budget_amount,
      currency: draft.currency,
      required_by_date: draft.required_by_date,
      delivery_countries: [draft.country],
      preferred_supplier_stated: draft.preferred_supplier_stated || 'None',
    },
    validation: {
      completeness,
      issues,
    },
  };

  const suppliers: SupplierComparison = {
    request_id: newCase.request_id,
    supplier_shortlist: MOCK_SUPPLIERS.supplier_shortlist.map((item, index) => ({
      ...item,
      rank: index + 1,
      total_price_eur: Math.max(1000, Math.round((draft.budget_amount || 50000) * (0.88 + (index * 0.04)))),
      composite_score: Number((item.composite_score - (index * 1.1)).toFixed(1)),
      policy_compliant: draft.scenario !== 'restricted' && draft.scenario !== 'contradictory',
    })),
    excluded: draft.scenario === 'restricted'
      ? [{ supplier_id: 'SUP-RESTRICTED', supplier_name: draft.preferred_supplier_stated || 'Preferred Supplier', reason: 'restricted_supplier' }]
      : [],
  };

  const escalations: EscalationData = {
    request_id: newCase.request_id,
    escalations: issues.length
      ? [{ rule_id: 'ER-001', trigger: 'missing_or_conflicting_information', target: 'Requester Clarification', blocking: true }]
      : [],
    final_status: issues.length ? 'awaiting_clarification' : (newCase.status === 'decision_ready' ? 'decision_ready' : 'escalation_required'),
  };

  const negotiation = generateNegotiationData(newCase.request_id, suppliers.supplier_shortlist, draft.budget_amount);

  return { interpretation, suppliers, escalations, negotiation };
}

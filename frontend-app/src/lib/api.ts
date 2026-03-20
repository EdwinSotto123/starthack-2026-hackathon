/**
 * ChainIQ API Client
 * Connects to the FastAPI backend (Gemini 2.5 Flash + Python deterministic tools).
 * Falls back gracefully — if the backend is offline the app runs in Demo Mode.
 */

const API_BASE =
  (typeof import.meta !== 'undefined' && (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL) ||
  'https://chainiq-crud-api.azurewebsites.net';

// ─── Backend Types (SourcingDecision schema) ─────────────────────────────────

export interface BackendRequestInterpretation {
  category_l1: string;
  category_l2: string;
  quantity: number | null;
  unit_of_measure: string;
  budget_amount: number | null;
  currency: string;
  delivery_countries: string[];
  required_by_date: string | null;
  days_until_required: number | null;
  data_residency_required: boolean;
  esg_requirement: boolean;
  preferred_supplier_stated: string | null;
  incumbent_supplier: string | null;
  original_language: string;
  translated_summary: string | null;
}

export interface BackendValidationIssue {
  issue_id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  type: string;
  description: string;
  action_required: string;
}

export interface BackendValidation {
  completeness: 'pass' | 'fail';
  issues_detected: BackendValidationIssue[];
}

export interface BackendApprovalThreshold {
  threshold_id: string;
  basis: string;
  quotes_required: number;
  managed_by: string[];
  deviation_approval: string[];
}

export interface BackendPreferredSupplier {
  supplier: string;
  status: 'eligible' | 'restricted' | 'wrong_category' | 'wrong_region' | 'not_found' | 'not_applicable';
  is_preferred: boolean;
  covers_delivery_country: boolean;
  is_restricted: boolean;
  policy_note: string;
}

export interface BackendPolicyEvaluation {
  approval_threshold: BackendApprovalThreshold;
  preferred_supplier: BackendPreferredSupplier;
  category_rules_applied: string[];
  geography_rules_applied: string[];
}

export interface BackendSupplierInShortlist {
  rank: number;
  supplier_id: string;
  supplier_name: string;
  preferred: boolean;
  incumbent: boolean;
  pricing_tier_applied: string;
  unit_price: number;
  total_price: number;
  currency: string;
  standard_lead_time_days: number;
  expedited_lead_time_days: number;
  expedited_unit_price: number | null;
  expedited_total_price: number | null;
  quality_score: number;
  risk_score: number;
  esg_score: number;
  capacity_per_month: number | null;
  meets_lead_time: boolean;
  meets_budget: boolean;
  policy_compliant: boolean;
  covers_delivery_country: boolean;
  recommendation_note: string;
}

export interface BackendExcludedSupplier {
  supplier_id: string;
  supplier_name: string;
  reason: string;
}

export interface BackendEscalation {
  escalation_id: string;
  rule: string;
  trigger: string;
  escalate_to: string;
  blocking: boolean;
}

export interface BackendRecommendation {
  status: 'proceed' | 'proceed_with_conditions' | 'cannot_proceed';
  reason: string;
  recommended_supplier: string | null;
  recommended_supplier_rationale: string | null;
  minimum_budget_required: number | null;
  minimum_budget_currency: string | null;
}

export interface BackendAuditTrail {
  policies_checked: string[];
  supplier_ids_evaluated: string[];
  pricing_tiers_applied: string;
  data_sources_used: string[];
  historical_awards_consulted: boolean;
  historical_award_note: string | null;
}

export interface SourcingDecision {
  request_id: string;
  processed_at: string;
  request_interpretation: BackendRequestInterpretation;
  validation: BackendValidation;
  policy_evaluation: BackendPolicyEvaluation;
  supplier_shortlist: BackendSupplierInShortlist[];
  suppliers_excluded: BackendExcludedSupplier[];
  escalations: BackendEscalation[];
  recommendation: BackendRecommendation;
  audit_trail: BackendAuditTrail;
}

// ─── HTTP helper ──────────────────────────────────────────────────────────────

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${path}`);
  }
  return res.json() as Promise<T>;
}

// ─── Endpoints ────────────────────────────────────────────────────────────────

/** Verify backend is reachable. Resolves fast (~100ms). */
export async function checkHealth(): Promise<{
  status: string;
  suppliers_loaded: number;
  requests_loaded: number;
  pricing_rows: number;
}> {
  return apiFetch('/health');
}

/**
 * Paginated request list with full case fields.
 * Replaces the old getRequestIds() + N×getRawRequest() pattern.
 */
export async function getRequestsPaginated(params?: {
  page?: number;
  limit?: number;
  category_l2?: string;
  country?: string;
  scenario?: string;
}): Promise<{ total: number; page: number; limit: number; requests: Record<string, unknown>[] }> {
  const qs = new URLSearchParams();
  if (params?.page)        qs.set('page',        String(params.page));
  if (params?.limit)       qs.set('limit',       String(params.limit));
  if (params?.category_l2) qs.set('category_l2', params.category_l2);
  if (params?.country)     qs.set('country',     params.country);
  if (params?.scenario)    qs.set('scenario',    params.scenario);
  const q = qs.toString();
  return apiFetch(`/requests${q ? `?${q}` : ''}`);
}

export interface RequestsSummary {
  total: number;
  by_scenario: Record<string, number>;
  top_categories: { category_l2: string; count: number }[];
  top_countries: { country: string; count: number }[];
  total_budget_eur?: number;
}

/** Aggregate KPIs for the dashboard (covers all 304 requests, not just the loaded page). */
export async function getRequestsSummary(): Promise<RequestsSummary> {
  return apiFetch('/requests/summary');
}

/** Raw request record by ID. */
export async function getRawRequest(requestId: string): Promise<Record<string, unknown>> {
  return apiFetch(`/request/${requestId}`);
}

/**
 * Retrieve a cached SourcingDecision from the DB.
 * Returns { found: true, decision } if already processed, { found: false } otherwise.
 * Check this before starting a stream to avoid re-running Gemini.
 */
export async function getDecisionCache(requestId: string): Promise<
  { found: true; decision: SourcingDecision } | { found: false }
> {
  return apiFetch(`/request/${requestId}/decision`);
}

/** Category taxonomy L1 → L2[]. Use to populate dropdowns. */
export async function getCategories(): Promise<{ categories: Record<string, string[]> }> {
  return apiFetch('/categories');
}

/** Supplier list with optional filters and pagination. */
export async function getSuppliers(params?: {
  category_l2?: string;
  country?: string;
  preferred?: boolean;
  restricted?: boolean;
  page?: number;
  limit?: number;
}): Promise<{ total: number; suppliers: Record<string, unknown>[] }> {
  const qs = new URLSearchParams();
  if (params?.category_l2)          qs.set('category_l2', params.category_l2);
  if (params?.country)               qs.set('country',     params.country);
  if (params?.preferred !== undefined) qs.set('preferred', String(params.preferred));
  if (params?.restricted !== undefined) qs.set('restricted', String(params.restricted));
  if (params?.page)                  qs.set('page',        String(params.page));
  if (params?.limit)                 qs.set('limit',       String(params.limit));
  const q = qs.toString();
  return apiFetch(`/suppliers${q ? `?${q}` : ''}`);
}

/** Full detail for a single supplier by ID. */
export async function getSupplierById(supplierId: string): Promise<Record<string, unknown>> {
  return apiFetch(`/suppliers/${supplierId}`);
}

/**
 * Historical awards from the DB.
 * Filters: supplier_id, request_id, category_l2, country, awarded (true/false).
 */
export async function getHistoricalAwards(params?: {
  supplier_id?: string;
  request_id?: string;
  category_l2?: string;
  country?: string;
  awarded?: boolean;
}): Promise<{ total: number; awards: Record<string, unknown>[] }> {
  const qs = new URLSearchParams();
  if (params?.supplier_id)           qs.set('supplier_id',  params.supplier_id);
  if (params?.request_id)            qs.set('request_id',   params.request_id);
  if (params?.category_l2)           qs.set('category_l2',  params.category_l2);
  if (params?.country)               qs.set('country',      params.country);
  if (params?.awarded !== undefined)  qs.set('awarded',      String(params.awarded));
  const q = qs.toString();
  return apiFetch(`/historical-awards${q ? `?${q}` : ''}`);
}

/** Approval thresholds for EUR / CHF / USD. */
export async function getPoliciesThresholds(): Promise<{ approval_thresholds: Record<string, unknown>[] }> {
  return apiFetch('/policies/thresholds');
}

/** Escalation rules ER-001..ER-008. */
export async function getPoliciesEscalationRules(): Promise<{ escalation_rules: Record<string, unknown>[] }> {
  return apiFetch('/policies/escalation-rules');
}

/** Preferred suppliers by policy (with supplier_name). */
export async function getPoliciesPreferredSuppliers(): Promise<{ preferred_suppliers: Record<string, unknown>[] }> {
  return apiFetch('/policies/preferred-suppliers');
}

/** Restricted suppliers by policy (with supplier_name). */
export async function getPoliciesRestrictedSuppliers(): Promise<{ restricted_suppliers: Record<string, unknown>[] }> {
  return apiFetch('/policies/restricted-suppliers');
}

/** Category-specific rules (CR-XXX). Optional filters: category_l1, category_l2. */
export async function getPoliciesCategoryRules(params?: {
  category_l1?: string;
  category_l2?: string;
}): Promise<{ category_rules: Record<string, unknown>[] }> {
  const qs = new URLSearchParams();
  if (params?.category_l1) qs.set('category_l1', params.category_l1);
  if (params?.category_l2) qs.set('category_l2', params.category_l2);
  const q = qs.toString();
  return apiFetch(`/policies/category-rules${q ? `?${q}` : ''}`);
}

/** Geography-specific rules (GR-XXX). Optional filter: country. */
export async function getPoliciesGeographyRules(params?: {
  country?: string;
}): Promise<{ geography_rules: Record<string, unknown>[] }> {
  const qs = new URLSearchParams();
  if (params?.country) qs.set('country', params.country);
  const q = qs.toString();
  return apiFetch(`/policies/geography-rules${q ? `?${q}` : ''}`);
}

/** Persist a new sourcing request to the backend database. Fire-and-forget. */
export async function createRequest(body: {
  request_id: string;
  category_l2: string;
  country: string;
  budget_amount: number;
  currency: string;
  quantity: number;
  unit_of_measure: string;
  required_by_date: string;
  request_text: string;
  preferred_supplier_mentioned?: string | null;
  scenario_tags?: string[];
}): Promise<{ request_id: string }> {
  return apiFetch('/requests', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

/**
 * Main endpoint — triggers Gemini 2.5 Flash agent.
 * ⚠️  Takes 15–30 seconds. Always show a loading overlay before calling.
 */
export async function processRequest(params: {
  request_id?: string;
  free_text?: string;
}): Promise<SourcingDecision> {
  if (!params.request_id && !params.free_text) {
    throw new Error('Either request_id or free_text is required');
  }
  return apiFetch<SourcingDecision>('/process', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

// ─── SSE Stage Events (POST /process/stream) ─────────────────────────────────

export type StageId = 'intelligence' | 'governance' | 'sourcing' | 'decision';
export type StageStatus = 'success' | 'active' | 'warning' | 'error' | 'pending';

export interface StageEventActive {
  stage: StageId;
  status: 'active';
}

export interface StageEventCompleteIntelligence {
  stage: 'intelligence';
  status: 'complete';
}

export interface StageEventCompleteGovernance {
  stage: 'governance';
  status: 'complete' | 'warning';
  data: { policy_evaluation: BackendPolicyEvaluation };
}

export interface StageEventCompleteSourcing {
  stage: 'sourcing';
  status: 'complete';
  data: {
    supplier_shortlist: BackendSupplierInShortlist[];
    suppliers_excluded: BackendExcludedSupplier[];
  };
}

export interface StageEventCompleteDecision {
  stage: 'decision';
  status: 'complete' | 'error';
  data: {
    escalations: BackendEscalation[];
    recommendation: BackendRecommendation;
    audit_trail: BackendAuditTrail;
  };
}

export interface StageEventFinal {
  stage: 'final';
  status: 'complete';
  data: SourcingDecision;
}

export interface StageEventError {
  stage: 'error';
  message: string;
}

export type StageEvent =
  | StageEventActive
  | StageEventCompleteIntelligence
  | StageEventCompleteGovernance
  | StageEventCompleteSourcing
  | StageEventCompleteDecision
  | StageEventFinal
  | StageEventError;

/**
 * Stream a sourcing request via POST /process/stream (SSE).
 * Returns a cleanup function that aborts the stream.
 *
 * Event flow from the backend:
 *   1. intelligence:active       ← immediately
 *   2. intelligence:complete     ← after Phase 1 (~15–25 s)
 *   3. governance/sourcing/decision:active  ← simultaneously, Phase 2 starts
 *   4. governance/sourcing/decision:complete ← after Phase 2 (~5 s)
 *   5. final:complete            ← full SourcingDecision
 */
export function streamRequest(
  params: { request_id?: string; free_text?: string },
  onStageEvent: (event: StageEvent) => void,
  onComplete: (decision: SourcingDecision) => void,
  onError: (msg: string) => void,
): () => void {
  const controller = new AbortController();

  fetch(`${API_BASE}/process/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal: controller.signal,
  }).then(async (res) => {
    if (!res.ok) throw new Error(`API ${res.status}: /process/stream`);

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() ?? '';

      for (const part of parts) {
        if (!part.startsWith('data: ')) continue;
        const payload = JSON.parse(part.slice(6)) as StageEvent;

        if (payload.stage === 'final') {
          onComplete((payload as StageEventFinal).data);
        } else if (payload.stage === 'error') {
          onError((payload as StageEventError).message);
        } else {
          onStageEvent(payload);
        }
      }
    }
  }).catch((err) => {
    if (err.name !== 'AbortError') onError(String(err));
  });

  return () => controller.abort();
}

// ─── Mapping helpers (SourcingDecision → frontend Case fields) ────────────────

import type { Case, RequestFlowBundle, RequestInterpretation, SupplierComparison, EscalationData } from '../types';
import { generateNegotiationData } from '../types';

/**
 * Derive a Case status from a processed SourcingDecision.
 * Maps backend recommendation.status + escalations to the frontend status enum.
 */
export function mapDecisionToStatus(decision: SourcingDecision): Case['status'] {
  const hasBlocking = decision.escalations.some((e) => e.blocking);
  const status = decision.recommendation.status;

  if (status === 'cannot_proceed') return 'cannot_proceed';
  if (hasBlocking) return 'escalation_required';
  if (status === 'proceed_with_conditions') return 'escalation_required';
  if (decision.validation.completeness === 'fail') return 'awaiting_clarification';
  return 'decision_ready';
}

/** Confidence score derived from validation + escalation state. */
export function mapDecisionToConfidence(decision: SourcingDecision): number {
  const status = mapDecisionToStatus(decision);
  if (status === 'decision_ready') return 0.87;
  if (status === 'escalation_required') return 0.52;
  if (status === 'awaiting_clarification') return 0.33;
  return 0.22;
}

/**
 * Convert a full SourcingDecision (from /process or /process/stream final event)
 * into a RequestFlowBundle that the FlowDetail sub-components expect.
 */
export function sourcingDecisionToFlow(decision: SourcingDecision): RequestFlowBundle {
  const ri = decision.request_interpretation;

  const interpretation: RequestInterpretation = {
    request_id: decision.request_id,
    request_text:
      ri.translated_summary ??
      `${ri.category_l2} sourcing request — ${ri.delivery_countries.join(', ')}`,
    interpretation: {
      category_l1: ri.category_l1,
      category_l2: ri.category_l2,
      quantity: ri.quantity ?? 0,
      unit_of_measure: ri.unit_of_measure,
      budget_amount: ri.budget_amount ?? 0,
      currency: ri.currency,
      required_by_date: ri.required_by_date ?? 'N/A',
      delivery_countries: ri.delivery_countries,
      preferred_supplier_stated: ri.preferred_supplier_stated ?? 'None',
    },
    validation: {
      completeness: decision.validation.completeness,
      issues: decision.validation.issues_detected.map((i) => ({
        issue_id: i.issue_id,
        severity: i.severity,
        type: i.type,
      })),
    },
  };

  const shortlist = decision.supplier_shortlist.map((s) => ({
    rank: s.rank,
    supplier_id: s.supplier_id,
    supplier_name: s.supplier_name,
    policy_compliant: s.policy_compliant,
    total_price_eur: s.total_price,
    expedited_lead_time_days: s.expedited_lead_time_days,
    quality_score: s.quality_score,
    risk_score: s.risk_score,
    esg_score: s.esg_score,
    // composite = quality×0.45 + (100-risk)×0.35 + esg×0.20
    composite_score: Number(
      (s.quality_score * 0.45 + (100 - s.risk_score) * 0.35 + s.esg_score * 0.2).toFixed(1),
    ),
  }));

  const suppliers: SupplierComparison = {
    request_id: decision.request_id,
    supplier_shortlist: shortlist,
    excluded: decision.suppliers_excluded.map((e) => ({
      supplier_id: e.supplier_id,
      supplier_name: e.supplier_name,
      reason: e.reason,
    })),
  };

  const escalations: EscalationData = {
    request_id: decision.request_id,
    escalations: decision.escalations.map((e) => ({
      rule_id: e.rule,
      trigger: e.trigger,
      target: e.escalate_to,
      blocking: e.blocking,
    })),
    final_status: decision.recommendation.status,
  };

  const negotiation = generateNegotiationData(
    decision.request_id,
    shortlist,
    ri.budget_amount ?? 0,
  );

  return { interpretation, suppliers, escalations, negotiation };
}

// ─── Staff / Workers endpoints ────────────────────────────────────────────────

export interface StaffMember {
  user_id: number;
  email: string;
  full_name: string;
  role: string;
  avatar_url: string | null;
  created_at: string;
  last_login: string | null;
  assigned_requests: number;
  pending_count: number;
  completed_count: number;
  escalated_count: number;
}

export interface StaffRequest {
  request_id: string;
  title: string;
  status: string;
  category_l2: string | null;
  country: string | null;
  budget_amount: number | null;
  currency: string;
  created_at: string;
  required_by_date: string | null;
}

/** List all internal workers with assignment counts. */
export async function getStaff(): Promise<{ staff: StaffMember[]; total: number }> {
  return apiFetch('/staff');
}

/** Assign a request to a staff member. Pass user_id=null to unassign. */
export async function assignRequest(requestId: string, userId: number | null): Promise<{ request_id: string; assigned_to: number | null; updated: boolean }> {
  return apiFetch(`/requests/${requestId}/assign`, {
    method: 'PATCH',
    body: JSON.stringify({ user_id: userId }),
  });
}

/** Get all requests assigned to a specific worker. */
export async function getStaffRequests(userId: number): Promise<{ user: StaffMember; requests: StaffRequest[]; total: number }> {
  return apiFetch(`/staff/${userId}/requests`);
}

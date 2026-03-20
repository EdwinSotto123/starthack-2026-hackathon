import React, { useMemo } from 'react';
import { cn } from '../lib/utils';
import type { Case, RequestFlowBundle } from '../types';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  XCircle,
  ArrowRight,
  Lock,
  Globe,
  DollarSign,
  UserCheck,
  MessageSquare,
  AlertTriangle,
  Scale,
  MapPin,
  FileText,
  Ban,
} from 'lucide-react';

import policiesJsonRaw from '../../data/policies.json?raw';

/* --- Parse policies.json --- */
interface ApprovalThreshold {
  threshold_id: string;
  currency: string;
  min_amount?: number;
  max_amount?: number;
  min_value?: number;
  max_value?: number | null;
  min_supplier_quotes?: number;
  quotes_required?: number;
  managed_by?: string[];
  approvers?: string[];
  deviation_approval_required_from?: string[];
  policy_note?: string;
}

interface PreferredSupplier {
  supplier_id: string;
  supplier_name: string;
  category_l1: string;
  category_l2: string;
  region_scope: string[];
  policy_note: string;
}

interface RestrictedSupplier {
  supplier_id: string;
  supplier_name: string;
  category_l1: string;
  category_l2: string;
  restriction_scope: string[];
  restriction_reason: string;
}

interface CategoryRule {
  rule_id: string;
  category_l1: string;
  category_l2: string;
  rule_type: string;
  rule_text: string;
}

interface GeoRule {
  rule_id: string;
  country?: string;
  region?: string;
  countries?: string[];
  rule_type?: string;
  rule_text?: string;
  rule?: string;
  applies_to?: string[];
}

interface EscalationRule {
  rule_id: string;
  trigger: string;
  action: string;
  escalate_to?: string;
  escalation_target?: string;
}

interface PoliciesData {
  approval_thresholds: ApprovalThreshold[];
  preferred_suppliers: PreferredSupplier[];
  restricted_suppliers: RestrictedSupplier[];
  category_rules: CategoryRule[];
  geography_rules: GeoRule[];
  escalation_rules: EscalationRule[];
}

function loadPolicies(): PoliciesData {
  try {
    return JSON.parse(policiesJsonRaw) as PoliciesData;
  } catch {
    return {
      approval_thresholds: [],
      preferred_suppliers: [],
      restricted_suppliers: [],
      category_rules: [],
      geography_rules: [],
      escalation_rules: [],
    };
  }
}

const POLICIES = loadPolicies();

/* --- Evaluation engine --- */
interface EvalResult {
  id: string;
  name: string;
  status: 'pass' | 'warning' | 'fail';
  description: string;
  icon: React.ReactNode;
  section: string;
}

function evaluatePolicies(
  activeCase: Case | null,
  flow: RequestFlowBundle | null,
): EvalResult[] {
  if (!activeCase) return [];
  const results: EvalResult[] = [];
  const { currency, budget_amount, category_l2, country } = activeCase;

  /* 1. Approval threshold */
  const matchedThreshold = POLICIES.approval_thresholds.find((t) => {
    if (t.currency !== currency) return false;
    const min = t.min_amount ?? t.min_value ?? 0;
    const max = t.max_amount ?? t.max_value ?? Infinity;
    return budget_amount >= min && budget_amount <= max;
  });

  if (matchedThreshold) {
    const quotesNeeded = matchedThreshold.min_supplier_quotes ?? matchedThreshold.quotes_required ?? 1;
    const approvers = matchedThreshold.deviation_approval_required_from ?? matchedThreshold.approvers ?? [];
    const shortlistCount = flow?.suppliers?.supplier_shortlist?.length ?? 0;
    const quotesOk = shortlistCount >= quotesNeeded;

    results.push({
      id: matchedThreshold.threshold_id,
      name: 'Approval Threshold',
      status: quotesOk ? 'pass' : 'warning',
      description: quotesOk
        ? `Budget ${currency} ${budget_amount.toLocaleString()} within limit. ${quotesNeeded} quote(s) required, ${shortlistCount} available.`
        : `${quotesNeeded} quotes required for ${currency} ${budget_amount.toLocaleString()}, only ${shortlistCount} available. Needs deviation approval from ${approvers.join(', ') || 'manager'}.`,
      icon: <DollarSign className="w-4 h-4" />,
      section: 'threshold',
    });
  } else {
    results.push({
      id: 'AT-NA',
      name: 'Approval Threshold',
      status: 'warning',
      description: `No matching threshold for ${currency} ${budget_amount.toLocaleString()}. Manual review required.`,
      icon: <DollarSign className="w-4 h-4" />,
      section: 'threshold',
    });
  }

  /* 2. Restricted supplier check */
  const shortlist = flow?.suppliers?.supplier_shortlist ?? [];
  const restrictedHits = POLICIES.restricted_suppliers.filter((rs) => {
    const l2Match = rs.category_l2.toLowerCase() === category_l2.toLowerCase();
    const scopeMatch = rs.restriction_scope.includes('all') || rs.restriction_scope.some((s) => s.toLowerCase() === country.toLowerCase());
    const inShortlist = shortlist.some((s) => s.supplier_id === rs.supplier_id);
    return l2Match && scopeMatch && inShortlist;
  });

  if (restrictedHits.length > 0) {
    restrictedHits.forEach((rs) => {
      results.push({
        id: `RS-${rs.supplier_id}`,
        name: 'Restricted Supplier',
        status: 'fail',
        description: `${rs.supplier_name} is restricted for ${rs.category_l2} in ${rs.restriction_scope.join(', ')}. Reason: ${rs.restriction_reason}`,
        icon: <Ban className="w-4 h-4" />,
        section: 'restricted',
      });
    });
  } else {
    results.push({
      id: 'RS-OK',
      name: 'Restricted Supplier Check',
      status: 'pass',
      description: 'No restricted suppliers detected in the current shortlist.',
      icon: <ShieldCheck className="w-4 h-4" />,
      section: 'restricted',
    });
  }

  /* 3. Preferred supplier match */
  const preferredForCategory = POLICIES.preferred_suppliers.filter(
    (ps) => ps.category_l2.toLowerCase() === category_l2.toLowerCase(),
  );
  if (preferredForCategory.length > 0) {
    const preferredInShortlist = preferredForCategory.filter((ps) =>
      shortlist.some((s) => s.supplier_id === ps.supplier_id),
    );
    results.push({
      id: 'PS-CHK',
      name: 'Preferred Supplier',
      status: preferredInShortlist.length > 0 ? 'pass' : 'warning',
      description:
        preferredInShortlist.length > 0
          ? `${preferredInShortlist.map((p) => p.supplier_name).join(', ')} present in shortlist (preferred for ${category_l2}).`
          : `No preferred suppliers for ${category_l2} in current shortlist. Preferred: ${preferredForCategory.map((p) => p.supplier_name).join(', ')}.`,
      icon: <UserCheck className="w-4 h-4" />,
      section: 'preferred',
    });
  }

  /* 4. Category rules */
  const catRules = POLICIES.category_rules.filter(
    (cr) => cr.category_l2.toLowerCase() === category_l2.toLowerCase(),
  );
  catRules.forEach((cr) => {
    results.push({
      id: cr.rule_id,
      name: `Category: ${cr.rule_type.replace(/_/g, ' ')}`,
      status: 'warning',
      description: cr.rule_text,
      icon: <Scale className="w-4 h-4" />,
      section: 'category',
    });
  });

  /* 5. Geography rules */
  const geoRules = POLICIES.geography_rules.filter((gr) => {
    if (gr.country && gr.country.toLowerCase() === country.toLowerCase()) return true;
    if (gr.countries && gr.countries.some((c) => c.toLowerCase() === country.toLowerCase())) return true;
    return false;
  });
  geoRules.forEach((gr) => {
    results.push({
      id: gr.rule_id,
      name: `Geography: ${gr.rule_type ?? gr.region ?? 'Regional'}`,
      status: 'warning',
      description: gr.rule_text ?? gr.rule ?? 'Regional compliance check required.',
      icon: <MapPin className="w-4 h-4" />,
      section: 'geography',
    });
  });
  if (geoRules.length === 0) {
    results.push({
      id: 'GR-OK',
      name: 'Geography Check',
      status: 'pass',
      description: `No geography-specific rules triggered for ${country}.`,
      icon: <Globe className="w-4 h-4" />,
      section: 'geography',
    });
  }

  /* 6. Escalation triggers */
  const escalations = flow?.escalations?.escalations ?? [];
  const escalationRuleHits = POLICIES.escalation_rules.filter((er) => {
    if (activeCase.scenario === 'missing_info' && er.trigger === 'missing_required_information') return true;
    if (activeCase.scenario === 'restricted' && er.trigger === 'preferred_supplier_restricted') return true;
    if (activeCase.scenario === 'threshold' && er.trigger === 'value_exceeds_threshold') return true;
    if (escalations.some((e) => e.trigger.toLowerCase().includes(er.trigger.toLowerCase().slice(0, 15)))) return true;
    return false;
  });

  escalationRuleHits.forEach((er) => {
    results.push({
      id: er.rule_id,
      name: `Escalation: ${er.trigger.replace(/_/g, ' ')}`,
      status: 'fail',
      description: `Trigger: ${er.trigger}. Action: ${er.action}. Escalate to: ${er.escalate_to ?? er.escalation_target ?? 'N/A'}.`,
      icon: <AlertTriangle className="w-4 h-4" />,
      section: 'escalation',
    });
  });

  return results;
}

/* === POLICY BRAIN COMPONENT === */

interface PolicyBrainProps {
  mode?: 'policy' | 'compliance';
  activeCase?: Case | null;
  flow?: RequestFlowBundle | null;
}

export default function PolicyBrain({ mode = 'policy', activeCase = null, flow = null }: PolicyBrainProps) {
  const rules = useMemo(() => evaluatePolicies(activeCase, flow), [activeCase, flow]);

  const passCount = rules.filter((r) => r.status === 'pass').length;
  const warnCount = rules.filter((r) => r.status === 'warning').length;
  const failCount = rules.filter((r) => r.status === 'fail').length;
  const overallStatus: 'pass' | 'warning' | 'fail' = failCount > 0 ? 'fail' : warnCount > 0 ? 'warning' : 'pass';

  const headerTitle = mode === 'policy' ? 'Policy Workspace' : 'Compliance Workspace';
  const headerHint = mode === 'policy'
    ? 'Live evaluation of internal governance rules against the active request.'
    : 'Compliance feasibility check before commercial negotiation.';

  const matchedThreshold = activeCase
    ? POLICIES.approval_thresholds.find((t) => {
        if (t.currency !== activeCase.currency) return false;
        const min = t.min_amount ?? t.min_value ?? 0;
        const max = t.max_amount ?? t.max_value ?? Infinity;
        return activeCase.budget_amount >= min && activeCase.budget_amount <= max;
      })
    : null;

  const approvalLevel = matchedThreshold
    ? (matchedThreshold.deviation_approval_required_from?.[0] ??
       matchedThreshold.approvers?.[0] ??
       'Business')
    : 'Unknown';

  const managedBy = matchedThreshold
    ? (matchedThreshold.managed_by ?? matchedThreshold.approvers ?? []).join(', ')
    : '\u2014';

  return (
    <div className="p-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="bg-white rounded border border-slate-200 shadow-sm p-5 flex items-center justify-between">
        <div>
          <h2 className="font-display font-bold text-lg text-chain-black uppercase tracking-tight">{headerTitle}</h2>
          <p className="text-xs text-slate-500 mt-1">{headerHint}</p>
        </div>
        {activeCase && (
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-mono font-bold text-slate-400">{activeCase.request_id}</span>
            <span className={cn(
              'px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-wider',
              overallStatus === 'pass' ? 'bg-jade/10 text-jade' :
              overallStatus === 'warning' ? 'bg-amber/10 text-amber' :
              'bg-chain-red/10 text-chain-red'
            )}>
              {overallStatus === 'pass' ? 'All Clear' : overallStatus === 'warning' ? 'Warnings' : 'Blocked'}
            </span>
          </div>
        )}
      </div>

      {!activeCase && (
        <div className="bg-white rounded border border-slate-200 shadow-sm p-12 text-center">
          <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-400 font-medium">Select a request to evaluate policies.</p>
        </div>
      )}

      {activeCase && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Rule Timeline */}
          <div className="lg:col-span-2 bg-white rounded border border-slate-200 shadow-sm flex flex-col">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded bg-jade/10 text-jade">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h2 className="font-display font-bold text-lg text-chain-black">Policy Execution Timeline</h2>
              </div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{rules.length} Rules Evaluated</div>
            </div>

            <div className="p-8 relative">
              <div className="absolute left-[2.25rem] top-8 bottom-8 w-px bg-slate-100" />

              <div className="space-y-8">
                {rules.map((rule) => (
                  <div key={rule.id} className="relative flex gap-6 group">
                    <div className={cn(
                      "w-6 h-6 rounded-full flex items-center justify-center z-10 shrink-0 mt-1 transition-all duration-300",
                      rule.status === 'pass' ? "bg-jade shadow-sm" :
                      rule.status === 'warning' ? "bg-amber shadow-sm" :
                      "bg-chain-red shadow-sm"
                    )}>
                      {rule.status === 'pass' ? <CheckCircle2 className="w-3.5 h-3.5 text-white" /> :
                       rule.status === 'warning' ? <AlertCircle className="w-3.5 h-3.5 text-white" /> :
                       <XCircle className="w-3.5 h-3.5 text-white" />}
                    </div>

                    <div className="flex-1 p-4 rounded border border-slate-50 bg-slate-50/30 group-hover:border-slate-200 transition-all">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-400">{rule.icon}</span>
                          <h4 className="text-sm font-bold text-chain-black uppercase tracking-tight">{rule.name}</h4>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-slate-400">{rule.id}</span>
                      </div>
                      <p className="text-xs text-slate-500 font-medium">{rule.description}</p>
                      <div className="mt-3 flex items-center gap-2">
                        <span className={cn(
                          "text-[8px] font-bold px-1.5 py-0.5 rounded uppercase tracking-tighter",
                          rule.status === 'pass' ? "bg-jade/10 text-jade" :
                          rule.status === 'warning' ? "bg-amber/10 text-amber" :
                          "bg-chain-red/10 text-chain-red"
                        )}>
                          {rule.status}
                        </span>
                        <span className="text-[8px] text-slate-400 font-bold uppercase tracking-widest">{rule.section}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-8">
            <div className="bg-white rounded border border-slate-200 shadow-sm p-6 flex flex-col">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded bg-chain-black text-white">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <h2 className="font-display font-bold text-lg text-chain-black">Decision Context</h2>
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded border border-slate-100 bg-slate-50/50 relative">
                  <div className="absolute -left-1 top-4 bottom-4 w-1 bg-chain-red rounded-full" />
                  <p className="text-xs text-slate-600 leading-relaxed font-medium italic">
                    {overallStatus === 'fail'
                      ? `This request has ${failCount} blocking violation(s) that must be resolved before proceeding. ${warnCount > 0 ? `Additionally, ${warnCount} warning(s) require attention.` : ''}`
                      : overallStatus === 'warning'
                      ? `No blocking issues, but ${warnCount} policy warning(s) should be reviewed. The agent recommends human verification before final decision.`
                      : `All ${passCount} policy checks passed. This request is compliant and ready for the next stage.`}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Approval Level', value: approvalLevel, icon: UserCheck },
                    { label: 'Managed By', value: managedBy, icon: Lock },
                    { label: 'Country', value: activeCase.country, icon: Globe },
                    { label: 'Budget', value: `${activeCase.currency} ${activeCase.budget_amount.toLocaleString()}`, icon: DollarSign },
                  ].map((item, i) => (
                    <div key={i} className="p-3 rounded border border-slate-50 bg-slate-50/30">
                      <div className="flex items-center gap-2 mb-1">
                        <item.icon className="w-3 h-3 text-slate-400" />
                        <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{item.label}</span>
                      </div>
                      <p className="text-[10px] font-bold text-chain-black uppercase truncate">{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              <button className="mt-6 w-full py-3 rounded bg-chain-black text-white text-[10px] font-bold hover:bg-chain-red transition-all uppercase tracking-widest flex items-center justify-center gap-2">
                <span>Explain this decision</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className={cn(
              'bg-white rounded border shadow-sm p-6',
              overallStatus === 'fail' ? 'border-chain-red/20 bg-chain-red/[0.02]' :
              overallStatus === 'warning' ? 'border-amber/20 bg-amber/[0.02]' :
              'border-jade/20 bg-jade/[0.02]'
            )}>
              <div className="flex items-center gap-3 mb-4">
                {overallStatus === 'fail' ? <AlertCircle className="w-5 h-5 text-chain-red" /> :
                 overallStatus === 'warning' ? <AlertTriangle className="w-5 h-5 text-amber" /> :
                 <CheckCircle2 className="w-5 h-5 text-jade" />}
                <h3 className="font-display font-bold text-chain-black">Compliance Summary</h3>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-medium">Critical Violations</span>
                  <span className={cn('font-bold', failCount > 0 ? 'text-chain-red' : 'text-slate-400')}>{failCount}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-medium">Policy Warnings</span>
                  <span className={cn('font-bold', warnCount > 0 ? 'text-amber' : 'text-slate-400')}>{warnCount}</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500 font-medium">Rules Passed</span>
                  <span className="font-bold text-jade">{passCount}</span>
                </div>
                <div className="pt-3 border-t border-slate-100">
                  {overallStatus === 'fail' ? (
                    <div className="flex items-center gap-2 text-[10px] font-bold text-chain-red uppercase tracking-tight">
                      <XCircle className="w-3 h-3" />
                      <span>Decision Blocked {'\u2014'} {failCount} violation(s)</span>
                    </div>
                  ) : overallStatus === 'warning' ? (
                    <div className="flex items-center gap-2 text-[10px] font-bold text-amber uppercase tracking-tight">
                      <AlertCircle className="w-3 h-3" />
                      <span>Proceed with Caution {'\u2014'} {warnCount} warning(s)</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-[10px] font-bold text-jade uppercase tracking-tight">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>All Clear {'\u2014'} Compliant</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {matchedThreshold && (
              <div className="bg-white rounded border border-slate-200 shadow-sm p-6">
                <div className="flex items-center gap-3 mb-4">
                  <FileText className="w-5 h-5 text-slate-400" />
                  <h3 className="font-display font-bold text-chain-black text-sm">Threshold Reference</h3>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Threshold ID</span>
                    <span className="font-mono font-bold text-chain-black">{matchedThreshold.threshold_id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Range</span>
                    <span className="font-bold text-chain-black">
                      {matchedThreshold.currency} {(matchedThreshold.min_amount ?? matchedThreshold.min_value ?? 0).toLocaleString()} {'\u2014'} {((matchedThreshold.max_amount ?? matchedThreshold.max_value) ?? '\u221E').toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Quotes Required</span>
                    <span className="font-bold text-chain-black">{matchedThreshold.min_supplier_quotes ?? matchedThreshold.quotes_required ?? 1}</span>
                  </div>
                  {matchedThreshold.policy_note && (
                    <div className="pt-2 border-t border-slate-100">
                      <p className="text-[10px] text-slate-500 italic">{matchedThreshold.policy_note}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

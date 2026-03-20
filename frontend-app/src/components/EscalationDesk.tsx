import React from 'react';
import { EscalationData } from '../types';
import { cn } from '../lib/utils';
import {
  AlertTriangle,
  UserPlus,
  MessageSquare,
  ShieldAlert,
  Clock,
  Send,
  User,
  Lightbulb,
  FileEdit,
  Ban,
  DollarSign,
  Shield,
  MapPin,
  Package,
  CheckCircle2,
  ChevronRight,
} from 'lucide-react';

// ─── Trigger knowledge base ───────────────────────────────────────────────────

const TRIGGER_DETAILS: Record<string, {
  why: string;
  impact: string;
  solutions: { label: string; detail: string }[];
}> = {
  missing_required_information: {
    why: 'The request is missing critical fields (quantity, budget, delivery date, or specs) needed to evaluate suppliers.',
    impact: 'Cannot proceed to Supplier Arena — no baseline to score or compare against.',
    solutions: [
      { label: 'Contact requester', detail: 'Ask requester to update quantity, budget, or specs via the portal.' },
      { label: 'Fill defaults', detail: 'Use category averages as placeholders to proceed with provisional scoring.' },
    ],
  },
  missing_required_information_or_budget_mismatch: {
    why: 'Budget provided does not cover the requested quantity at market-rate pricing, OR key fields are missing.',
    impact: 'Supplier quotes will exceed budget. Negotiation cannot close within approved limits.',
    solutions: [
      { label: 'Increase budget', detail: 'Request budget amendment — minimum needed is shown in Pricing Board.' },
      { label: 'Reduce quantity', detail: 'Adjust quantity down to match the available budget at current market pricing.' },
      { label: 'Extend deadline', detail: 'Longer lead times may unlock lower pricing tiers from suppliers.' },
    ],
  },
  missing_or_conflicting_information: {
    why: 'Request contains contradictions (e.g., budget vs. quantity mismatch, restricted supplier preferred) or missing data.',
    impact: 'The system cannot confidently route the request. Automated scoring may produce unreliable results.',
    solutions: [
      { label: 'Review request text', detail: 'Go to Request Intelligence → Validation to see exact conflicts flagged.' },
      { label: 'Contact requester', detail: 'Ask requester to clarify contradictory parameters.' },
    ],
  },
  preferred_supplier_restricted: {
    why: "The requester's preferred supplier is on the restricted list (sanctions, compliance, or performance issues).",
    impact: 'Cannot award to preferred supplier without a policy override from Procurement Manager.',
    solutions: [
      { label: 'Use alternative supplier', detail: 'Proceed with next-ranked compliant supplier from the shortlist.' },
      { label: 'Request policy exception', detail: 'Submit override request to Procurement Manager with business justification.' },
    ],
  },
  value_exceeds_threshold: {
    why: 'Total value exceeds the approval threshold for this category. Requires higher-level authorization.',
    impact: 'Cannot finalize award without sign-off from Head of Strategic Sourcing.',
    solutions: [
      { label: 'Submit for approval', detail: 'Route to Head of Strategic Sourcing with negotiation results attached.' },
      { label: 'Split order', detail: 'Create multiple smaller POs under the threshold if category rules allow.' },
    ],
  },
  no_compliant_supplier_found: {
    why: 'No supplier in the database meets all policy requirements (compliance, region, capacity) for this request.',
    impact: 'Cannot proceed — no valid candidates to issue RFQ to.',
    solutions: [
      { label: 'Expand search criteria', detail: 'Relax region or capacity constraints to include more suppliers.' },
      { label: 'Onboard new supplier', detail: 'Head of Category can fast-track onboarding of a qualifying vendor.' },
    ],
  },
  no_compliant_supplier_for_required_deadline: {
    why: 'All eligible suppliers have lead times that exceed the requested delivery deadline.',
    impact: 'On-time delivery is not feasible. Expedited options may be available at premium cost.',
    solutions: [
      { label: 'Extend deadline', detail: 'Push delivery date to match the shortest available lead time.' },
      { label: 'Accept expedite cost', detail: 'Request premium/expedited delivery — typically +10–20% surcharge.' },
      { label: 'Partial delivery', detail: 'Split the order: deliver partial quantity on time, remainder later.' },
    ],
  },
  data_residency_constraint_conflict: {
    why: 'Request requires in-country data residency, but the shortlisted supplier(s) do not support it.',
    impact: 'Compliance failure. Cannot proceed without a supplier that guarantees local data hosting.',
    solutions: [
      { label: 'Filter by data residency', detail: 'Restrict shortlist to suppliers with data_residency_supported = true.' },
      { label: 'Request security review', detail: 'Security and Compliance team can evaluate if an exception applies.' },
    ],
  },
};

function getTriggerDetail(trigger: string) {
  const key = trigger.toLowerCase().replace(/\s+/g, '_');
  for (const [k, v] of Object.entries(TRIGGER_DETAILS)) {
    if (key.includes(k) || k.includes(key)) return v;
  }
  return {
    why: 'A policy engine rule flagged this request for human review before it can proceed.',
    impact: 'Request is paused at the current pipeline stage until a reviewer takes action.',
    solutions: [
      { label: 'Review policy rules', detail: 'Check Policies & Rules page for the matched rule criteria.' },
      { label: 'Contact category lead', detail: 'Escalate to the category lead for manual assessment.' },
    ],
  };
}

const TRIGGER_ICONS: Record<string, typeof AlertTriangle> = {
  missing: FileEdit,
  budget: DollarSign,
  restricted: Ban,
  threshold: DollarSign,
  supplier: Package,
  deadline: Clock,
  residency: MapPin,
  compliance: Shield,
};

function getTriggerIcon(trigger: string) {
  const t = trigger.toLowerCase();
  for (const [key, Icon] of Object.entries(TRIGGER_ICONS)) {
    if (t.includes(key)) return Icon;
  }
  return AlertTriangle;
}

// ─── All-clear state ──────────────────────────────────────────────────────────

function AllClear() {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="bg-white border border-jade/30 p-10 rounded-xl relative overflow-hidden shadow-sm">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-jade/5 blur-3xl rounded-full -mr-20" />
        <div className="flex items-center gap-8 relative z-10">
          <div className="w-20 h-20 rounded-2xl bg-jade flex items-center justify-center shadow-lg shadow-jade/20">
            <CheckCircle2 className="w-10 h-10 text-white" />
          </div>
          <div>
            <h2 className="font-display font-bold text-3xl text-chain-black uppercase tracking-tight">
              No Escalations Required
            </h2>
            <p className="text-slate-500 mt-2 max-w-xl text-sm leading-relaxed">
              All policy rules passed. This request can proceed to award without human intervention.
            </p>
          </div>
          <div className="ml-auto text-right">
            <div className="text-[10px] text-jade font-bold uppercase tracking-[0.2em] mb-2">Current Status</div>
            <div className="px-6 py-2 rounded bg-jade text-white text-xs font-bold uppercase tracking-widest shadow-sm">
              Clear to Proceed
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-8 shadow-sm text-center">
        <CheckCircle2 className="w-12 h-12 text-jade mx-auto mb-4" />
        <h3 className="font-display font-bold text-lg text-chain-black uppercase tracking-tight mb-2">
          Autonomous Decision Authorized
        </h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          The policy engine evaluated all rules (approval thresholds, supplier restrictions, geography, capacity)
          and found no violations. Go to Supplier Arena → Ranking to review the recommended supplier.
        </p>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function EscalationDesk({ data }: { data: EscalationData }) {
  // No escalations → show all-clear state
  if (data.escalations.length === 0) {
    return <AllClear />;
  }

  const blocking = data.escalations.filter((e) => e.blocking);
  const nonBlocking = data.escalations.filter((e) => !e.blocking);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Status banner */}
      <div className="bg-white border border-chain-red/30 p-10 rounded-xl relative overflow-hidden shadow-sm">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-chain-red/5 blur-3xl rounded-full -mr-20" />
        <div className="flex items-center gap-8 relative z-10">
          <div className="w-20 h-20 rounded-2xl bg-chain-red flex items-center justify-center shadow-lg shadow-chain-red/20">
            <ShieldAlert className="w-10 h-10 text-white" />
          </div>
          <div>
            <h2 className="font-display font-bold text-3xl text-chain-black uppercase tracking-tight">
              Human Intervention Required
            </h2>
            <p className="text-slate-500 mt-2 max-w-xl text-sm leading-relaxed">
              Autonomous decision-making is suspended. {blocking.length} blocking issue{blocking.length !== 1 ? 's' : ''} must
              be resolved before this request can proceed.
            </p>
          </div>
          <div className="ml-auto text-right shrink-0">
            <div className="text-[10px] text-chain-red font-bold uppercase tracking-[0.2em] mb-2">Current Status</div>
            <div className="px-6 py-2 rounded bg-chain-red text-white text-xs font-bold uppercase tracking-widest shadow-sm">
              {blocking.length} Blocking · {nonBlocking.length} Warning
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Escalation queue */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl flex flex-col shadow-sm">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded bg-amber/10 text-amber">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h2 className="font-display font-bold text-lg text-chain-black uppercase tracking-tight">Active Triggers</h2>
            </div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              {data.escalations.length} Issue{data.escalations.length !== 1 ? 's' : ''} Detected
            </span>
          </div>

          <div className="p-6 space-y-4">
            {data.escalations.map((esc) => {
              const detail = getTriggerDetail(esc.trigger);
              const TriggerIcon = getTriggerIcon(esc.trigger);
              return (
                <div
                  key={esc.rule_id}
                  className="rounded-xl bg-slate-50 border border-slate-100 hover:border-chain-red/30 transition-all overflow-hidden"
                >
                  <div className="flex items-start gap-6 p-6">
                    <div className={cn(
                      'w-12 h-12 rounded-lg flex items-center justify-center shrink-0',
                      esc.blocking ? 'bg-chain-red text-white' : 'bg-amber text-white',
                    )}>
                      <TriggerIcon className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1 gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-xs font-mono text-slate-400 shrink-0">{esc.rule_id}</span>
                          <h4 className="text-sm font-bold text-chain-black uppercase tracking-tight truncate">
                            {esc.trigger.replace(/_/g, ' ')}
                          </h4>
                        </div>
                        <span className={cn(
                          'text-[8px] font-bold px-2 py-0.5 rounded uppercase tracking-widest shrink-0',
                          esc.blocking ? 'bg-chain-red text-white' : 'bg-amber text-white',
                        )}>
                          {esc.blocking ? 'Blocking' : 'Warning'}
                        </span>
                      </div>
                      <div className="flex items-center gap-6 mt-2">
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Triggered 12m ago</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Target: {esc.target}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Why / Impact / Solutions */}
                  <div className="px-6 pb-5 space-y-3 border-t border-slate-100 pt-4 mx-6 mb-1">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 text-chain-red shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[9px] font-bold text-chain-red uppercase tracking-widest">Why is this blocked?</span>
                        <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">{detail.why}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[9px] font-bold text-amber uppercase tracking-widest">Impact on Pipeline</span>
                        <p className="text-[11px] text-slate-600 leading-relaxed mt-0.5">{detail.impact}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Lightbulb className="w-3.5 h-3.5 text-jade shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[9px] font-bold text-jade uppercase tracking-widest">Resolution Steps</span>
                        <div className="mt-1.5 space-y-1.5">
                          {detail.solutions.map((sol, si) => (
                            <div key={si} className="flex items-start gap-2 p-2 rounded bg-white border border-slate-100">
                              <span className="text-[10px] font-bold text-chain-red shrink-0">{si + 1}.</span>
                              <div>
                                <span className="text-[10px] font-bold text-chain-black">{sol.label}</span>
                                <span className="text-[10px] text-slate-500"> — {sol.detail}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action panel */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded bg-chain-black text-white">
              <UserPlus className="w-5 h-5" />
            </div>
            <h2 className="font-display font-bold text-lg text-chain-black uppercase tracking-tight">Resolution</h2>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed mb-5">
            Select a resolution path. The agent remains paused until stakeholders provide the required approvals.
          </p>

          <div className="space-y-3 flex-1">
            {[
              { label: 'Request Clarification', icon: MessageSquare, target: 'Requester', style: 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200' },
              { label: 'Escalate to Manager', icon: Send, target: 'Procurement Lead', style: 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200' },
              { label: 'Executive Approval', icon: ShieldAlert, target: 'Head of Category', style: 'bg-chain-black hover:bg-chain-red text-white border-transparent' },
            ].map((action, i) => (
              <button
                key={i}
                className={cn(
                  'w-full p-4 rounded-lg border flex items-center justify-between group transition-all duration-200',
                  action.style,
                )}
              >
                <div className="flex items-center gap-3">
                  <action.icon className="w-4 h-4" />
                  <div className="text-left">
                    <div className="text-xs font-bold uppercase tracking-tight">{action.label}</div>
                    <div className="text-[8px] font-bold opacity-60 uppercase tracking-widest mt-0.5">
                      Target: {action.target}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            ))}
          </div>

          {/* SLA countdown */}
          <div className="mt-6 pt-6 border-t border-slate-100">
            <SLACountdown />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── SLA countdown (live timer) ───────────────────────────────────────────────

function SLACountdown() {
  const [secs, setSecs] = React.useState(24 * 3600 - 6 * 60);

  React.useEffect(() => {
    const id = setInterval(() => setSecs((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, []);

  const h = String(Math.floor(secs / 3600)).padStart(2, '0');
  const m = String(Math.floor((secs % 3600) / 60)).padStart(2, '0');
  const s = String(secs % 60).padStart(2, '0');
  const urgent = secs < 3600;

  return (
    <div className={cn(
      'p-5 rounded-xl border border-dashed text-center',
      urgent ? 'bg-chain-red/5 border-chain-red/30' : 'bg-slate-50 border-slate-200',
    )}>
      <p className={cn('text-[10px] font-bold uppercase tracking-widest', urgent ? 'text-chain-red' : 'text-slate-400')}>
        SLA Countdown
      </p>
      <p className={cn('text-3xl font-display font-bold mt-1 tracking-tighter tabular-nums', urgent ? 'text-chain-red' : 'text-chain-black')}>
        {h}:{m}:{s}
      </p>
      <p className="text-[9px] text-slate-400 mt-1 font-bold uppercase tracking-widest">
        {urgent ? 'Urgent — SLA breach imminent' : 'Time remaining to resolve'}
      </p>
    </div>
  );
}

import React, { useMemo, useState, useEffect } from 'react';
import { Case, RequestFlowBundle, getMockFlowForRequest } from '../types';
import { cn } from '../lib/utils';
import type { StageId, StageStatus } from '../lib/api';
import { getRawRequest } from '../lib/api';
import {
  FileText,
  ShieldCheck,
  Users,
  AlertTriangle,
  History,
  ArrowRight,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Zap,
  MessageSquareQuote,
  Gavel,
  GitBranch,
  UserCheck,
} from 'lucide-react';

import RequestIntelligence from './RequestIntelligence';
import SupplierArena from './SupplierArena';
import PolicyBrain from './PolicyBrain';
import EscalationDesk from './EscalationDesk';
import AuditLedger from './AuditLedger';
import CaseBanner from './CaseBanner';
import CaseKPIs from './CaseKPIs';
import PipelineProgress from './PipelineProgress';
import CaseActionBar from './CaseActionBar';

// ─── Types ────────────────────────────────────────────────────────────────────

interface FlowDetailProps {
  activeCase: Case;
  flowOverrides?: Record<string, RequestFlowBundle>;
  /** Live stage statuses from SSE stream — overrides static STAGE_STATUS_MAP while streaming. */
  liveStageStatuses?: Record<StageId, StageStatus> | null;
  onBack: () => void;
}

interface Stage {
  id: StageId;
  name: string;
  icon: React.ElementType;
  description: string;
  /** Which sub-view to show when this stage is selected */
  defaultView: string;
}

// ─── Pipeline stages (4 — match SourcingDecision backend schema) ──────────────

const STAGES: Stage[] = [
  {
    id: 'intelligence',
    name: 'Request Intelligence',
    icon: FileText,
    description: 'NLP extraction · Validation',
    defaultView: 'intelligence',
  },
  {
    id: 'governance',
    name: 'Policy Governance',
    icon: Gavel,
    description: 'Thresholds · Restrictions · Rules',
    defaultView: 'governance-policy',
  },
  {
    id: 'sourcing',
    name: 'Supplier Arena',
    icon: Users,
    description: 'Eligibility · Pricing · Ranking',
    defaultView: 'sourcing-ranking',
  },
  {
    id: 'decision',
    name: 'Decision & Audit',
    icon: History,
    description: 'Escalations · Recommendation · Audit',
    defaultView: 'decision-escalation',
  },
];

// ─── Status per case type ─────────────────────────────────────────────────────
/**
 * Color legend (simplified, per user request):
 *   success → 🟢 green   — stage completed, all clear
 *   warning → 🟡 amber   — stage completed but issues found
 *   active  → 🟡 amber pulsing — currently being processed
 *   error   → 🔴 red     — stage blocked / cannot proceed
 *   pending → ⬜ gray    — not started yet
 */
const STAGE_STATUS_MAP: Record<Case['status'], Record<StageId, StageStatus>> = {
  decision_ready: {
    intelligence: 'success',
    governance: 'success',
    sourcing: 'success',
    decision: 'active',   // generating final audit report
  },
  escalation_required: {
    intelligence: 'success',
    governance: 'warning',  // completed, but policy issues detected
    sourcing: 'success',
    decision: 'active',     // escalation pending human action
  },
  awaiting_clarification: {
    intelligence: 'active', // stuck here — missing data
    governance: 'pending',
    sourcing: 'pending',
    decision: 'pending',
  },
  cannot_proceed: {
    intelligence: 'success',
    governance: 'error',    // hard policy violation — blocked
    sourcing: 'warning',    // ran but results are not usable
    decision: 'error',      // cannot proceed
  },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function mapEscalationToStage(trigger: string): StageId {
  const t = trigger.toLowerCase();
  if (t.includes('missing') || t.includes('information') || t.includes('budget')) return 'intelligence';
  if (t.includes('threshold') || t.includes('policy') || t.includes('restricted') || t.includes('residency') || t.includes('brand')) return 'governance';
  if (t.includes('supplier') || t.includes('deadline') || t.includes('capacity')) return 'sourcing';
  return 'decision';
}

/** Stage node style based on status */
function stageNodeClass(status: StageStatus, selected: boolean): string {
  const base = 'w-20 h-20 rounded-2xl border-2 flex items-center justify-center transition-all duration-500 relative cursor-pointer';
  const ring = selected ? 'ring-2 ring-offset-2 ring-slate-400' : '';

  if (status === 'success') return cn(base, ring, 'bg-jade border-jade text-white shadow-md shadow-jade/20');
  if (status === 'active')  return cn(base, ring, 'bg-amber border-amber text-white shadow-md shadow-amber/30 animate-pulse');
  if (status === 'warning') return cn(base, ring, 'bg-amber/20 border-amber text-amber');
  if (status === 'error')   return cn(base, ring, 'bg-chain-red border-chain-red text-white shadow-md shadow-chain-red/20');
  return cn(base, ring, 'bg-white border-slate-200 text-slate-300'); // pending
}

/** Badge inside stage node */
function StageBadge({ status }: { status: StageStatus }) {
  if (status === 'success') return (
    <div className="absolute -top-2 -right-2 w-6 h-6 bg-jade rounded-full border-2 border-white flex items-center justify-center shadow-sm">
      <CheckCircle2 className="w-3.5 h-3.5 text-white" />
    </div>
  );
  if (status === 'warning') return (
    <div className="absolute -top-2 -right-2 w-6 h-6 bg-amber rounded-full border-2 border-white flex items-center justify-center shadow-sm">
      <AlertCircle className="w-3.5 h-3.5 text-white" />
    </div>
  );
  if (status === 'error') return (
    <div className="absolute -top-2 -right-2 w-6 h-6 bg-chain-red rounded-full border-2 border-white flex items-center justify-center shadow-sm">
      <XCircle className="w-3.5 h-3.5 text-white" />
    </div>
  );
  return null;
}

// ─── Detail renderer (keyed by view string) ───────────────────────────────────

function renderDetail(view: string, flow: RequestFlowBundle, activeCase: Case, requestTextOverride?: string) {
  switch (view) {
    case 'intelligence': {
      const data = requestTextOverride
        ? { ...flow.interpretation, request_text: requestTextOverride }
        : flow.interpretation;
      return <RequestIntelligence data={data} />;
    }
    case 'governance-policy': return <PolicyBrain mode="policy" activeCase={activeCase} flow={flow} />;
    case 'governance-rules':  return <PolicyBrain mode="compliance" activeCase={activeCase} flow={flow} />;
    case 'sourcing-eligibility': return <SupplierArena data={flow.suppliers} mode="eligibility" />;
    case 'sourcing-pricing':  return <SupplierArena data={flow.suppliers} mode="pricing" />;
    case 'sourcing-ranking':  return <SupplierArena data={flow.suppliers} mode="ranking" />;
    case 'decision-escalation': return <EscalationDesk data={flow.escalations} />;
    case 'decision-audit':    return <AuditLedger />;
    default: return null;
  }
}

/** Sub-view tabs per stage */
const STAGE_VIEWS: Record<StageId, { id: string; label: string }[]> = {
  intelligence: [{ id: 'intelligence', label: 'Request & Validation' }],
  governance: [
    { id: 'governance-policy', label: 'Approval Threshold' },
    { id: 'governance-rules', label: 'Category & Geo Rules' },
  ],
  sourcing: [
    { id: 'sourcing-ranking', label: 'Ranking' },
    { id: 'sourcing-pricing', label: 'Pricing' },
    { id: 'sourcing-eligibility', label: 'Eligibility' },
  ],
  decision: [
    { id: 'decision-escalation', label: 'Escalations' },
    { id: 'decision-audit', label: 'Audit Trail' },
  ],
};

// ─── Main component ───────────────────────────────────────────────────────────

export default function FlowDetail({ activeCase, flowOverrides = {}, liveStageStatuses, onBack }: FlowDetailProps) {
  const [activeStage, setActiveStage] = useState<StageId>('sourcing');
  const [activeView, setActiveView] = useState('sourcing-ranking');
  const [commentCount, setCommentCount] = useState(0);

  const flow = useMemo(
    () => flowOverrides[activeCase.request_id] ?? getMockFlowForRequest(activeCase.request_id),
    [activeCase.request_id, flowOverrides],
  );

  const stageStatuses = useMemo(
    () => liveStageStatuses ?? STAGE_STATUS_MAP[activeCase.status],
    [liveStageStatuses, activeCase.status],
  );

  const isStreaming = liveStageStatuses !== null && liveStageStatuses !== undefined;

  /** Stages enriched with their computed status */
  const stages = useMemo(
    () => STAGES.map((s) => ({ ...s, status: stageStatuses[s.id] })),
    [stageStatuses],
  );

  /** Blocking escalations keyed by stage */
  const escalationBranches = useMemo(() => {
    const branches: Record<string, typeof flow.escalations.escalations> = {};
    flow.escalations.escalations.forEach((esc) => {
      if (esc.blocking) {
        const sid = mapEscalationToStage(esc.trigger);
        (branches[sid] ??= []).push(esc);
      }
    });
    return branches;
  }, [flow.escalations.escalations]);

  const [liveRequestText, setLiveRequestText] = useState<string | null>(null);

  useEffect(() => {
    setLiveRequestText(null);
    getRawRequest(activeCase.request_id)
      .then((raw) => {
        const text = (raw as Record<string, unknown>).request_text;
        if (typeof text === 'string' && text.trim()) {
          setLiveRequestText(text.trim());
        }
      })
      .catch(() => { /* silently fall back to mock text */ });
  }, [activeCase.request_id]);

  // Auto-select the most relevant stage on load
  useEffect(() => {
    const auto: Record<Case['status'], StageId> = {
      decision_ready: 'sourcing',
      escalation_required: 'decision',
      awaiting_clarification: 'intelligence',
      cannot_proceed: 'decision',
    };
    const stage = auto[activeCase.status];
    setActiveStage(stage);
    setActiveView(STAGES.find((s) => s.id === stage)!.defaultView);
  }, [activeCase.request_id, activeCase.status]);

  function handleStageClick(stage: Stage) {
    setActiveStage(stage.id);
    setActiveView(stage.defaultView);
  }

  const currentViews = STAGE_VIEWS[activeStage];

  return (
    <div className="flex flex-col min-h-full animate-in fade-in duration-500 bg-chain-gray">

      {/* ── Header strips ─────────────────────────────────────────────────── */}
      <CaseBanner activeCase={activeCase} onBack={onBack} />
      <CaseKPIs flow={flow} />
      <PipelineProgress stages={stages} activeCase={activeCase} escalationCount={flow.escalations.escalations.length} />
      <CaseActionBar
        activeCase={activeCase}
        onViewEscalations={() => { setActiveStage('decision'); setActiveView('decision-escalation'); }}
        onViewMissingFields={() => { setActiveStage('intelligence'); setActiveView('intelligence'); }}
        onApprove={() => { setActiveStage('sourcing'); setActiveView('sourcing-ranking'); }}
      />

      {/* ── Decision Control Tower ─────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 px-8 py-8 shadow-sm">
        {/* Title */}
        <div className="flex items-center gap-4 mb-10">
          <div className="w-12 h-12 bg-chain-red rounded-xl flex items-center justify-center shadow-lg shadow-chain-red/20">
            <Zap className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="font-display font-bold text-2xl text-chain-black tracking-tight uppercase">
              Decision Control Tower
            </h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.3em] mt-1">
              {flow.interpretation.request_id} · {isStreaming ? (
                <span className="text-amber">Processing — Gemini agent running…</span>
              ) : 'Click a stage to inspect its output'}
            </p>
          </div>

          {/* Legend */}
          <div className="ml-auto flex items-center gap-4">
            {[
              { color: 'bg-jade', label: 'Completed' },
              { color: 'bg-amber', label: 'In Progress / Issues' },
              { color: 'bg-chain-red', label: 'Blocked' },
              { color: 'bg-slate-200', label: 'Pending' },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-1.5">
                <div className={cn('w-3 h-3 rounded-full', item.color)} />
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 4 Stage nodes */}
        <div className="flex items-start justify-center gap-0 max-w-4xl mx-auto">
          {stages.map((stage, idx) => (
            <React.Fragment key={stage.id}>
              {/* Stage card */}
              <div className="flex flex-col items-center gap-3 w-44">
                <div
                  className={stageNodeClass(stage.status, activeStage === stage.id)}
                  onClick={() => handleStageClick(stage)}
                  role="button"
                  aria-label={`View ${stage.name}`}
                >
                  <stage.icon className="w-8 h-8" />
                  <StageBadge status={stage.status} />
                </div>

                {/* Name + description */}
                <div className="text-center px-2">
                  <p className={cn(
                    'text-[10px] font-bold uppercase tracking-widest',
                    stage.status === 'error' ? 'text-chain-red' :
                    stage.status === 'active' || stage.status === 'warning' ? 'text-amber' :
                    stage.status === 'success' ? 'text-jade' :
                    'text-slate-400',
                  )}>
                    {stage.name}
                  </p>
                  <p className="text-[8px] text-slate-400 mt-0.5 leading-tight">{stage.description}</p>
                </div>

                {/* Escalation branch — red fork for blocked stages */}
                {escalationBranches[stage.id] && (
                  <div className="flex flex-col items-center animate-in slide-in-from-top duration-500">
                    <div className="w-0.5 h-5 bg-gradient-to-b from-chain-red/30 to-chain-red" />
                    <div className="w-6 h-6 rounded-full bg-chain-red border-2 border-white shadow flex items-center justify-center animate-pulse">
                      <GitBranch className="w-3 h-3 text-white" />
                    </div>
                    <div className="w-0.5 h-3 bg-chain-red" />
                    <div className="bg-chain-red/5 border-2 border-chain-red/30 rounded-xl px-3 py-2 max-w-[150px] text-center">
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <AlertTriangle className="w-3 h-3 text-chain-red" />
                        <span className="text-[8px] font-black text-chain-red uppercase tracking-widest">Blocked</span>
                      </div>
                      {escalationBranches[stage.id].map((esc) => (
                        <div key={esc.rule_id} className="mt-1">
                          <div className="flex items-center justify-center gap-1">
                            <UserCheck className="w-3 h-3 text-chain-red" />
                            <span className="text-[9px] text-chain-red font-bold leading-tight">{esc.target}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Connector */}
              {idx < stages.length - 1 && (
                <div className="flex items-center mt-10 flex-1">
                  <div className={cn(
                    'h-0.5 flex-1 rounded-full',
                    stage.status === 'success' ? 'bg-jade/40' :
                    stage.status === 'error' ? 'bg-chain-red/30' :
                    'bg-slate-200',
                  )} />
                  <ArrowRight className={cn(
                    'w-4 h-4 -ml-1 shrink-0',
                    stage.status === 'success' ? 'text-jade/40' : 'text-slate-200',
                  )} />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* ── Agent Workspace ────────────────────────────────────────────────── */}
      <div className="flex flex-col">
        {/* Workspace header */}
        <div className="bg-white border-b border-slate-200 px-8 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* Active stage indicator */}
            <div className="flex items-center gap-2">
              <div className={cn(
                'w-2 h-2 rounded-full',
                stageStatuses[activeStage] === 'success' ? 'bg-jade' :
                stageStatuses[activeStage] === 'error' ? 'bg-chain-red' :
                stageStatuses[activeStage] === 'active' || stageStatuses[activeStage] === 'warning' ? 'bg-amber animate-pulse' :
                'bg-slate-300',
              )} />
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                {STAGES.find((s) => s.id === activeStage)?.name}
              </span>
            </div>

            {/* Sub-view tabs */}
            {currentViews.length > 1 && (
              <>
                <div className="h-4 w-px bg-slate-200" />
                <div className="flex gap-1">
                  {currentViews.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => setActiveView(v.id)}
                      className={cn(
                        'px-3 py-1 rounded text-[10px] font-bold uppercase tracking-widest transition-colors',
                        activeView === v.id
                          ? 'bg-chain-black text-white'
                          : 'text-slate-500 hover:bg-slate-50',
                      )}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCommentCount((p) => p + 1)}
              className="flex items-center gap-2 px-3 py-1.5 rounded border border-slate-200 text-[10px] font-bold uppercase tracking-widest text-slate-500 hover:bg-slate-50 transition-colors"
            >
              <MessageSquareQuote className="w-3.5 h-3.5" />
              Comment ({commentCount})
            </button>
            <button className="flex items-center gap-2 px-3 py-1.5 rounded bg-chain-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-chain-red transition-colors">
              <ShieldCheck className="w-3.5 h-3.5" />
              Override Decision
            </button>
          </div>
        </div>

        {/* Detail panel */}
        <div className="bg-chain-gray">
          <div className="max-w-7xl mx-auto p-8">
            {renderDetail(activeView, flow, activeCase, liveRequestText ?? undefined)}
          </div>
        </div>
      </div>
    </div>
  );
}

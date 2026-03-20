import React, { useMemo } from 'react';
import type { Case, RequestFlowBundle } from '../types';
import { getMockFlowForRequest, SCENARIO_STATUS_MAP } from '../types';
import type { RequestsSummary } from '../lib/api';
import { cn } from '../lib/utils';
import {
  Plus,
  ArrowUpRight,
  Search,
  TrendingUp,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  Activity,
  BarChart3,
  Users,
  Bot,
} from 'lucide-react';

interface CommandCenterProps {
  cases: Case[];
  requestsSummary?: RequestsSummary | null;
  onSelectCase: (c: Case) => void;
  onQuickCreate: () => void;
  onOpenFlow: (c: Case) => void;
  flowOverrides?: Record<string, RequestFlowBundle>;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  decision_ready: { label: 'Decision Ready', color: 'text-jade', bg: 'bg-jade/10', icon: CheckCircle2 },
  escalation_required: { label: 'Escalated', color: 'text-chain-red', bg: 'bg-chain-red/10', icon: AlertTriangle },
  awaiting_clarification: { label: 'Awaiting Info', color: 'text-amber', bg: 'bg-amber/10', icon: Clock },
  cannot_proceed: { label: 'Blocked', color: 'text-chain-black', bg: 'bg-chain-black/10', icon: XCircle },
};

export default function CommandCenter({ cases, requestsSummary, onSelectCase, onQuickCreate, onOpenFlow, flowOverrides = {} }: CommandCenterProps) {
  // Use summary counts when available (covers all 304 requests), fallback to visible cases
  const summaryByStatus = useMemo(() => {
    if (!requestsSummary?.by_scenario) return null;
    const counts: Record<string, number> = { decision_ready: 0, escalation_required: 0, awaiting_clarification: 0, cannot_proceed: 0 };
    for (const [scenario, count] of Object.entries(requestsSummary.by_scenario)) {
      const status = SCENARIO_STATUS_MAP[scenario as Case['scenario']];
      if (status) counts[status] = (counts[status] ?? 0) + count;
    }
    return counts;
  }, [requestsSummary]);

  const decisionReady = summaryByStatus?.decision_ready ?? cases.filter((c) => c.status === 'decision_ready').length;
  const escalated = summaryByStatus?.escalation_required ?? cases.filter((c) => c.status === 'escalation_required').length;
  const awaiting = summaryByStatus?.awaiting_clarification ?? cases.filter((c) => c.status === 'awaiting_clarification').length;
  const blocked = summaryByStatus?.cannot_proceed ?? cases.filter((c) => c.status === 'cannot_proceed').length;
  const totalRequests = requestsSummary?.total ?? cases.length;
  const avgConfidence = Math.round((cases.reduce((sum, c) => sum + c.confidence, 0) / Math.max(cases.length, 1)) * 100);

  const operationsSummary = useMemo(() => {
    let totalNegotiations = 0;
    let totalSavings = 0;
    let totalEscalations = 0;
    let totalSuppliers = 0;
    let savingsCount = 0;

    for (const c of cases) {
      const flow = flowOverrides[c.request_id] ?? getMockFlowForRequest(c.request_id);
      totalNegotiations += flow.negotiation.responses_received;
      totalEscalations += flow.escalations.escalations.length;
      totalSuppliers += flow.suppliers.supplier_shortlist.length;
      if (flow.negotiation.best_savings_pct > 0) {
        totalSavings += flow.negotiation.best_savings_pct;
        savingsCount++;
      }
    }

    return {
      totalNegotiations,
      avgSavings: savingsCount > 0 ? Math.round(totalSavings / savingsCount * 10) / 10 : 0,
      totalEscalations,
      totalSuppliers,
    };
  }, [cases, flowOverrides]);

  const [searchTerm, setSearchTerm] = React.useState('');
  const filteredCases = useMemo(() => {
    if (!searchTerm.trim()) return cases;
    const q = searchTerm.toLowerCase();
    return cases.filter(
      (c) =>
        c.request_id.toLowerCase().includes(q) ||
        c.category_l2.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.status.toLowerCase().includes(q),
    );
  }, [cases, searchTerm]);

  const recentActivity = useMemo(() => {
    const priority: Record<string, number> = {
      escalation_required: 0,
      cannot_proceed: 1,
      awaiting_clarification: 2,
      decision_ready: 3,
    };
    return [...cases]
      .sort((a, b) => (priority[a.status] ?? 9) - (priority[b.status] ?? 9))
      .slice(0, 5);
  }, [cases]);

  return (
    <div className="p-8 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-2xl text-chain-black uppercase tracking-tight">Operations Dashboard</h1>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">Summary of all sourcing operations</p>
        </div>
        <button
          onClick={onQuickCreate}
          className="flex items-center gap-2 px-5 py-2.5 rounded bg-chain-red text-white text-[10px] font-bold uppercase tracking-widest hover:bg-chain-black transition-colors shadow-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Request</span>
        </button>
      </div>

      {/* Status KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Decision Ready', value: decisionReady, icon: CheckCircle2, color: 'text-jade', bg: 'bg-jade/5' },
          { label: 'Escalated', value: escalated, icon: AlertTriangle, color: 'text-chain-red', bg: 'bg-chain-red/5' },
          { label: 'Awaiting Info', value: awaiting, icon: Clock, color: 'text-amber', bg: 'bg-amber/5' },
          { label: 'Blocked', value: blocked, icon: XCircle, color: 'text-slate-600', bg: 'bg-slate-50' },
        ].map((kpi, i) => (
          <div key={i} className={cn('p-5 rounded border border-slate-200 shadow-sm', kpi.bg)}>
            <div className="flex items-center justify-between">
              <kpi.icon className={cn('w-5 h-5', kpi.color)} />
              <span className="text-2xl font-display font-bold text-chain-black">{kpi.value}</span>
            </div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-2">{kpi.label}</p>
          </div>
        ))}
      </div>

      {/* Operations Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Aggregate Metrics */}
        <div className="bg-white rounded border border-slate-200 shadow-sm p-5 space-y-4">
          <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Operations Metrics</h3>
          <div className="space-y-3">
            {[
              { icon: Activity, label: 'Total Requests', value: String(totalRequests), color: 'text-chain-red' },
              { icon: TrendingUp, label: 'Avg. Confidence', value: `${avgConfidence}%`, color: avgConfidence > 60 ? 'text-jade' : 'text-amber' },
              { icon: Bot, label: 'Negotiations Completed', value: String(operationsSummary.totalNegotiations), color: 'text-chain-black' },
              { icon: BarChart3, label: 'Avg. Best Savings', value: `${operationsSummary.avgSavings}%`, color: 'text-jade' },
              { icon: Users, label: 'Suppliers in Shortlists', value: String(operationsSummary.totalSuppliers), color: 'text-chain-black' },
              { icon: AlertTriangle, label: 'Total Escalation Rules', value: String(operationsSummary.totalEscalations), color: operationsSummary.totalEscalations > 0 ? 'text-chain-red' : 'text-jade' },
            ].map((item, i) => (
              <div key={i} className="flex items-center justify-between py-1.5 border-b border-slate-50 last:border-0">
                <div className="flex items-center gap-2">
                  <item.icon className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-xs font-bold text-slate-500">{item.label}</span>
                </div>
                <span className={cn('text-sm font-display font-bold', item.color)}>{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Status Distribution */}
        <div className="bg-white rounded border border-slate-200 shadow-sm p-5 space-y-4">
          <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Status Distribution</h3>
          <div className="space-y-3">
            {[
              { status: 'decision_ready', count: decisionReady },
              { status: 'escalation_required', count: escalated },
              { status: 'awaiting_clarification', count: awaiting },
              { status: 'cannot_proceed', count: blocked },
            ].map((item) => {
              const config = STATUS_CONFIG[item.status];
              const pct = totalRequests > 0 ? Math.round((item.count / totalRequests) * 100) : 0;
              return (
                <div key={item.status} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <config.icon className={cn('w-3.5 h-3.5', config.color)} />
                      <span className="text-xs font-bold text-slate-600">{config.label}</span>
                    </div>
                    <span className="text-xs font-bold text-slate-500">{item.count} ({pct}%)</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={cn('h-full rounded-full transition-all',
                        item.status === 'decision_ready' ? 'bg-jade' :
                        item.status === 'escalation_required' ? 'bg-chain-red' :
                        item.status === 'awaiting_clarification' ? 'bg-amber' : 'bg-slate-400'
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pt-3 border-t border-slate-100">
            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Top Categories</h4>
            {(() => {
              // Use real summary data when available, fallback to visible cases
              const topCats = requestsSummary?.top_categories?.slice(0, 4) ?? (() => {
                const cats: Record<string, number> = {};
                for (const c of cases) cats[c.category_l2] = (cats[c.category_l2] || 0) + 1;
                return Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([category_l2, count]) => ({ category_l2, count }));
              })();
              return topCats.map(({ category_l2, count }) => (
                <div key={category_l2} className="flex items-center justify-between py-1">
                  <span className="text-[11px] font-bold text-slate-500 truncate max-w-[180px]">{category_l2}</span>
                  <span className="text-[11px] font-mono font-bold text-chain-black">{count}</span>
                </div>
              ));
            })()}
          </div>
        </div>

        {/* Priority Activity Feed */}
        <div className="bg-white rounded border border-slate-200 shadow-sm p-5 space-y-4">
          <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Priority Activity</h3>
          <div className="space-y-2">
            {recentActivity.map((c) => {
              const config = STATUS_CONFIG[c.status];
              return (
                <button
                  key={c.request_id}
                  onClick={() => onOpenFlow(c)}
                  className="w-full flex items-center gap-3 p-3 rounded border border-slate-100 hover:border-chain-red/30 hover:bg-slate-50/50 transition-all text-left group"
                >
                  <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', config.bg)}>
                    <config.icon className={cn('w-4 h-4', config.color)} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-chain-red">{c.request_id}</span>
                      <span className={cn('text-[8px] font-bold px-1.5 py-0.5 rounded uppercase tracking-widest', config.bg, config.color)}>
                        {config.label}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 font-bold mt-0.5 truncate">{c.category_l2} · {c.country}</p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-chain-red transition-colors shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Request Table */}
      <div className="bg-white rounded border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-display font-bold text-base text-chain-black uppercase tracking-tight">Requests Overview</h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by ID, category, country..."
              className="pl-9 pr-4 py-1.5 bg-slate-50 border border-slate-200 rounded text-[10px] font-bold focus:outline-none focus:ring-1 focus:ring-chain-red w-72 placeholder:text-slate-400"
            />
          </div>
        </div>

        <div className="overflow-x-auto max-h-[400px] overflow-y-auto custom-scrollbar">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50 bg-slate-50/50 sticky top-0">
                <th className="px-5 py-3">Request</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Budget</th>
                <th className="px-5 py-3">Confidence</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Open</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredCases.map((c) => {
                const config = STATUS_CONFIG[c.status];
                return (
                  <tr key={c.request_id} className="group hover:bg-slate-50/50 transition-colors">
                    <td className="px-5 py-3">
                      <span className="font-mono text-xs font-bold text-chain-red">{c.request_id}</span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="text-xs font-bold text-chain-black">{c.category_l2}</span>
                      <span className="text-[10px] text-slate-400 font-bold ml-2">{c.country}</span>
                    </td>
                    <td className="px-5 py-3 text-xs font-mono font-bold text-slate-600">
                      {new Intl.NumberFormat('de-DE', { style: 'currency', currency: c.currency }).format(c.budget_amount)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-14 h-1 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={cn('h-full', c.confidence > 0.7 ? 'bg-jade' : c.confidence > 0.4 ? 'bg-amber' : 'bg-chain-red')}
                            style={{ width: `${c.confidence * 100}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-slate-500">{Math.round(c.confidence * 100)}%</span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span className={cn('text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-widest', config.bg, config.color)}>
                        {config.label}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        onClick={() => onOpenFlow(c)}
                        className="p-1.5 rounded bg-slate-100 text-slate-400 group-hover:bg-chain-red group-hover:text-white transition-all"
                        title="Open flow detail"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="p-3 bg-slate-50/50 border-t border-slate-100">
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
            {filteredCases.length} of {cases.length} requests
          </span>
        </div>
      </div>
    </div>
  );
}

import React from 'react';
import { NegotiationData, NegotiationEvent, NegotiationSupplierStatus } from '../types';
import { cn } from '../lib/utils';
import {
  Bot,
  Send,
  MessageCircle,
  TrendingDown,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  Users,
  ArrowDownRight,
  Zap,
  AlertCircle,
  Timer,
} from 'lucide-react';

interface NegotiationAgentProps {
  data: NegotiationData;
  mode: 'rfq' | 'responses' | 'counter';
}

const EVENT_ICON: Record<NegotiationEvent['event_type'], React.ElementType> = {
  rfq_sent: Send,
  quote_received: MessageCircle,
  counter_offer_sent: TrendingDown,
  counter_response: MessageCircle,
  meeting_scheduled: Calendar,
  clarification_request: AlertCircle,
  terms_accepted: CheckCircle2,
  declined: XCircle,
  no_response: Clock,
};

const EVENT_COLOR: Record<NegotiationEvent['event_type'], string> = {
  rfq_sent: 'text-blue-500 bg-blue-50 border-blue-200',
  quote_received: 'text-jade bg-jade/10 border-jade/30',
  counter_offer_sent: 'text-amber-600 bg-amber-50 border-amber-200',
  counter_response: 'text-jade bg-jade/10 border-jade/30',
  meeting_scheduled: 'text-purple-500 bg-purple-50 border-purple-200',
  clarification_request: 'text-orange-500 bg-orange-50 border-orange-200',
  terms_accepted: 'text-jade bg-jade/10 border-jade/30',
  declined: 'text-red-500 bg-red-50 border-red-200',
  no_response: 'text-slate-400 bg-slate-50 border-slate-200',
};

const STATUS_BADGE: Record<NegotiationSupplierStatus['status'], { label: string; color: string }> = {
  negotiating: { label: 'Negotiating', color: 'bg-blue-50 text-blue-600 border-blue-200' },
  accepted: { label: 'Terms Accepted', color: 'bg-jade/10 text-jade border-jade/30' },
  declined: { label: 'Declined', color: 'bg-red-50 text-red-500 border-red-200' },
  no_response: { label: 'No Response', color: 'bg-slate-50 text-slate-400 border-slate-200' },
  meeting_pending: { label: 'Meeting Pending', color: 'bg-purple-50 text-purple-600 border-purple-200' },
};

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  } catch {
    return '—';
  }
}

export default function NegotiationAgent({ data, mode }: NegotiationAgentProps) {
  const filteredEvents = data.timeline.filter((e) => {
    if (mode === 'rfq') return e.event_type === 'rfq_sent';
    if (mode === 'responses')
      return ['quote_received', 'no_response', 'declined', 'meeting_scheduled', 'clarification_request'].includes(e.event_type);
    return ['counter_offer_sent', 'counter_response', 'terms_accepted'].includes(e.event_type);
  });

  const modeLabels: Record<string, { title: string; description: string }> = {
    rfq: {
      title: 'RFQ Dispatch Engine',
      description:
        'The autonomous agent sends structured RFQ proposals to all qualified suppliers, including specifications, volume requirements, and compliance criteria.',
    },
    responses: {
      title: 'Response Intelligence',
      description:
        'Tracks and analyzes incoming supplier responses — quotes, meeting requests, clarifications, and declines — in real time.',
    },
    counter: {
      title: 'Counter-Negotiation Engine',
      description:
        'AI-driven counter-offer strategy that optimizes pricing, payment terms, and SLA commitments to maximize procurement value.',
    },
  };

  const currentMode = modeLabels[mode];

  return (
    <div className="space-y-6">
      {/* Agent Header */}
      <div className="bg-gradient-to-r from-chain-black via-chain-black to-chain-red/80 rounded-lg p-6 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 opacity-[0.04]">
          <Bot className="w-48 h-48 -mt-8 -mr-8" />
        </div>
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-lg bg-white/10 backdrop-blur flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg uppercase tracking-tight">ChainIQ Negotiation Agent</h2>
              <p className="text-[10px] text-white/60 font-bold uppercase tracking-[0.3em]">Autonomous Procurement Negotiation</p>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-4">
            <div
              className={cn(
                'w-2 h-2 rounded-full',
                data.negotiation_status === 'completed' ? 'bg-jade' : 'bg-amber-400 animate-pulse',
              )}
            />
            <span className="text-[10px] font-bold uppercase tracking-widest text-white/80">
              {data.negotiation_status === 'completed' ? 'Negotiation Cycle Complete' : 'Active Negotiation In Progress'}
            </span>
            <span className="text-[10px] font-mono text-white/50 ml-2">{data.request_id}</span>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          { label: 'Suppliers Contacted', value: String(data.suppliers_contacted), icon: Users, color: 'text-blue-500' },
          { label: 'Responses Received', value: String(data.responses_received), icon: MessageCircle, color: 'text-jade' },
          { label: 'Meetings Scheduled', value: String(data.meetings_scheduled), icon: Calendar, color: 'text-purple-500' },
          { label: 'Best Savings', value: `${data.best_savings_pct}%`, icon: TrendingDown, color: 'text-chain-red' },
          { label: 'Avg Savings', value: `${data.avg_savings_pct}%`, icon: ArrowDownRight, color: 'text-amber-500' },
          { label: 'Duration', value: `${data.negotiation_duration_hours}h`, icon: Timer, color: 'text-slate-500' },
        ].map((kpi) => (
          <div key={kpi.label} className="p-4 rounded border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <kpi.icon className={cn('w-4 h-4', kpi.color)} />
              <span className="text-lg font-display font-bold text-chain-black">{kpi.value}</span>
            </div>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{kpi.label}</p>
          </div>
        ))}
      </div>

      {/* Mode Header */}
      <div className="bg-white rounded border border-slate-200 p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-chain-red/10 flex items-center justify-center">
            <Zap className="w-4 h-4 text-chain-red" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-chain-black uppercase tracking-tight">{currentMode.title}</h3>
            <p className="text-[10px] text-slate-500 mt-0.5">{currentMode.description}</p>
          </div>
        </div>
      </div>

      {/* Activity Timeline */}
      <div className="bg-white rounded border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Activity Feed</h3>
          <span className="text-[10px] font-mono font-bold text-slate-400">{filteredEvents.length} events</span>
        </div>
        <div className="divide-y divide-slate-50 max-h-80 overflow-y-auto custom-scrollbar">
          {filteredEvents.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">No events for this stage yet.</div>
          ) : (
            filteredEvents.map((event) => {
              const Icon = EVENT_ICON[event.event_type];
              const colorClass = EVENT_COLOR[event.event_type];
              return (
                <div key={event.event_id} className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50/50 transition-colors">
                  <div className={cn('w-7 h-7 rounded-lg border flex items-center justify-center flex-shrink-0 mt-0.5', colorClass)}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-chain-black font-medium leading-relaxed">{event.message}</p>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-[9px] font-mono text-slate-400">{formatDate(event.timestamp)}</span>
                      {event.proposed_unit_price != null && (
                        <span className="text-[9px] font-bold text-chain-red">€{event.proposed_unit_price.toLocaleString()}</span>
                      )}
                      {event.savings_pct != null && event.savings_pct > 0 && (
                        <span className="text-[9px] font-bold text-jade">-{event.savings_pct}%</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Supplier Negotiation Cards */}
      <div>
        <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-3">Supplier Negotiation Status</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {data.supplier_statuses.map((supplier) => {
            const badge = STATUS_BADGE[supplier.status];
            return (
              <div key={supplier.supplier_id} className="bg-white rounded border border-slate-200 p-4 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h4 className="text-xs font-bold text-chain-black">{supplier.supplier_name}</h4>
                    <p className="text-[9px] font-mono text-slate-400 mt-0.5">{supplier.supplier_id}</p>
                  </div>
                  <span className={cn('text-[9px] font-bold px-2 py-0.5 rounded border uppercase tracking-widest', badge.color)}>
                    {badge.label}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2 bg-slate-50 rounded">
                    <p className="text-[8px] text-slate-400 font-bold uppercase tracking-widest">Original</p>
                    <p className="text-xs font-bold text-chain-black mt-0.5">€{supplier.original_total.toLocaleString()}</p>
                  </div>
                  <div className="p-2 bg-slate-50 rounded">
                    <p className="text-[8px] text-slate-400 font-bold uppercase tracking-widest">Negotiated</p>
                    <p className="text-xs font-bold text-chain-black mt-0.5">€{supplier.negotiated_total.toLocaleString()}</p>
                  </div>
                  <div className="p-2 bg-slate-50 rounded">
                    <p className="text-[8px] text-slate-400 font-bold uppercase tracking-widest">Savings</p>
                    <p className={cn('text-xs font-bold mt-0.5', supplier.savings_pct > 0 ? 'text-jade' : 'text-slate-400')}>
                      {supplier.savings_pct > 0 ? `-${supplier.savings_pct}%` : '—'}
                    </p>
                  </div>
                  <div className="p-2 bg-slate-50 rounded">
                    <p className="text-[8px] text-slate-400 font-bold uppercase tracking-widest">Rounds</p>
                    <p className="text-xs font-bold text-chain-black mt-0.5">{supplier.rounds_completed}</p>
                  </div>
                </div>
                {supplier.response_time_hours > 0 && (
                  <div className="mt-2 flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-slate-400" />
                    <span className="text-[9px] text-slate-400">Response time: {supplier.response_time_hours}h</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Savings Summary */}
      <div className="bg-white rounded border border-slate-200 p-5 shadow-sm">
        <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-4">Negotiation Impact Summary</h3>
        <div className="flex items-center gap-8 flex-wrap">
          <div>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Original Value</p>
            <p className="text-lg font-display font-bold text-chain-black">€{data.total_original_value.toLocaleString()}</p>
          </div>
          <div className="text-2xl text-slate-300">→</div>
          <div>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Negotiated Value</p>
            <p className="text-lg font-display font-bold text-jade">€{data.total_negotiated_value.toLocaleString()}</p>
          </div>
          <div className="ml-auto text-right">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Total Savings</p>
            <p className="text-lg font-display font-bold text-chain-red">
              €{(data.total_original_value - data.total_negotiated_value).toLocaleString()}
              <span className="text-xs ml-1">({data.avg_savings_pct}%)</span>
            </p>
          </div>
        </div>
        <div className="mt-4 w-full bg-slate-100 rounded-full h-2">
          <div
            className="bg-gradient-to-r from-chain-red to-jade h-2 rounded-full transition-all duration-1000"
            style={{ width: `${Math.min(100, (data.responses_received / Math.max(1, data.suppliers_contacted)) * 100)}%` }}
          />
        </div>
        <p className="text-[9px] text-slate-400 mt-1">
          {data.responses_received}/{data.suppliers_contacted} suppliers responded · {data.negotiation_duration_hours}h elapsed
        </p>
      </div>
    </div>
  );
}

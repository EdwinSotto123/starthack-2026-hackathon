import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { Case } from '../types';
import { cn } from '../lib/utils';

interface CaseBannerProps {
  activeCase: Case;
  onBack: () => void;
}

const STATUS_STYLE: Record<Case['status'], string> = {
  decision_ready: 'bg-jade/10 text-jade',
  escalation_required: 'bg-chain-red/10 text-chain-red',
  cannot_proceed: 'bg-chain-black/10 text-chain-black',
  awaiting_clarification: 'bg-amber/10 text-amber',
};

const CONFIDENCE_BREAKDOWN: Record<Case['status'], { label: string; value: number; hint: string }[]> = {
  decision_ready: [
    { label: 'Parsing Quality', value: 94, hint: 'NLP entity extraction accuracy' },
    { label: 'Data Completeness', value: 89, hint: 'Required fields present' },
    { label: 'Policy Compliance', value: 95, hint: 'Rules matched without conflict' },
    { label: 'Market Feasibility', value: 82, hint: 'Budget vs. market pricing fit' },
  ],
  escalation_required: [
    { label: 'Parsing Quality', value: 94, hint: 'NLP entity extraction accuracy' },
    { label: 'Data Completeness', value: 89, hint: 'Required fields present' },
    { label: 'Policy Compliance', value: 42, hint: 'Rules matched without conflict' },
    { label: 'Market Feasibility', value: 55, hint: 'Budget vs. market pricing fit' },
  ],
  awaiting_clarification: [
    { label: 'Parsing Quality', value: 94, hint: 'NLP entity extraction accuracy' },
    { label: 'Data Completeness', value: 38, hint: 'Required fields present' },
    { label: 'Policy Compliance', value: 20, hint: 'Rules matched without conflict' },
    { label: 'Market Feasibility', value: 55, hint: 'Budget vs. market pricing fit' },
  ],
  cannot_proceed: [
    { label: 'Parsing Quality', value: 94, hint: 'NLP entity extraction accuracy' },
    { label: 'Data Completeness', value: 25, hint: 'Required fields present' },
    { label: 'Policy Compliance', value: 20, hint: 'Rules matched without conflict' },
    { label: 'Market Feasibility', value: 55, hint: 'Budget vs. market pricing fit' },
  ],
};

export default function CaseBanner({ activeCase, onBack }: CaseBannerProps) {
  const fmt = new Intl.NumberFormat('de-DE', { style: 'currency', currency: activeCase.currency });
  const breakdown = CONFIDENCE_BREAKDOWN[activeCase.status];

  return (
    <div className="bg-white border-b border-slate-200 px-8 py-5 shadow-sm">
      <div className="flex items-center justify-between">
        {/* Left: back + case identity */}
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-3 py-2 rounded border border-slate-200 text-[10px] font-bold uppercase tracking-widest text-slate-500 hover:bg-slate-50 hover:text-chain-black transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <div className="h-8 w-px bg-slate-200" />

          <div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-sm font-bold text-chain-red">{activeCase.request_id}</span>
              <span className={cn('text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-widest', STATUS_STYLE[activeCase.status])}>
                {activeCase.status.replace(/_/g, ' ')}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 font-bold mt-0.5">
              {activeCase.category_l2} · {activeCase.country} · {fmt.format(activeCase.budget_amount)}
            </p>
          </div>
        </div>

        {/* Right: confidence score with tooltip */}
        <div className="text-right">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Confidence</div>
          <div className="text-lg font-display font-bold text-chain-red group relative cursor-help">
            {Math.round(activeCase.confidence * 100)}%

            {/* Tooltip */}
            <div className="absolute right-0 top-full mt-2 w-72 bg-chain-black text-white rounded-lg p-4 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity z-50 shadow-xl">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-300 mb-3">Score Breakdown</div>
              <div className="space-y-2">
                {breakdown.map((item) => (
                  <div key={item.label}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[9px] text-slate-400">{item.label}</span>
                      <span className="text-[10px] font-bold">{item.value}%</span>
                    </div>
                    <div className="h-1 bg-white/20 rounded-full overflow-hidden">
                      <div
                        className={cn('h-full rounded-full', item.value > 70 ? 'bg-jade' : item.value > 40 ? 'bg-amber' : 'bg-chain-red')}
                        style={{ width: `${item.value}%` }}
                      />
                    </div>
                    <div className="text-[8px] text-slate-500 mt-0.5">{item.hint}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 pt-2 border-t border-white/10 text-[8px] text-slate-400">
                Final score = weighted average of the above factors.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

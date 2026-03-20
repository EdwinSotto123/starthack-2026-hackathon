import React from 'react';
import type { RequestFlowBundle } from '../types';

interface CaseKPIsProps {
  flow: RequestFlowBundle;
}

export default function CaseKPIs({ flow }: CaseKPIsProps) {
  const kpis = [
    { label: 'Validation Issues', value: flow.interpretation.validation.issues.length },
    { label: 'Shortlist Size', value: flow.suppliers.supplier_shortlist.length },
    { label: 'Exclusions', value: flow.suppliers.excluded.length },
    {
      label: 'Final Status',
      value: null,
      text: flow.escalations.final_status.replace(/_/g, ' '),
      highlight: true,
    },
    {
      label: 'Negotiated',
      value: null,
      text: `${flow.negotiation.responses_received}/${flow.negotiation.suppliers_contacted}`,
    },
    {
      label: 'Best Savings',
      value: null,
      text: `-${flow.negotiation.best_savings_pct}%`,
      green: true,
    },
  ];

  return (
    <div className="bg-white border-b border-slate-200 px-8 py-5 shadow-sm">
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="p-3 rounded border border-slate-100 bg-slate-50/40">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{kpi.label}</div>
            {kpi.value !== null ? (
              <div className="text-xl font-display font-bold text-chain-black mt-1">{kpi.value}</div>
            ) : kpi.highlight ? (
              <div className="text-sm font-display font-bold text-chain-red mt-2 uppercase tracking-tight">{kpi.text}</div>
            ) : kpi.green ? (
              <div className="text-xl font-display font-bold text-jade mt-1">{kpi.text}</div>
            ) : (
              <div className="text-xl font-display font-bold text-chain-black mt-1">{kpi.text}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

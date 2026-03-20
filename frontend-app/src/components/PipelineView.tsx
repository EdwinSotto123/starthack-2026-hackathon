import React, { useMemo, useState } from 'react';
import { Case, NewRequestDraft, RequestFlowBundle } from '../types';
import { cn } from '../lib/utils';
import { 
  Plus,
  Info,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react';

// No sub-component imports needed — flow detail handled in FlowDetail page

interface PipelineViewProps {
  cases: Case[];
  activeCase: Case;
  onSelectCase: (item: Case) => void;
  onCreateRequest: (draft: NewRequestDraft) => void;
  onOpenFlow: (item: Case) => void;
  flowOverrides?: Record<string, RequestFlowBundle>;
}

export default function PipelineView({ cases, activeCase, onSelectCase, onCreateRequest, onOpenFlow, flowOverrides = {} }: PipelineViewProps) {
  const [requestTextInput, setRequestTextInput] = useState('Need 240 docking stations for Berlin by 2026-12-31. Budget 50000 EUR. Prefer Dell Enterprise Europe.');
  const [lastCreated, setLastCreated] = useState<{ id: string; status: string; scenario: string } | null>(null);

  const inferDraftFromText = (rawText: string): NewRequestDraft => {
    const text = rawText.trim();
    const upperText = text.toUpperCase();

    const categoryKeywords: Array<{ category: string; unit: string; keys: string[] }> = [
      { category: 'Laptops', unit: 'device', keys: ['LAPTOP'] },
      { category: 'Docking Stations', unit: 'device', keys: ['DOCKING'] },
      { category: 'Monitors', unit: 'device', keys: ['MONITOR'] },
      { category: 'Smartphones', unit: 'device', keys: ['SMARTPHONE', 'PHONE'] },
      { category: 'Cloud Compute', unit: 'instance_hour', keys: ['CLOUD COMPUTE', 'INSTANCE HOUR'] },
      { category: 'Cloud Security Services', unit: 'seat_license', keys: ['CLOUD SECURITY', 'SEAT LICENSE'] },
      { category: 'IT Project Management Services', unit: 'consulting_day', keys: ['PROJECT MANAGEMENT', 'CONSULTING DAY'] },
      { category: 'Workstations and Desks', unit: 'unit', keys: ['DESK', 'WORKSTATION'] },
      { category: 'Office Chairs', unit: 'unit', keys: ['CHAIR'] },
    ];

    const detectedCategory = categoryKeywords.find((entry) => entry.keys.some((k) => upperText.includes(k)));

    const countryCodes = ['DE', 'FR', 'NL', 'BE', 'AT', 'IT', 'ES', 'PL', 'CH', 'UK', 'US', 'CA', 'BR', 'MX', 'SG', 'AU', 'IN', 'JP', 'UAE', 'ZA'];
    const detectedCountry = countryCodes.find((code) => new RegExp(`\\b${code}\\b`, 'i').test(text))
      || (upperText.includes('BERLIN') ? 'DE' : upperText.includes('MADRID') ? 'ES' : upperText.includes('AMSTERDAM') ? 'NL' : 'DE');

    const currency = upperText.includes('CHF') ? 'CHF' : upperText.includes('USD') ? 'USD' : 'EUR';

    const numericMatches = text.match(/\d+[\d.,]*/g) ?? [];
    const normalizedNumbers = numericMatches
      .map((value) => Number.parseFloat(value.replace(/\./g, '').replace(',', '.')))
      .filter((value) => Number.isFinite(value));

    const quantity = normalizedNumbers.find((n) => n > 0 && n < 1000000) ?? 100;

    const budgetRegex = /(budget|cap|around|approximately|aprox|capped at|presupuesto)[^\d]*(\d+[\d.,]*)/i;
    const budgetMatch = text.match(budgetRegex);
    const budget = budgetMatch
      ? Number.parseFloat(budgetMatch[2].replace(/\./g, '').replace(',', '.'))
      : (normalizedNumbers.filter((n) => n > 999).slice(-1)[0] ?? 50000);

    const yyyyMmDdMatch = text.match(/(20\d{2}-\d{2}-\d{2})/);
    const ddMmYyyyMatch = text.match(/(\d{1,2})\/(\d{1,2})\/(20\d{2})/);
    const requiredByDate = yyyyMmDdMatch
      ? yyyyMmDdMatch[1]
      : ddMmYyyyMatch
        ? `${ddMmYyyyMatch[3]}-${String(Number.parseInt(ddMmYyyyMatch[2], 10)).padStart(2, '0')}-${String(Number.parseInt(ddMmYyyyMatch[1], 10)).padStart(2, '0')}`
        : '2026-12-31';

    const preferredMatch = text.match(/(?:prefer|preferred|use|stay with)\s+([A-Za-z0-9\s&.-]{3,60})/i);
    const preferredSupplier = preferredMatch?.[1]?.trim() || 'None';

    const scenario: NewRequestDraft['scenario'] =
      /missing|null|unknown|tbd/i.test(text) ? 'missing_info' :
      /restricted|do not|forbidden|blacklist/i.test(text) ? 'restricted' :
      /contradict|conflict|no exception/i.test(text) ? 'contradictory' :
      budget >= 100000 ? 'threshold' :
      'standard';

    return {
      scenario,
      category_l2: detectedCategory?.category ?? 'General Services',
      country: detectedCountry,
      budget_amount: Number.isFinite(budget) ? budget : 50000,
      currency,
      quantity: Number.isFinite(quantity) ? quantity : 100,
      unit_of_measure: detectedCategory?.unit ?? 'unit',
      required_by_date: requiredByDate,
      request_text: text || 'New sourcing request created from free-text input.',
      preferred_supplier_stated: preferredSupplier,
    };
  };

  const inferredDraft = useMemo(() => inferDraftFromText(requestTextInput), [requestTextInput]);

  const handleCreateRequest = () => {
    onCreateRequest(inferredDraft);
    setLastCreated({
      id: `REQ-NEW`,
      status: inferredDraft.scenario === 'standard' ? 'decision_ready' :
              inferredDraft.scenario === 'missing_info' ? 'awaiting_clarification' :
              inferredDraft.scenario === 'restricted' ? 'cannot_proceed' : 'escalation_required',
      scenario: inferredDraft.scenario,
    });
  };

  const FIELD_HELP: Record<string, string> = {
    'Category': 'Product/service type auto-detected from text. Affects which suppliers are eligible and which policies apply.',
    'Country': 'Delivery destination. Determines regional supplier pool, currency rules, and data residency requirements.',
    'Budget': 'Maximum spend for this request. If below market rate for the quantity, the system will flag a budget mismatch.',
    'Quantity': 'Number of units needed. Combined with budget to calculate unit price and check pricing tier eligibility.',
    'Unit': 'Unit of measure (device, hour, license, etc.). Auto-detected from category; used for precise supplier quoting.',
    'Required By': 'Delivery deadline. Suppliers with lead times exceeding this date will be flagged as infeasible.',
    'Preferred': 'If mentioned, the system checks whether this supplier is restricted or has active contracts for the category.',
    'Scenario': 'Auto-classified risk profile: standard (clean), threshold (high-value), contradictory (conflicts), missing_info, restricted.',
  };

  return (
    <div className="flex flex-col min-h-full animate-in fade-in duration-500 bg-chain-gray">
      {/* Request Intelligence Queue */}
      <div className="bg-white border-b border-slate-200 p-6 shadow-sm">
        <div className="mb-5">
          <h2 className="font-display font-bold text-xl text-chain-black uppercase tracking-tight">Request Intelligence Queue</h2>
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">Create and route requests through the autonomous pipeline</p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-4">
          <textarea
            value={requestTextInput}
            onChange={(e) => setRequestTextInput(e.target.value)}
            className="xl:col-span-3 px-3 py-2 bg-slate-50 border border-slate-200 rounded text-xs font-medium text-chain-black focus:outline-none focus:ring-1 focus:ring-chain-red min-h-20"
            placeholder="Write the request in free text. The agent will infer category, country, budget, quantity, date, currency and supplier preference."
          />

          {[
            { label: 'Category', value: inferredDraft.category_l2 },
            { label: 'Country', value: inferredDraft.country },
            { label: 'Budget', value: `${Math.round(inferredDraft.budget_amount)} ${inferredDraft.currency}` },
            { label: 'Quantity', value: String(inferredDraft.quantity) },
            { label: 'Unit', value: inferredDraft.unit_of_measure },
            { label: 'Required By', value: inferredDraft.required_by_date },
            { label: 'Preferred', value: inferredDraft.preferred_supplier_stated },
            { label: 'Scenario', value: inferredDraft.scenario },
          ].map((item) => (
            <div key={item.label} className="px-3 py-2 rounded border border-slate-200 bg-slate-50/60 relative group">
              <div className="flex items-center gap-1.5">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{item.label}</p>
                <Info className="w-3 h-3 text-slate-300 cursor-help" />
                <div className="absolute left-0 bottom-full mb-1 w-64 bg-chain-black text-white rounded-lg p-3 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity z-50 shadow-xl">
                  <div className="text-[9px] font-bold uppercase tracking-widest text-chain-red mb-1">{item.label}</div>
                  <p className="text-[10px] leading-relaxed text-slate-300">{FIELD_HELP[item.label]}</p>
                </div>
              </div>
              <p className="text-xs font-bold text-chain-black mt-1">{item.value}</p>
            </div>
          ))}

          <button
            onClick={handleCreateRequest}
            className="xl:col-span-1 flex items-center justify-center gap-2 px-4 py-2 rounded bg-chain-red text-white text-[10px] font-bold uppercase tracking-widest hover:bg-chain-black transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Request (Auto)</span>
          </button>
        </div>

        {/* Post-Create Status Banner */}
        {lastCreated && (
          <div className={cn(
            'mb-4 p-4 rounded-lg border flex items-start gap-3 animate-in slide-in-from-top duration-500',
            lastCreated.status === 'decision_ready' ? 'bg-jade/5 border-jade/30' :
            lastCreated.status === 'awaiting_clarification' ? 'bg-amber/5 border-amber/30' :
            lastCreated.status === 'cannot_proceed' ? 'bg-chain-black/5 border-chain-black/30' :
            'bg-chain-red/5 border-chain-red/30',
          )}>
            <div className="mt-0.5">
              {lastCreated.status === 'decision_ready' ? (
                <CheckCircle2 className="w-5 h-5 text-jade" />
              ) : (
                <AlertTriangle className={cn('w-5 h-5', lastCreated.status === 'awaiting_clarification' ? 'text-amber' : 'text-chain-red')} />
              )}
            </div>
            <div className="flex-1">
              <div className="text-xs font-bold text-chain-black">Request Created Successfully</div>
              <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                {lastCreated.status === 'decision_ready' && 'All checks passed. Open the Flow to review the recommended supplier award, then approve or override.'}
                {lastCreated.status === 'escalation_required' && `Request flagged as "${lastCreated.scenario.replace(/_/g, ' ')}". Open the Flow → Escalation Desk to see blocking triggers and take resolution actions.`}
                {lastCreated.status === 'awaiting_clarification' && 'Missing information detected during parsing. Open the Flow → Request Intelligence → Validation to see which fields need clarification.'}
                {lastCreated.status === 'cannot_proceed' && 'Critical policy violation (e.g., restricted supplier). Open the Flow → Escalation Desk to request a policy exception or choose an alternative.'}
              </p>
              <div className="flex items-center gap-3 mt-2">
                <button
                  onClick={() => {
                    const latestCase = cases[0];
                    if (latestCase) onOpenFlow(latestCase);
                  }}
                  className="text-[10px] font-bold text-chain-red uppercase tracking-widest hover:underline"
                >
                  Open Flow →
                </button>
                <button
                  onClick={() => setLastCreated(null)}
                  className="text-[10px] font-bold text-slate-400 uppercase tracking-widest hover:text-slate-600"
                >
                  Dismiss
                </button>
              </div>
            </div>
            <button onClick={() => setLastCreated(null)} className="p-1 rounded hover:bg-slate-100 transition-colors">
              <X className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>
        )}

        <div className="border border-slate-100 rounded overflow-hidden">
          <div className="overflow-x-auto max-h-72 overflow-y-auto custom-scrollbar">
            <table className="w-full text-left">
            <thead>
              <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50 bg-slate-50/50">
                <th className="px-4 py-3">Request ID</th>
                <th className="px-4 py-3">Scenario</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Country</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 bg-white">
              {cases.map((item) => (
                <tr
                  key={item.request_id}
                  className={cn(
                    'hover:bg-slate-50/60 transition-colors',
                    activeCase.request_id === item.request_id ? 'bg-chain-red/[0.04]' : 'bg-white'
                  )}
                >
                  <td className="px-4 py-3 text-xs font-mono font-bold text-chain-red">{item.request_id}</td>
                  <td className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-slate-500">{item.scenario}</td>
                  <td className="px-4 py-3 text-xs font-bold text-chain-black">{item.category_l2}</td>
                  <td className="px-4 py-3 text-xs text-slate-500 font-bold">{item.country}</td>
                  <td className="px-4 py-3">
                    <span className={cn(
                      'text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-widest',
                      item.status === 'decision_ready' ? 'bg-jade/10 text-jade' :
                      item.status === 'escalation_required' ? 'bg-chain-red/10 text-chain-red' :
                      item.status === 'cannot_proceed' ? 'bg-chain-black/10 text-chain-black' : 'bg-amber/10 text-amber'
                    )}>
                      {item.status.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => {
                        onOpenFlow(item);
                      }}
                      className="px-3 py-1.5 rounded bg-chain-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-chain-red transition-colors"
                    >
                      Open Flow
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

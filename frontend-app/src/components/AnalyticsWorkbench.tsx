import React from 'react';
import { cn } from '../lib/utils';
import { FileCheck2, BookOpenCheck, Settings2, BadgeCheck, ShieldAlert, FolderOpenDot } from 'lucide-react';

type AnalyticsSection = 'docs' | 'policy' | 'config';

interface AnalyticsWorkbenchProps {
  section: AnalyticsSection;
}

const validationDocs = [
  { id: 'DOC-VAL-001', name: 'Request Completeness Checklist', owner: 'Validation Agent', status: 'approved' },
  { id: 'DOC-VAL-002', name: 'Contradiction Matrix', owner: 'Understanding Agent', status: 'approved' },
  { id: 'DOC-VAL-003', name: 'Supplier Eligibility Evidence', owner: 'Eligibility Agent', status: 'pending' },
  { id: 'DOC-VAL-004', name: 'Lead Time Feasibility Report', owner: 'Pricing Agent', status: 'approved' },
];

const internalPolicies = [
  { policy: 'Approval Thresholds', source: 'policies.json', status: 'active', version: '2026.1' },
  { policy: 'Restricted Suppliers Rules', source: 'policies.json', status: 'active', version: '2026.1' },
  { policy: 'Category Rules', source: 'policies.json', status: 'active', version: '2026.1' },
  { policy: 'Geography Rules', source: 'policies.json', status: 'active', version: '2026.1' },
  { policy: 'Escalation Rules ER-001..ER-008', source: 'policies.json', status: 'active', version: '2026.1' },
];

const configBaselines = [
  { key: 'auto_escalation', value: 'true', scope: 'Global', locked: true },
  { key: 'strict_audit_mode', value: 'true', scope: 'Global', locked: true },
  { key: 'min_auto_award_confidence', value: '70', scope: 'Business Unit', locked: false },
  { key: 'default_region', value: 'EMEA-West', scope: 'Regional', locked: false },
  { key: 'output_policy_trace_ids', value: 'enabled', scope: 'Global', locked: true },
];

export default function AnalyticsWorkbench({ section }: AnalyticsWorkbenchProps) {
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded bg-chain-black text-white">
            <FolderOpenDot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-xl text-chain-black uppercase tracking-tight">Governed Analytics</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">Validation documents, internal policies and configuration baseline</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-chain-red" />
            <h3 className="font-display font-bold text-base text-chain-black uppercase tracking-tight">Validation Documents</h3>
          </div>
          <div className="max-h-80 overflow-y-auto custom-scrollbar p-4 space-y-3">
            {validationDocs.map((doc) => (
              <div
                key={doc.id}
                className={cn(
                  'p-3 rounded border transition-colors',
                  section === 'docs' ? 'border-chain-red/30 bg-chain-red/[0.03]' : 'border-slate-100 bg-slate-50/40'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold text-slate-400">{doc.id}</span>
                  <span className={cn('text-[8px] font-bold uppercase tracking-widest', doc.status === 'approved' ? 'text-jade' : 'text-amber')}>
                    {doc.status}
                  </span>
                </div>
                <p className="text-xs font-bold text-chain-black mt-1">{doc.name}</p>
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-1">Owner: {doc.owner}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center gap-2">
            <BookOpenCheck className="w-4 h-4 text-jade" />
            <h3 className="font-display font-bold text-base text-chain-black uppercase tracking-tight">Internal Policies</h3>
          </div>
          <div className="max-h-80 overflow-y-auto custom-scrollbar p-4 space-y-3">
            {internalPolicies.map((item) => (
              <div
                key={item.policy}
                className={cn(
                  'p-3 rounded border transition-colors',
                  section === 'policy' ? 'border-jade/30 bg-jade/[0.05]' : 'border-slate-100 bg-slate-50/40'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-chain-black">{item.policy}</p>
                  <span className="text-[8px] font-bold text-jade uppercase tracking-widest">{item.status}</span>
                </div>
                <div className="flex items-center justify-between mt-2 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                  <span>Source: {item.source}</span>
                  <span>v{item.version}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-chain-black" />
            <h3 className="font-display font-bold text-base text-chain-black uppercase tracking-tight">Defined Configurations</h3>
          </div>
          <div className="max-h-80 overflow-y-auto custom-scrollbar p-4 space-y-3">
            {configBaselines.map((cfg) => (
              <div
                key={cfg.key}
                className={cn(
                  'p-3 rounded border transition-colors',
                  section === 'config' ? 'border-chain-black/20 bg-chain-black/[0.03]' : 'border-slate-100 bg-slate-50/40'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono font-bold text-slate-500">{cfg.key}</span>
                  {cfg.locked ? <ShieldAlert className="w-3.5 h-3.5 text-chain-red" /> : <BadgeCheck className="w-3.5 h-3.5 text-jade" />}
                </div>
                <p className="text-xs font-bold text-chain-black mt-1">{cfg.value}</p>
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-1">Scope: {cfg.scope}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

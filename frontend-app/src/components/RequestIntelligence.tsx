import React from 'react';
import { RequestInterpretation } from '../types';
import { cn } from '../lib/utils';
import { 
  FileText, 
  Cpu, 
  AlertCircle, 
  CheckCircle2, 
  ArrowRight,
  Hash,
  Calendar,
  MapPin,
  Tag,
  Activity,
  Globe,
  DollarSign
} from 'lucide-react';

export default function RequestIntelligence({ data }: { data: RequestInterpretation }) {
  return (
    <div className="p-8 space-y-8 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Raw Request */}
        <div className="bg-white rounded border border-slate-200 shadow-sm flex flex-col">
          <div className="p-6 border-b border-slate-100 flex items-center gap-3">
            <div className="p-2 rounded bg-slate-50 text-slate-400">
              <FileText className="w-5 h-5" />
            </div>
            <h2 className="font-display font-bold text-lg text-chain-black">Original Request</h2>
          </div>
          <div className="p-8 flex-1">
            <div className="relative">
              <div className="absolute -left-4 top-0 bottom-0 w-1 bg-chain-red/30 rounded-full" />
              <p className="text-lg leading-relaxed text-slate-600 italic font-light">
                "{data.request_text}"
              </p>
            </div>
            <div className="mt-8 p-4 rounded bg-slate-50 border border-slate-100">
              <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                <Activity className="w-3 h-3" />
                <span>NLP Confidence Score</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-chain-red w-[94%]" />
                </div>
                <span className="text-xs font-display font-bold text-chain-red">94.2%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Parsed Entities */}
        <div className="bg-white rounded border border-slate-200 shadow-sm flex flex-col">
          <div className="p-6 border-b border-slate-100 flex items-center gap-3">
            <div className="p-2 rounded bg-chain-red/10 text-chain-red">
              <Cpu className="w-5 h-5" />
            </div>
            <h2 className="font-display font-bold text-lg text-chain-black">Extracted Intelligence</h2>
          </div>
          <div className="p-6 grid grid-cols-2 gap-4">
            {[
              { label: 'Category', value: data.interpretation.category_l2, icon: Tag },
              { label: 'Quantity', value: `${data.interpretation.quantity} ${data.interpretation.unit_of_measure}s`, icon: Hash },
              { label: 'Budget', value: new Intl.NumberFormat('de-DE', { style: 'currency', currency: data.interpretation.currency }).format(data.interpretation.budget_amount), icon: DollarSign },
              { label: 'Deadline', value: data.interpretation.required_by_date, icon: Calendar },
              { label: 'Destination', value: data.interpretation.delivery_countries.join(', '), icon: MapPin },
              { label: 'Preference', value: data.interpretation.preferred_supplier_stated, icon: CheckCircle2 },
            ].map((item, i) => (
              <div key={i} className="p-4 rounded border border-slate-50 bg-slate-50/30 hover:border-slate-200 transition-colors">
                <div className="flex items-center gap-2 mb-1">
                  <item.icon className="w-3 h-3 text-slate-400" />
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{item.label}</span>
                </div>
                <p className="text-sm font-bold text-chain-black">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Validation Panel */}
      <div className="bg-white rounded border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-chain-red/10 text-chain-red">
              <AlertCircle className="w-5 h-5" />
            </div>
            <h2 className="font-display font-bold text-lg text-chain-black">Validation Engine</h2>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 rounded bg-jade/10 border border-jade/20">
            <CheckCircle2 className="w-3.5 h-3.5 text-jade" />
            <span className="text-[10px] font-bold text-jade uppercase">Completeness: {data.validation.completeness}</span>
          </div>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          {data.validation.issues.map((issue) => (
            <div key={issue.issue_id} className="flex gap-4 p-4 rounded border border-slate-100 bg-slate-50/50 hover:border-chain-red/20 transition-colors">
              <div className={cn(
                "w-10 h-10 rounded flex items-center justify-center shrink-0",
                issue.severity === 'critical' ? "bg-chain-red/10 text-chain-red" : "bg-amber/10 text-amber"
              )}>
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-mono text-slate-400 font-bold">{issue.issue_id}</span>
                  <span className={cn(
                    "text-[8px] font-bold px-1.5 py-0.5 rounded uppercase tracking-tighter",
                    issue.severity === 'critical' ? "bg-chain-red text-white" : "bg-amber text-white"
                  )}>
                    {issue.severity}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-chain-black uppercase tracking-tight">
                  {issue.type.replace('_', ' ')}
                </h4>
                <p className="text-[10px] text-slate-500 mt-1 leading-tight">
                  Detected conflict between request parameters and organizational policy.
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

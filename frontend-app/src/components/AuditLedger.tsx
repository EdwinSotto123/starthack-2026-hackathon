import React from 'react';
import { cn } from '../lib/utils';
import { 
  History, 
  Download, 
  FileCheck, 
  Database, 
  ShieldCheck, 
  ExternalLink,
  Clock,
  User
} from 'lucide-react';

const eventTrail = [
  { time: '19:43:12', event: 'Request received via API', user: 'System', type: 'info' },
  { time: '19:43:14', event: 'NLP Entity Extraction completed', user: 'Agent', type: 'success' },
  { time: '19:43:15', event: 'Budget validation failed (V-001)', user: 'Policy Engine', type: 'error' },
  { time: '19:43:18', event: 'Supplier shortlist generated (3 candidates)', user: 'Agent', type: 'info' },
  { time: '19:43:22', event: 'Policy R-005 triggered escalation', user: 'Governance Engine', type: 'warning' },
  { time: '19:43:25', event: 'Case status set to Escalation Required', user: 'Agent', type: 'warning' },
];

export default function AuditLedger() {
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Audit Evidence */}
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded bg-chain-black text-white">
                  <FileCheck className="w-5 h-5" />
                </div>
                <h2 className="font-display font-bold text-lg text-chain-black uppercase tracking-tight">Audit Evidence Package</h2>
              </div>
              <button className="flex items-center gap-2 px-4 py-2 rounded bg-chain-black text-white font-bold text-[10px] uppercase tracking-widest hover:bg-chain-red transition-all shadow-sm">
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>
            </div>
            
            <div className="p-8 space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="p-6 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-2 mb-6">
                    <Database className="w-4 h-4 text-slate-400" />
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Data Sources Consulted</span>
                  </div>
                  <ul className="space-y-4">
                    {[
                      'Global Supplier Master v4.2',
                      'ERP Budget Ledger (Real-time)',
                      'Sanctions List (OFAC/EU)',
                      'Category Benchmark Database',
                    ].map((source, i) => (
                      <li key={i} className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 font-medium">{source}</span>
                        <span className="text-[10px] font-mono font-bold text-jade">CONNECTED</span>
                      </li>
                    ))}
                  </ul>
                </div>
                
                <div className="p-6 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-2 mb-6">
                    <ShieldCheck className="w-4 h-4 text-slate-400" />
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Governance Checksum</span>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500">Policy Integrity</span>
                      <span className="text-xs font-bold text-jade">VERIFIED</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500">Traceability ID</span>
                      <span className="text-xs font-mono font-bold text-chain-black">TRC-8821-X9</span>
                    </div>
                    <div className="h-px bg-slate-200" />
                    <div className="flex items-center gap-2 text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                      <ExternalLink className="w-3 h-3" />
                      <span>View on Blockchain Ledger</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-8 rounded-xl bg-slate-50 border border-slate-100">
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-6">Final Recommendation Snapshot</h3>
                <div className="flex items-center gap-6">
                  <div className="p-5 rounded-xl bg-chain-red/5 border border-chain-red/10 flex-1">
                    <div className="text-[10px] font-bold text-chain-red uppercase tracking-widest mb-2">Status</div>
                    <div className="text-xl font-display font-bold text-chain-red uppercase tracking-tight">Escalated</div>
                  </div>
                  <div className="p-5 rounded-xl bg-white border border-slate-100 flex-1 shadow-sm">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Top Supplier</div>
                    <div className="text-xl font-display font-bold text-chain-black uppercase tracking-tight">Bechtle Solutions</div>
                  </div>
                  <div className="p-5 rounded-xl bg-white border border-slate-100 flex-1 shadow-sm">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Confidence</div>
                    <div className="text-xl font-display font-bold text-chain-black uppercase tracking-tight">42% (Low)</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Event Trail / Flight Recorder */}
        <div className="bg-white border border-slate-200 rounded-xl flex flex-col shadow-sm">
          <div className="p-6 border-b border-slate-100 flex items-center gap-3">
            <History className="w-5 h-5 text-slate-400" />
            <h2 className="font-display font-bold text-lg text-chain-black uppercase tracking-tight">Flight Recorder</h2>
          </div>
          <div className="p-8 flex-1 overflow-y-auto max-h-[600px] custom-scrollbar">
            <div className="space-y-8">
              {eventTrail.map((event, i) => (
                <div key={i} className="relative pl-8 group">
                  <div className={cn(
                    "absolute left-0 top-1.5 w-2.5 h-2.5 rounded-full z-10 border-2 border-white",
                    event.type === 'success' ? "bg-jade" : 
                    event.type === 'error' ? "bg-chain-red" : 
                    event.type === 'warning' ? "bg-amber" : "bg-chain-black"
                  )} />
                  {i !== eventTrail.length - 1 && (
                    <div className="absolute left-[4.5px] top-4 bottom-[-2rem] w-px bg-slate-100" />
                  )}
                  
                  <div className="flex flex-col">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-[10px] font-mono font-bold text-slate-400">{event.time}</span>
                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">by {event.user}</span>
                    </div>
                    <p className="text-xs text-slate-600 font-medium leading-relaxed group-hover:text-chain-black transition-colors">
                      {event.event}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="p-6 border-t border-slate-100 text-center">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em]">End of Log</p>
          </div>
        </div>
      </div>
    </div>
  );
}

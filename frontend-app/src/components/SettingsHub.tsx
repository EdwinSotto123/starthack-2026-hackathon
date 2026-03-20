import React, { useState } from 'react';
import { Settings, ShieldCheck, SlidersHorizontal, Bell, Save, RefreshCw } from 'lucide-react';

export default function SettingsHub() {
  const [autoEscalation, setAutoEscalation] = useState(true);
  const [auditStrictMode, setAuditStrictMode] = useState(true);
  const [confidenceThreshold, setConfidenceThreshold] = useState(70);
  const [region, setRegion] = useState('EMEA-West');

  return (
    <div className="p-8 space-y-8 animate-in fade-in duration-500 h-full overflow-y-auto custom-scrollbar">
      <div className="bg-white rounded border border-slate-200 shadow-sm p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded bg-chain-black text-white">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-xl text-chain-black uppercase tracking-tight">Configuration Center</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">Pipeline controls, governance settings and output policies</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        <div className="xl:col-span-2 space-y-8">
          <div className="bg-white rounded border border-slate-200 shadow-sm p-6">
            <div className="flex items-center gap-2 mb-6">
              <ShieldCheck className="w-4 h-4 text-jade" />
              <h3 className="font-display font-bold text-lg text-chain-black uppercase tracking-tight">Governance</h3>
            </div>
            <div className="space-y-5">
              <label className="flex items-center justify-between p-4 rounded border border-slate-100 bg-slate-50/50">
                <div>
                  <p className="text-sm font-bold text-chain-black">Auto-escalation enabled</p>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Trigger ER rules automatically</p>
                </div>
                <input type="checkbox" checked={autoEscalation} onChange={(e) => setAutoEscalation(e.target.checked)} className="w-4 h-4 accent-chain-red" />
              </label>

              <label className="flex items-center justify-between p-4 rounded border border-slate-100 bg-slate-50/50">
                <div>
                  <p className="text-sm font-bold text-chain-black">Strict audit mode</p>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Require full evidence package before decision</p>
                </div>
                <input type="checkbox" checked={auditStrictMode} onChange={(e) => setAuditStrictMode(e.target.checked)} className="w-4 h-4 accent-chain-red" />
              </label>

              <div className="p-4 rounded border border-slate-100 bg-slate-50/50">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-bold text-chain-black">Minimum auto-award confidence</p>
                  <span className="text-[10px] font-bold text-chain-red uppercase tracking-widest">{confidenceThreshold}%</span>
                </div>
                <input
                  type="range"
                  min="40"
                  max="95"
                  value={confidenceThreshold}
                  onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-200 rounded-full appearance-none cursor-pointer accent-chain-red"
                />
              </div>

              <div className="p-4 rounded border border-slate-100 bg-slate-50/50">
                <p className="text-sm font-bold text-chain-black mb-2">Default routing region</p>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="w-full px-3 py-2 rounded border border-slate-200 bg-white text-xs font-bold text-chain-black"
                >
                  <option>EMEA-West</option>
                  <option>EMEA-Central</option>
                  <option>AMER-North</option>
                  <option>APAC-South</option>
                </select>
              </div>
            </div>
          </div>

          <div className="bg-white rounded border border-slate-200 shadow-sm p-6">
            <div className="flex items-center gap-2 mb-6">
              <SlidersHorizontal className="w-4 h-4 text-chain-red" />
              <h3 className="font-display font-bold text-lg text-chain-black uppercase tracking-tight">Output Controls</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                'Include supplier exclusions block',
                'Include policy trace ids',
                'Attach escalation rationale',
                'Generate executive summary',
              ].map((item) => (
                <label key={item} className="flex items-center gap-3 p-3 rounded border border-slate-100 bg-slate-50/40">
                  <input type="checkbox" defaultChecked className="w-4 h-4 accent-chain-red" />
                  <span className="text-xs font-bold text-slate-600">{item}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-8">
          <div className="bg-white rounded border border-slate-200 shadow-sm p-6">
            <div className="flex items-center gap-2 mb-4">
              <Bell className="w-4 h-4 text-amber" />
              <h3 className="font-display font-bold text-base text-chain-black uppercase tracking-tight">Notifications</h3>
            </div>
            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between p-3 rounded border border-slate-100 bg-slate-50/50">
                <span className="font-bold text-slate-600">Escalation SLA warning</span>
                <input type="checkbox" defaultChecked className="w-4 h-4 accent-chain-red" />
              </label>
              <label className="flex items-center justify-between p-3 rounded border border-slate-100 bg-slate-50/50">
                <span className="font-bold text-slate-600">Policy drift detection</span>
                <input type="checkbox" defaultChecked className="w-4 h-4 accent-chain-red" />
              </label>
              <label className="flex items-center justify-between p-3 rounded border border-slate-100 bg-slate-50/50">
                <span className="font-bold text-slate-600">Weekly audit digest</span>
                <input type="checkbox" className="w-4 h-4 accent-chain-red" />
              </label>
            </div>
          </div>

          <div className="bg-white rounded border border-slate-200 shadow-sm p-6">
            <h3 className="font-display font-bold text-base text-chain-black uppercase tracking-tight mb-4">Actions</h3>
            <div className="space-y-3">
              <button className="w-full flex items-center justify-center gap-2 py-2.5 rounded bg-chain-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-chain-red transition-colors">
                <Save className="w-3.5 h-3.5" />
                <span>Save Configuration</span>
              </button>
              <button className="w-full flex items-center justify-center gap-2 py-2.5 rounded border border-slate-200 text-[10px] font-bold uppercase tracking-widest text-slate-500 hover:bg-slate-50 transition-colors">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset to Defaults</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
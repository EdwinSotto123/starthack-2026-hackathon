import React from 'react';
import { Loader2, Cpu, Database, ShieldCheck, BarChart3 } from 'lucide-react';

interface ProcessingOverlayProps {
  requestId: string;
}

const STEPS = [
  { icon: Database, label: 'Loading request data' },
  { icon: Cpu, label: 'Gemini 2.5 Flash reasoning' },
  { icon: ShieldCheck, label: 'Applying policy rules' },
  { icon: BarChart3, label: 'Ranking suppliers' },
];

export default function ProcessingOverlay({ requestId }: ProcessingOverlayProps) {
  const [step, setStep] = React.useState(0);

  React.useEffect(() => {
    const id = setInterval(() => {
      setStep((prev) => (prev + 1) % STEPS.length);
    }, 4000);
    return () => clearInterval(id);
  }, []);

  const current = STEPS[step];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/90 backdrop-blur-sm">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl p-10 flex flex-col items-center gap-6 w-96">
        {/* Spinner */}
        <div className="relative">
          <div className="w-16 h-16 rounded-full border-4 border-slate-100 flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-chain-red animate-spin" />
          </div>
          <div className="absolute -top-1 -right-1 w-5 h-5 bg-chain-red rounded-full border-2 border-white animate-pulse" />
        </div>

        {/* Title */}
        <div className="text-center">
          <h2 className="font-display font-bold text-lg text-chain-black">AI Agent Processing</h2>
          <p className="text-xs text-slate-400 mt-1 font-mono">{requestId}</p>
        </div>

        {/* Current step */}
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-50 border border-slate-100 w-full">
          <current.icon className="w-4 h-4 text-chain-red shrink-0" />
          <span className="text-xs font-semibold text-slate-600">{current.label}…</span>
        </div>

        {/* Progress dots */}
        <div className="flex gap-2">
          {STEPS.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all duration-500 ${
                i === step ? 'w-6 bg-chain-red' : 'w-1.5 bg-slate-200'
              }`}
            />
          ))}
        </div>

        <p className="text-[10px] text-slate-400 text-center leading-relaxed">
          Gemini 2.5 Flash is calling Python tools to fetch suppliers, pricing,
          policy thresholds, and escalation rules.
          <br />
          <span className="font-semibold">This takes 15–30 seconds.</span>
        </p>
      </div>
    </div>
  );
}

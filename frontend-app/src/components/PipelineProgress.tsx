import React from 'react';
import { Info } from 'lucide-react';
import type { Case } from '../types';
import { cn } from '../lib/utils';

type StageStatus = 'success' | 'warning' | 'active' | 'pending' | 'error';

interface Stage {
  id: string;
  name: string;
  status: StageStatus;
}

interface PipelineProgressProps {
  stages: Stage[];
  activeCase: Case;
  escalationCount: number;
}

const GUIDANCE: Record<Case['status'], string> = {
  decision_ready:
    'All stages complete. Review the recommended supplier in Supplier Arena → Ranking, then approve the award or override with a different choice.',
  escalation_required:
    'This request has blocking escalation(s). Go to Decision & Audit → Escalation to see WHY it is blocked and take resolution actions.',
  awaiting_clarification:
    'Missing data detected. Check Request Intelligence → Validation for flagged issues, then contact the requester or fill in the missing fields.',
  cannot_proceed:
    'Critical policy violations prevent this request from moving forward. Review Escalation for override options or reject the request.',
};

const GUIDANCE_STYLE: Record<Case['status'], string> = {
  decision_ready: 'bg-jade/5 border-jade/20',
  escalation_required: 'bg-chain-red/5 border-chain-red/20',
  awaiting_clarification: 'bg-amber/5 border-amber/20',
  cannot_proceed: 'bg-chain-black/5 border-chain-black/20',
};

const GUIDANCE_ICON_COLOR: Record<Case['status'], string> = {
  decision_ready: 'text-jade',
  escalation_required: 'text-chain-red',
  awaiting_clarification: 'text-amber',
  cannot_proceed: 'text-chain-black',
};

export default function PipelineProgress({ stages, activeCase, escalationCount }: PipelineProgressProps) {
  const completed = stages.filter((s) => s.status === 'success').length;
  const active = stages.filter((s) => s.status === 'active').length;
  const issues = stages.filter((s) => s.status === 'warning' || s.status === 'error').length;

  return (
    <div className="bg-white border-b border-slate-200 px-8 py-4 shadow-sm">
      {/* Progress bar */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Pipeline Progress</span>
          <span className="text-[10px] font-bold text-chain-red">
            Stage {completed + (active > 0 ? 1 : 0)} of {stages.length}
          </span>
        </div>
        <span className="text-[10px] font-bold text-slate-400">
          {completed} completed · {active} active · {issues} issues
        </span>
      </div>

      <div className="h-2 bg-slate-100 rounded-full overflow-hidden flex gap-0.5">
        {stages.map((stage) => (
          <div
            key={stage.id}
            className={cn(
              'h-full flex-1 rounded-full transition-all duration-700',
              stage.status === 'success' ? 'bg-jade' :
              stage.status === 'active' ? 'bg-chain-red animate-pulse' :
              stage.status === 'warning' ? 'bg-amber' :
              stage.status === 'error' ? 'bg-chain-black' :
              'bg-slate-200',
            )}
          />
        ))}
      </div>

      <div className="flex justify-between mt-1.5">
        {stages.map((stage) => (
          <span
            key={stage.id}
            className={cn(
              'text-[8px] font-bold uppercase tracking-wider text-center flex-1',
              stage.status === 'active' ? 'text-chain-red' :
              stage.status === 'success' ? 'text-jade' :
              'text-slate-300',
            )}
          >
            {stage.name.split(' ')[0]}
          </span>
        ))}
      </div>

      {/* Contextual guidance */}
      <div className={cn('mt-3 p-3 rounded-lg border flex items-center gap-3', GUIDANCE_STYLE[activeCase.status])}>
        <Info className={cn('w-4 h-4 shrink-0', GUIDANCE_ICON_COLOR[activeCase.status])} />
        <p className="text-[11px] text-slate-600 leading-relaxed">
          {activeCase.status === 'escalation_required'
            ? `This request has ${escalationCount} blocking escalation(s). ${GUIDANCE.escalation_required}`
            : GUIDANCE[activeCase.status]}
        </p>
      </div>
    </div>
  );
}

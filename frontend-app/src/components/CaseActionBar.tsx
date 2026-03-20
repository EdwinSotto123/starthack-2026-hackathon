import React from 'react';
import {
  AlertTriangle,
  ShieldCheck,
  Send,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  FileEdit,
  MessageSquareQuote,
  Pause,
} from 'lucide-react';
import type { Case } from '../types';

interface CaseActionBarProps {
  activeCase: Case;
  onViewEscalations: () => void;
  onViewMissingFields: () => void;
  onApprove: () => void;
}

export default function CaseActionBar({
  activeCase,
  onViewEscalations,
  onViewMissingFields,
  onApprove,
}: CaseActionBarProps) {
  const btnPrimary = 'flex items-center gap-1.5 px-3 py-1.5 rounded text-[10px] font-bold uppercase tracking-widest transition-colors';
  const btnSecondary = `${btnPrimary} border border-slate-200 text-slate-500 hover:bg-slate-50`;

  return (
    <div className="bg-white border-b border-slate-200 px-8 py-3 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Quick Actions</span>

        <div className="flex items-center gap-2">
          {activeCase.status === 'decision_ready' && (
            <>
              <button onClick={onApprove} className={`${btnPrimary} bg-jade text-white hover:bg-jade/90`}>
                <ThumbsUp className="w-3 h-3" /> Approve &amp; Award
              </button>
              <button className={`${btnPrimary} border border-chain-red/30 text-chain-red hover:bg-chain-red/5`}>
                <ThumbsDown className="w-3 h-3" /> Reject
              </button>
              <button className={btnSecondary}>
                <RotateCcw className="w-3 h-3" /> Send Back for Review
              </button>
            </>
          )}

          {activeCase.status === 'escalation_required' && (
            <>
              <button onClick={onViewEscalations} className={`${btnPrimary} bg-chain-red text-white hover:bg-chain-red/90`}>
                <AlertTriangle className="w-3 h-3" /> View Escalations
              </button>
              <button className={btnSecondary}>
                <ShieldCheck className="w-3 h-3" /> Override Exception
              </button>
              <button className={btnSecondary}>
                <Send className="w-3 h-3" /> Escalate to Manager
              </button>
            </>
          )}

          {activeCase.status === 'awaiting_clarification' && (
            <>
              <button onClick={onViewMissingFields} className={`${btnPrimary} bg-amber text-white hover:bg-amber/90`}>
                <FileEdit className="w-3 h-3" /> Review Missing Fields
              </button>
              <button className={btnSecondary}>
                <MessageSquareQuote className="w-3 h-3" /> Contact Requester
              </button>
            </>
          )}

          {activeCase.status === 'cannot_proceed' && (
            <>
              <button onClick={onViewEscalations} className={`${btnPrimary} bg-chain-black text-white hover:bg-chain-red`}>
                <AlertTriangle className="w-3 h-3" /> View Blocking Issues
              </button>
              <button className={`${btnPrimary} border border-chain-red/30 text-chain-red hover:bg-chain-red/5`}>
                <ThumbsDown className="w-3 h-3" /> Reject Request
              </button>
              <button className={btnSecondary}>
                <ShieldCheck className="w-3 h-3" /> Request Policy Exception
              </button>
            </>
          )}

          <div className="h-6 w-px bg-slate-200 mx-1" />
          <button className={btnSecondary}>
            <Pause className="w-3 h-3" /> Hold Request
          </button>
        </div>
      </div>
    </div>
  );
}

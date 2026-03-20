import React from 'react';
import { User, Wifi, WifiOff, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';

interface HeaderProps {
  apiOnline: boolean | null;
}

export default function Header({ apiOnline }: HeaderProps) {
  return (
    <header className="h-12 border-b border-slate-200 flex items-center justify-between px-8 bg-white sticky top-0 z-10 shadow-sm">
      {/* API status badge */}
      <div className={cn(
        'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border',
        apiOnline === null ? 'bg-slate-50 border-slate-200 text-slate-400' :
        apiOnline ? 'bg-jade/10 border-jade/20 text-jade' :
        'bg-amber/10 border-amber/20 text-amber',
      )}>
        {apiOnline === null ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : apiOnline ? (
          <Wifi className="w-3 h-3" />
        ) : (
          <WifiOff className="w-3 h-3" />
        )}
        <span>
          {apiOnline === null ? 'Connecting…' : apiOnline ? 'Backend Online' : 'Demo Mode'}
        </span>
      </div>

      {/* User avatar */}
      <div className="flex items-center gap-3">
        <div className="text-right hidden md:block">
          <div className="text-[10px] text-chain-black font-bold uppercase">Procurement Ops</div>
        </div>
        <div className="w-8 h-8 rounded bg-chain-black flex items-center justify-center text-white shadow-sm">
          <User className="w-4 h-4" />
        </div>
      </div>
    </header>
  );
}

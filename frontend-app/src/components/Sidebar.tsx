import React from 'react';
import { 
  LayoutDashboard, 
  GitBranch, 
  Users,
  Settings,
  LogOut,
  ShieldCheck,
  Gavel,
  MessageSquare,
  UserCog,
} from 'lucide-react';
import { cn } from '../lib/utils';

interface SidebarProps {
  activeModule: string;
  setActiveModule: (module: string) => void;
  user?: { full_name: string; email: string; role: string } | null;
  onLogout?: () => void;
}

const modules = [
  { id: 'command', name: 'Dashboard', icon: LayoutDashboard },
  { id: 'pipeline', name: 'Request Intelligence', icon: GitBranch },
  { id: 'suppliers', name: 'Suppliers', icon: Users },
  { id: 'workers', name: 'Internal Workers', icon: UserCog },
  { id: 'policies', name: 'Policies & Rules', icon: Gavel },
  { id: 'communication', name: 'Communication', icon: MessageSquare },
  { id: 'settings', name: 'Configuration', icon: Settings },
];

export default function Sidebar({ activeModule, setActiveModule, user, onLogout }: SidebarProps) {
  return (
    <aside className="w-64 h-screen bg-white border-r border-slate-200 flex flex-col z-20">
      <div className="p-6 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-chain-red rounded flex items-center justify-center">
            <ShieldCheck className="text-white w-5 h-5" />
          </div>
          <h1 className="font-display font-bold text-lg tracking-tight text-chain-black">
            CHAIN<span className="text-chain-red">IQ</span>
          </h1>
        </div>
        <p className="text-[10px] uppercase tracking-[0.2em] text-slate-400 mt-2 font-bold">
          Sourcing Agent v2.4
        </p>
      </div>

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {modules.map((module) => (
          <button
            key={module.id}
            onClick={() => setActiveModule(module.id)}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded transition-all duration-200 group",
              activeModule === module.id 
                ? "bg-chain-red text-white shadow-sm" 
                : "text-slate-500 hover:bg-slate-50 hover:text-chain-black"
            )}
          >
            <module.icon className={cn(
              "w-5 h-5",
              activeModule === module.id ? "text-white" : "text-slate-400 group-hover:text-chain-red"
            )} />
            <span className="font-semibold text-sm">{module.name}</span>
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-100 space-y-2">
        {user && (
          <div className="px-4 py-2">
            <p className="text-sm font-semibold text-chain-black truncate">{user.full_name}</p>
            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          </div>
        )}
        <button
          onClick={() => setActiveModule('settings')}
          className="w-full flex items-center gap-3 px-4 py-2 text-slate-500 hover:text-chain-black text-sm transition-colors"
        >
          <Settings className="w-4 h-4" />
          <span>Settings</span>
        </button>
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-4 py-2 text-slate-400 hover:text-chain-red text-sm transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}

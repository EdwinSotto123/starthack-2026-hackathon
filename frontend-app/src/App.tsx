import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';

import { SplashScreen } from './components/SplashScreen';
import LoginPage from './components/LoginPage';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import CommandCenter from './components/CommandCenter';
import PipelineView from './components/PipelineView';
import FlowDetail from './components/FlowDetail';
import PolicyHub from './components/PolicyHub';
import SettingsHub from './components/SettingsHub';
import SupplierHub from './components/SupplierHub';
import CommunicationHub from './components/CommunicationHub';
import WorkersHub from './components/WorkersHub';
import type { Case, RequestFlowBundle, NewRequestDraft } from './types';
import { DATASET_CASES, MOCK_CASES, buildFlowFromDraft, SCENARIO_STATUS_MAP, SCENARIO_CONFIDENCE_MAP } from './types';

import {
  checkHealth,
  getRequestsPaginated,
  getRequestsSummary,
  getDecisionCache,
  streamRequest,
  sourcingDecisionToFlow,
  mapDecisionToStatus,
  mapDecisionToConfidence,
  createRequest,
} from './lib/api';
import type { SourcingDecision, StageId, StageStatus, RequestsSummary } from './lib/api';

// ─── Auth types ───────────────────────────────────────────────────────────────

interface AuthUser {
  user_id: number;
  email: string;
  full_name: string;
  role: string;
  avatar_url: string | null;
}

const API_BASE =
  (typeof import.meta !== 'undefined' && (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL) ||
  'https://chainiq-crud-api.azurewebsites.net';

// ─── Toast ────────────────────────────────────────────────────────────────────

interface Toast {
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

const TOAST_STYLE: Record<Toast['type'], string> = {
  success: 'bg-jade/10 border-jade/30 text-jade',
  error: 'bg-chain-red/10 border-chain-red/30 text-chain-red',
  warning: 'bg-amber/10 border-amber/30 text-amber',
  info: 'bg-slate-50 border-slate-200 text-slate-700',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Build a Case from a raw request record returned by GET /requests (paginated). */
function buildCaseFromRaw(raw: Record<string, unknown>): Case {
  const scenarioTags = (raw.scenario_tags as string[] | undefined) ?? [];
  const scenario = (scenarioTags[0] as Case['scenario']) ?? 'standard';
  const deliveryCountries = raw.delivery_countries as string[] | undefined;
  const rawBudget = raw.budget_amount;
  const budget = typeof rawBudget === 'number' ? rawBudget
    : typeof rawBudget === 'string' ? parseFloat(rawBudget) || 50000
    : 50000;
  return {
    request_id: raw.request_id as string,
    scenario,
    status: SCENARIO_STATUS_MAP[scenario] ?? 'decision_ready',
    confidence: SCENARIO_CONFIDENCE_MAP[scenario] ?? 0.87,
    category_l2: (raw.category_l2 as string | undefined) ?? 'General Services',
    country: deliveryCountries?.[0] ?? (raw.country as string | undefined) ?? 'DE',
    budget_amount: budget,
    currency: (raw.currency as string | undefined) ?? 'EUR',
  };
}

/** Merge a SourcingDecision into a Case, updating it with real backend data. */
function applySourcingDecision(base: Case, decision: SourcingDecision): Case {
  const interp = decision.request_interpretation;
  return {
    ...base,
    status: mapDecisionToStatus(decision),
    confidence: mapDecisionToConfidence(decision),
    category_l2: interp.category_l2 ?? base.category_l2,
    country: interp.delivery_countries?.[0] ?? base.country,
    budget_amount: interp.budget_amount ?? base.budget_amount,
    currency: interp.currency ?? base.currency,
  };
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  // ─── Splash state (once per session) ────────────────────────────────────
  const [showSplash, setShowSplash] = useState(
    () => !sessionStorage.getItem('chainiq_splash_done')
  );

  // ─── Auth state ───────────────────────────────────────────────────────────
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    const saved = localStorage.getItem('chainiq_user');
    return saved ? JSON.parse(saved) : null;
  });

  function handleSplashComplete() {
    sessionStorage.setItem('chainiq_splash_done', '1');
    setShowSplash(false);
  }

  function handleLogin(user: AuthUser) {
    setCurrentUser(user);
    localStorage.setItem('chainiq_user', JSON.stringify(user));
  }

  function handleLogout() {
    setCurrentUser(null);
    localStorage.removeItem('chainiq_user');
  }

  // Splash → Login → App
  if (showSplash) {
    return <SplashScreen onComplete={handleSplashComplete} />;
  }

  if (!currentUser) {
    return <LoginPage apiBase={API_BASE} onLogin={handleLogin} />;
  }

  return <MainApp user={currentUser} onLogout={handleLogout} />;
}

// ─── Main App (authenticated) ─────────────────────────────────────────────────

function MainApp({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const initialCases = DATASET_CASES.length ? DATASET_CASES : MOCK_CASES;

  // Core state
  const [cases, setCases] = useState<Case[]>(initialCases);
  const [activeCase, setActiveCase] = useState<Case>(initialCases[0]);
  const [activeModule, setActiveModule] = useState('command');
  const [customFlowsByRequest, setCustomFlowsByRequest] = useState<Record<string, RequestFlowBundle>>({});

  // Backend state
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [backendDecisions, setBackendDecisions] = useState<Record<string, SourcingDecision>>({});
  const [liveStageStatuses, setLiveStageStatuses] = useState<Record<StageId, StageStatus> | null>(null);
  const [requestsSummary, setRequestsSummary] = useState<RequestsSummary | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  // Cleanup refs
  const toastTimer = useRef<number | null>(null);
  const streamCleanupRef = useRef<(() => void) | null>(null);

  // ─── Auto-dismiss toast ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!toast) return;
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3000);
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, [toast]);

  // ─── On mount: check backend health ────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        await checkHealth();
        if (cancelled) return;
        setApiOnline(true);

        // Load paginated request list (1 call, full fields — no N+1)
        // and aggregate summary for dashboard KPIs in parallel
        const [pageResult, summary] = await Promise.all([
          getRequestsPaginated({ page: 1, limit: 20 }),
          getRequestsSummary(),
        ]);
        if (cancelled) return;

        if (pageResult.requests.length > 0) {
          const liveCases = pageResult.requests.map(buildCaseFromRaw);
          setCases(liveCases);
          setActiveCase(liveCases[0]);
        }

        setRequestsSummary(summary);
        setToast({ message: 'Backend connected — live data loaded.', type: 'success' });
      } catch {
        if (cancelled) return;
        setApiOnline(false);
        // Demo mode — keep mock data already in state
      }
    }

    init();
    return () => { cancelled = true; };
  }, []);

  // ─── Process a request via the Gemini streaming agent ───────────────────────
  async function handleProcessRequest(c: Case) {
    // Already processed in this session — just navigate
    if (backendDecisions[c.request_id]) {
      setActiveCase(c);
      setActiveModule('flow-detail');
      return;
    }

    if (!apiOnline) {
      // Offline → navigate immediately with mock data
      setActiveCase(c);
      setActiveModule('flow-detail');
      return;
    }

    // Abort any previous in-flight stream
    streamCleanupRef.current?.();

    // Navigate immediately — FlowDetail will show live stage progress or cached data
    setActiveCase(c);
    setActiveModule('flow-detail');

    // Check DB cache first — if already processed, skip streaming entirely
    try {
      const cacheResult = await getDecisionCache(c.request_id);
      if (cacheResult.found) {
        const decision = cacheResult.decision;
        const updatedCase = applySourcingDecision(c, decision);
        setCases((prev) => prev.map((x) => (x.request_id === c.request_id ? updatedCase : x)));
        setActiveCase(updatedCase);
        setBackendDecisions((prev) => ({ ...prev, [c.request_id]: decision }));
        setCustomFlowsByRequest((prev) => ({ ...prev, [c.request_id]: sourcingDecisionToFlow(decision) }));
        setToast({ message: `${c.request_id} loaded from cache.`, type: 'info' });
        return;
      }
    } catch (_cacheErr) {
      // Cache unavailable — fall through to streaming
    }

    // No cache hit — run the Gemini streaming agent
    setLiveStageStatuses({
      intelligence: 'active',
      governance: 'pending',
      sourcing: 'pending',
      decision: 'pending',
    });

    const cleanup = streamRequest(
      { request_id: c.request_id },
      (event) => {
        if (event.stage === 'error') return;
        setLiveStageStatuses((prev) => {
          if (!prev) return prev;
          const next = { ...prev };
          const s = event.status as string;
          next[event.stage as StageId] =
            s === 'active'   ? 'active'  :
            s === 'complete' ? 'success' :
            s === 'warning'  ? 'warning' :
            s === 'error'    ? 'error'   : 'pending';
          return next;
        });
      },
      (decision) => {
        const updatedCase = applySourcingDecision(c, decision);
        setCases((prev) => prev.map((x) => (x.request_id === c.request_id ? updatedCase : x)));
        setActiveCase(updatedCase);
        setBackendDecisions((prev) => ({ ...prev, [c.request_id]: decision }));
        setCustomFlowsByRequest((prev) => ({ ...prev, [c.request_id]: sourcingDecisionToFlow(decision) }));
        setLiveStageStatuses(null);
        setToast({ message: `${c.request_id} processed — real agent data loaded.`, type: 'success' });
      },
      (msg) => {
        setToast({ message: `Agent error: ${msg}. Showing demo data.`, type: 'warning' });
        setLiveStageStatuses(null);
      },
    );

    streamCleanupRef.current = cleanup;
  }

  // ─── Navigation handlers ────────────────────────────────────────────────────
  function handleSelectCase(c: Case) {
    setActiveCase(c);
    setActiveModule('pipeline');
  }

  function handleOpenFlow(c: Case) {
    void handleProcessRequest(c);
  }

  // ─── Create new request ─────────────────────────────────────────────────────
  function handleCreateRequest(draft?: NewRequestDraft) {
    const maxId = cases.reduce((max, item) => {
      const n = Number.parseInt(item.request_id.replace('REQ-', ''), 10);
      return Number.isFinite(n) ? Math.max(max, n) : max;
    }, 0);

    const scenario = draft?.scenario ?? 'standard';
    const newCase: Case = {
      request_id: `REQ-${String(maxId + 1).padStart(6, '0')}`,
      scenario,
      status: SCENARIO_STATUS_MAP[scenario],
      confidence: SCENARIO_CONFIDENCE_MAP[scenario],
      category_l2: draft?.category_l2?.trim() || 'General Services',
      country: draft?.country?.trim() || 'DE',
      budget_amount: draft?.budget_amount && draft.budget_amount > 0 ? draft.budget_amount : 50000,
      currency: draft?.currency || 'EUR',
    };

    const fullDraft: NewRequestDraft = {
      scenario,
      category_l2: draft?.category_l2?.trim() || 'General Services',
      country: draft?.country?.trim() || 'DE',
      budget_amount: draft?.budget_amount && draft.budget_amount > 0 ? draft.budget_amount : 50000,
      currency: draft?.currency || 'EUR',
      quantity: draft?.quantity && draft.quantity > 0 ? draft.quantity : 100,
      unit_of_measure: draft?.unit_of_measure || 'unit',
      required_by_date: draft?.required_by_date || '2026-12-31',
      request_text: draft?.request_text || 'New sourcing request created manually.',
      preferred_supplier_stated: draft?.preferred_supplier_stated || 'None',
    };

    const customFlow = buildFlowFromDraft(newCase, fullDraft);

    setCases((prev) => [newCase, ...prev]);
    setCustomFlowsByRequest((prev) => ({ ...prev, [newCase.request_id]: customFlow }));

    // Persist to backend database (fire-and-forget — UI doesn't block on this)
    if (apiOnline) {
      createRequest({
        request_id: newCase.request_id,
        category_l2: newCase.category_l2,
        country: newCase.country,
        budget_amount: newCase.budget_amount,
        currency: newCase.currency,
        quantity: fullDraft.quantity,
        unit_of_measure: fullDraft.unit_of_measure,
        required_by_date: fullDraft.required_by_date,
        request_text: fullDraft.request_text,
        preferred_supplier_mentioned: fullDraft.preferred_supplier_stated !== 'None' ? fullDraft.preferred_supplier_stated : null,
        scenario_tags: [scenario],
      }).catch(console.error);
    }

    setActiveCase(newCase);
    setActiveModule('pipeline');
  }

  // ─── Module renderer ────────────────────────────────────────────────────────
  function renderModule() {
    switch (activeModule) {
      case 'command':
        return (
          <CommandCenter
            cases={cases}
            requestsSummary={requestsSummary}
            onSelectCase={handleSelectCase}
            onQuickCreate={() => handleCreateRequest()}
            onOpenFlow={handleOpenFlow}
            flowOverrides={customFlowsByRequest}
          />
        );
      case 'flow-detail':
        return (
          <FlowDetail
            activeCase={activeCase}
            flowOverrides={customFlowsByRequest}
            liveStageStatuses={liveStageStatuses}
            onBack={() => setActiveModule('command')}
          />
        );
      case 'pipeline':
        return (
          <PipelineView
            cases={cases}
            activeCase={activeCase}
            onSelectCase={handleSelectCase}
            onCreateRequest={handleCreateRequest}
            onOpenFlow={handleOpenFlow}
            flowOverrides={customFlowsByRequest}
          />
        );
      case 'suppliers':
        return <SupplierHub />;
      case 'workers':
        return <WorkersHub />;
      case 'policies':
        return <PolicyHub />;
      case 'settings':
        return <SettingsHub />;
      case 'communication':
        return <CommunicationHub />;
      default:
        return (
          <CommandCenter
            cases={cases}
            requestsSummary={requestsSummary}
            onSelectCase={handleSelectCase}
            onQuickCreate={() => handleCreateRequest()}
            onOpenFlow={handleOpenFlow}
            flowOverrides={customFlowsByRequest}
          />
        );
    }
  }

  // ─── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="flex h-screen overflow-hidden bg-chain-gray">
      <Sidebar activeModule={activeModule} setActiveModule={setActiveModule} user={user} onLogout={onLogout} />

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <Header apiOnline={apiOnline} />

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeModule}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="min-h-full"
            >
              {renderModule()}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Toast notification */}
        {toast && (
          <div className={`fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-lg border text-xs font-semibold shadow-lg transition-all ${TOAST_STYLE[toast.type]}`}>
            {toast.message}
          </div>
        )}
      </main>

    </div>
  );
}

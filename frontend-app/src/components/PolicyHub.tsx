import React, { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import {
  getPoliciesThresholds,
  getPoliciesEscalationRules,
  getPoliciesPreferredSuppliers,
  getPoliciesRestrictedSuppliers,
  getPoliciesCategoryRules,
  getPoliciesGeographyRules,
} from '../lib/api';
import { cn } from '../lib/utils';
import {
  ShieldCheck,
  Search,
  Filter,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  Star,
  MapPin,
  Gavel,
  FileText,
  BookOpen,
  Scale,
  Landmark,
  Globe,
  DollarSign,
  Users,
  ArrowUpDown,
  Plus,
  Pencil,
  Trash2,
  ShieldAlert,
  ArrowRight,
  Layers,
  Bot,
  Upload,
  X,
  Loader2,
  MessageSquare,
  Send,
  File,
  Download,
} from 'lucide-react';

import policiesJsonRaw from '../../data/policies.json?raw';

const API_BASE =
  (typeof import.meta !== 'undefined' && (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL) ||
  'https://chainiq-crud-api.azurewebsites.net';

function stripComments(raw: string): string {
  return raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

interface ApprovalThreshold {
  threshold_id: string;
  currency: string;
  min_amount?: number;
  max_amount?: number;
  min_value?: number;
  max_value?: number | null;
  min_supplier_quotes?: number;
  quotes_required?: number;
  managed_by?: string[];
  approvers?: string[];
  deviation_approval_required_from?: string[];
  deviation_approval?: string[];
  policy_note?: string;
}

interface PreferredSupplier {
  supplier_id: string;
  supplier_name: string;
  category_l1: string;
  category_l2: string;
  region_scope?: string[];
  policy_note: string;
}

interface RestrictedSupplier {
  supplier_id: string;
  supplier_name: string;
  category_l1: string;
  category_l2: string;
  restriction_scope: string[];
  restriction_reason: string;
}

interface CategoryRule {
  rule_id: string;
  category_l1: string;
  category_l2: string;
  rule_type: string;
  rule_text: string;
}

interface GeographyRule {
  rule_id: string;
  country?: string;
  region?: string;
  applies_to_country?: string;
  applies_to_region?: string;
  countries?: string[];
  rule_type?: string;
  rule?: string;
  rule_text?: string;
  applies_to?: string[];
}

interface EscalationRule {
  rule_id: string;
  trigger: string;
  action?: string;
  escalate_to?: string;
  escalation_target?: string;
  applies_to_currencies?: string[];
}

interface PoliciesData {
  approval_thresholds: ApprovalThreshold[];
  preferred_suppliers: PreferredSupplier[];
  restricted_suppliers: RestrictedSupplier[];
  category_rules: CategoryRule[];
  geography_rules: GeographyRule[];
  escalation_rules: EscalationRule[];
}

function parseLocalPolicies(): PoliciesData {
  try {
    return JSON.parse(stripComments(policiesJsonRaw)) as PoliciesData;
  } catch {
    return { approval_thresholds: [], preferred_suppliers: [], restricted_suppliers: [], category_rules: [], geography_rules: [], escalation_rules: [] };
  }
}

const LOCAL_POLICIES = parseLocalPolicies();

type TabId = 'thresholds' | 'preferred' | 'restricted' | 'category' | 'geography' | 'escalation' | 'docs';

const TAB_DEFS: { id: TabId; label: string; icon: typeof ShieldCheck }[] = [
  { id: 'thresholds', label: 'Approval Thresholds', icon: DollarSign },
  { id: 'preferred', label: 'Preferred Suppliers', icon: Star },
  { id: 'restricted', label: 'Restricted Suppliers', icon: ShieldAlert },
  { id: 'category', label: 'Category Rules', icon: Layers },
  { id: 'geography', label: 'Geography Rules', icon: Globe },
  { id: 'escalation', label: 'Escalation Rules', icon: ArrowUpDown },
  { id: 'docs', label: 'Documentation & Legal', icon: Scale },
];

interface UploadedDoc {
  documentId: string;
  fileName: string;
  category: string;
  section: string;
  size?: number;
  uploadedAt?: string;
  contentType?: string;
  chunks?: number;
}

/* ══════════════════════════════════════════════════════════════════════════════
   MODAL — Add Rule
   ══════════════════════════════════════════════════════════════════════════════ */
function AddRuleModal({ type, onClose, onCreated }: { type: TabId; onClose: () => void; onCreated: () => void }) {
  const [fields, setFields] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (k: string, v: string) => setFields((f) => ({ ...f, [k]: v }));

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      let url = '';
      let body: Record<string, unknown> = {};

      if (type === 'category') {
        url = `${API_BASE}/policies/category-rules`;
        body = { rule_id: fields.rule_id, category_l1: fields.category_l1, category_l2: fields.category_l2, rule_type: fields.rule_type, rule_text: fields.rule_text };
      } else if (type === 'geography') {
        url = `${API_BASE}/policies/geography-rules`;
        body = { rule_id: fields.rule_id, applies_to_country: fields.country || null, applies_to_region: fields.region || null, rule_type: fields.rule_type, rule_text: fields.rule_text };
      } else if (type === 'escalation') {
        url = `${API_BASE}/policies/escalation-rules`;
        body = { rule_id: fields.rule_id, trigger_name: fields.trigger, action: fields.action || 'escalate', escalate_to: fields.escalate_to };
      } else if (type === 'thresholds') {
        url = `${API_BASE}/policies/thresholds`;
        body = {
          threshold_id: fields.threshold_id, currency: fields.currency,
          min_amount: parseFloat(fields.min_amount || '0'), max_amount: parseFloat(fields.max_amount || '0'),
          quotes_required: parseInt(fields.quotes_required || '1', 10),
          managed_by: fields.managed_by ? fields.managed_by.split(',').map((s) => s.trim()) : [],
          deviation_approval: fields.deviation_approval ? fields.deviation_approval.split(',').map((s) => s.trim()) : [],
        };
      }

      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create rule');
      onCreated();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const renderFields = () => {
    switch (type) {
      case 'category':
        return (
          <>
            <Field label="Rule ID" placeholder="CR-015" value={fields.rule_id} onChange={(v) => set('rule_id', v)} />
            <Field label="Category L1" placeholder="IT & Telecom" value={fields.category_l1} onChange={(v) => set('category_l1', v)} />
            <Field label="Category L2" placeholder="Cloud Infrastructure" value={fields.category_l2} onChange={(v) => set('category_l2', v)} />
            <Field label="Rule Type" placeholder="mandatory_requirement" value={fields.rule_type} onChange={(v) => set('rule_type', v)} />
            <TextArea label="Rule Text" placeholder="All cloud services must have SOC2 certification..." value={fields.rule_text} onChange={(v) => set('rule_text', v)} />
          </>
        );
      case 'geography':
        return (
          <>
            <Field label="Rule ID" placeholder="GR-012" value={fields.rule_id} onChange={(v) => set('rule_id', v)} />
            <Field label="Country (2-letter)" placeholder="DE" value={fields.country} onChange={(v) => set('country', v)} />
            <Field label="Region" placeholder="EU" value={fields.region} onChange={(v) => set('region', v)} />
            <Field label="Rule Type" placeholder="data_residency" value={fields.rule_type} onChange={(v) => set('rule_type', v)} />
            <TextArea label="Rule Text" placeholder="Data must be stored within EU..." value={fields.rule_text} onChange={(v) => set('rule_text', v)} />
          </>
        );
      case 'escalation':
        return (
          <>
            <Field label="Rule ID" placeholder="ESC-010" value={fields.rule_id} onChange={(v) => set('rule_id', v)} />
            <Field label="Trigger" placeholder="budget_over_500k" value={fields.trigger} onChange={(v) => set('trigger', v)} />
            <Field label="Action" placeholder="escalate" value={fields.action} onChange={(v) => set('action', v)} />
            <Field label="Escalate To" placeholder="CFO" value={fields.escalate_to} onChange={(v) => set('escalate_to', v)} />
          </>
        );
      case 'thresholds':
        return (
          <>
            <Field label="Threshold ID" placeholder="T-CHF-4" value={fields.threshold_id} onChange={(v) => set('threshold_id', v)} />
            <Field label="Currency" placeholder="EUR" value={fields.currency} onChange={(v) => set('currency', v)} />
            <Field label="Min Amount" placeholder="0" value={fields.min_amount} onChange={(v) => set('min_amount', v)} />
            <Field label="Max Amount" placeholder="50000" value={fields.max_amount} onChange={(v) => set('max_amount', v)} />
            <Field label="Quotes Required" placeholder="3" value={fields.quotes_required} onChange={(v) => set('quotes_required', v)} />
            <Field label="Managed By (comma-separated)" placeholder="Buyer, Category Manager" value={fields.managed_by} onChange={(v) => set('managed_by', v)} />
            <Field label="Deviation Approval (comma-separated)" placeholder="Head of Procurement" value={fields.deviation_approval} onChange={(v) => set('deviation_approval', v)} />
          </>
        );
      default:
        return <p className="text-xs text-slate-400">This rule type does not support manual creation.</p>;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <h3 className="font-display font-bold text-sm text-chain-black uppercase tracking-wider">
            Add {type === 'thresholds' ? 'Threshold' : type === 'category' ? 'Category Rule' : type === 'geography' ? 'Geography Rule' : 'Escalation Rule'}
          </h3>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded transition-colors"><X className="w-4 h-4 text-slate-400" /></button>
        </div>
        <div className="p-5 space-y-4">
          {renderFields()}
          {error && <p className="text-xs text-chain-red font-medium">{error}</p>}
        </div>
        <div className="p-5 border-t border-slate-100 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-xs font-semibold text-slate-500 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-xs font-semibold text-white bg-chain-red rounded-lg hover:bg-chain-red/90 transition-colors disabled:opacity-50 flex items-center gap-1.5">
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Create Rule
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, placeholder, value, onChange }: { label: string; placeholder: string; value?: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</label>
      <input
        type="text"
        placeholder={placeholder}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-chain-red/20 focus:border-chain-red"
      />
    </div>
  );
}

function TextArea({ label, placeholder, value, onChange }: { label: string; placeholder: string; value?: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</label>
      <textarea
        placeholder={placeholder}
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-chain-red/20 focus:border-chain-red resize-none"
      />
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ══════════════════════════════════════════════════════════════════════════════ */

export default function PolicyHub() {
  const [policies, setPolicies] = useState<PoliciesData>(LOCAL_POLICIES);
  const [activeTab, setActiveTab] = useState<TabId>('thresholds');
  const [searchTerm, setSearchTerm] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [expandedDocs, setExpandedDocs] = useState<Set<string>>(new Set(['uploaded']));
  const [showAddModal, setShowAddModal] = useState(false);

  // Documents & RAG state
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDoc[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [ragQuestion, setRagQuestion] = useState('');
  const [ragAnswer, setRagAnswer] = useState('');
  const [ragSources, setRagSources] = useState<{ fileName: string; section: string; score: number }[]>([]);
  const [ragLoading, setRagLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadPolicies = useCallback(() => {
    Promise.all([
      getPoliciesThresholds(),
      getPoliciesEscalationRules(),
      getPoliciesPreferredSuppliers(),
      getPoliciesRestrictedSuppliers(),
      getPoliciesCategoryRules(),
      getPoliciesGeographyRules(),
    ]).then(([
      { approval_thresholds },
      { escalation_rules },
      { preferred_suppliers },
      { restricted_suppliers },
      { category_rules },
      { geography_rules },
    ]) => {
      setPolicies({
        approval_thresholds: approval_thresholds as unknown as ApprovalThreshold[],
        escalation_rules: (escalation_rules as Record<string, unknown>[]).map((r) => ({
          rule_id: r.rule_id as string, trigger: r.trigger as string, action: r.action as string, escalate_to: r.escalate_to as string,
        })) as EscalationRule[],
        preferred_suppliers: preferred_suppliers as unknown as PreferredSupplier[],
        restricted_suppliers: restricted_suppliers as unknown as RestrictedSupplier[],
        category_rules: category_rules as unknown as CategoryRule[],
        geography_rules: geography_rules as unknown as GeographyRule[],
      });
    }).catch(() => {});
  }, []);

  useEffect(() => { loadPolicies(); }, [loadPolicies]);

  // Load uploaded documents
  const loadDocuments = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/documents`);
      const data = await res.json();
      setUploadedDocs(data.documents || []);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { loadDocuments(); }, [loadDocuments]);

  // Upload document handler
  async function handleUploadFile(file: globalThis.File) {
    setUploading(true);
    setUploadError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', categoryFilter !== 'all' ? categoryFilter : 'general');
      fd.append('section', 'Documentation & Legal');
      const res = await fetch(`${API_BASE}/documents/upload`, { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      await loadDocuments();
    } catch (err: any) {
      setUploadError(err.message);
    } finally {
      setUploading(false);
    }
  }

  // Delete document handler
  async function handleDeleteDoc(docId: string) {
    try {
      await fetch(`${API_BASE}/documents/${encodeURIComponent(docId)}`, { method: 'DELETE' });
      await loadDocuments();
    } catch { /* ignore */ }
  }

  // RAG query
  async function handleRagQuery() {
    if (!ragQuestion.trim()) return;
    setRagLoading(true);
    setRagAnswer('');
    setRagSources([]);
    try {
      const res = await fetch(`${API_BASE}/documents/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: ragQuestion }),
      });
      const data = await res.json();
      setRagAnswer(data.answer || 'No answer generated.');
      setRagSources(data.sources || []);
    } catch {
      setRagAnswer('Error connecting to the RAG system. Try again.');
    } finally {
      setRagLoading(false);
    }
  }

  // Delete a rule
  async function handleDeleteRule(ruleId: string, table: string) {
    try {
      await fetch(`${API_BASE}/policies/rule/${encodeURIComponent(ruleId)}?table=${encodeURIComponent(table)}`, { method: 'DELETE' });
      loadPolicies();
    } catch { /* ignore */ }
  }

  const TABS = TAB_DEFS.map((t) => ({
    ...t,
    count: t.id === 'thresholds' ? policies.approval_thresholds.length
         : t.id === 'preferred' ? policies.preferred_suppliers.length
         : t.id === 'restricted' ? policies.restricted_suppliers.length
         : t.id === 'category' ? policies.category_rules.length
         : t.id === 'geography' ? policies.geography_rules.length
         : t.id === 'escalation' ? policies.escalation_rules.length
         : uploadedDocs.length || undefined,
  }));

  const toggleDocSection = (id: string) => {
    setExpandedDocs((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const uniqueCurrencies = useMemo(() =>
    [...new Set(policies.approval_thresholds.map((t) => t.currency))].sort(),
    [policies.approval_thresholds]
  );

  const uniqueCategories = useMemo(() =>
    [...new Set([
      ...policies.preferred_suppliers.map((s) => s.category_l1),
      ...policies.restricted_suppliers.map((s) => s.category_l1),
      ...policies.category_rules.map((r) => r.category_l1),
    ])].sort(),
    [policies.preferred_suppliers, policies.restricted_suppliers, policies.category_rules]
  );

  const filteredThresholds = useMemo(() =>
    policies.approval_thresholds.filter((t) =>
      (currencyFilter === 'all' || t.currency === currencyFilter) &&
      (searchTerm === '' || t.threshold_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.currency.toLowerCase().includes(searchTerm.toLowerCase()))
    ),
    [policies, currencyFilter, searchTerm]
  );

  const filteredPreferred = useMemo(() =>
    policies.preferred_suppliers.filter((s) =>
      (categoryFilter === 'all' || s.category_l1 === categoryFilter) &&
      (searchTerm === '' ||
        s.supplier_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.category_l2.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.supplier_id.toLowerCase().includes(searchTerm.toLowerCase()))
    ),
    [policies, categoryFilter, searchTerm]
  );

  const filteredRestricted = useMemo(() =>
    policies.restricted_suppliers.filter((s) =>
      (categoryFilter === 'all' || s.category_l1 === categoryFilter) &&
      (searchTerm === '' ||
        s.supplier_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.restriction_reason.toLowerCase().includes(searchTerm.toLowerCase()))
    ),
    [policies, categoryFilter, searchTerm]
  );

  const filteredCategoryRules = useMemo(() =>
    policies.category_rules.filter((r) =>
      (categoryFilter === 'all' || r.category_l1 === categoryFilter) &&
      (searchTerm === '' ||
        r.rule_text.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.rule_type.toLowerCase().includes(searchTerm.toLowerCase()))
    ),
    [policies, categoryFilter, searchTerm]
  );

  const filteredGeoRules = useMemo(() =>
    policies.geography_rules.filter((r) =>
      searchTerm === '' ||
      (r.rule_text ?? r.rule ?? '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.country ?? r.applies_to_country ?? r.region ?? r.applies_to_region ?? '').toLowerCase().includes(searchTerm.toLowerCase())
    ),
    [policies, searchTerm]
  );

  const filteredEscalation = useMemo(() =>
    policies.escalation_rules.filter((r) =>
      searchTerm === '' ||
      r.trigger.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.escalate_to ?? r.escalation_target ?? '').toLowerCase().includes(searchTerm.toLowerCase())
    ),
    [policies, searchTerm]
  );

  const fmtAmount = (val: number | null | undefined) => {
    if (val === null || val === undefined) return '\u221E';
    return new Intl.NumberFormat('de-DE').format(val);
  };

  const canAddRule = activeTab === 'thresholds' || activeTab === 'category' || activeTab === 'geography' || activeTab === 'escalation';

  /* ────────────── RENDER SECTIONS ────────────── */

  const renderThresholds = () => (
    <div className="space-y-4">
      <div className="bg-white rounded border border-slate-200 overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 bg-slate-50/50">
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Currency</th>
              <th className="px-4 py-3">Min Amount</th>
              <th className="px-4 py-3">Max Amount</th>
              <th className="px-4 py-3">Quotes</th>
              <th className="px-4 py-3">Managed By</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filteredThresholds.map((t) => {
              const minVal = t.min_amount ?? t.min_value ?? 0;
              const maxVal = t.max_amount ?? t.max_value;
              const quotes = t.min_supplier_quotes ?? t.quotes_required ?? 0;
              const managers = t.managed_by ?? t.approvers ?? [];
              return (
                <tr key={t.threshold_id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-3 text-[10px] font-mono font-bold text-slate-500">{t.threshold_id}</td>
                  <td className="px-4 py-3"><span className="px-2 py-0.5 rounded bg-chain-red/5 text-[10px] font-bold text-chain-red">{t.currency}</span></td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-600">{fmtAmount(minVal)}</td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-600">{fmtAmount(maxVal)}</td>
                  <td className="px-4 py-3 text-xs font-bold text-chain-black">{quotes}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {managers.map((m) => (<span key={m} className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-100 text-slate-500">{m}</span>))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => handleDeleteRule(t.threshold_id, 'approval_thresholds')} className="p-1 rounded hover:bg-chain-red/10 transition-colors" title="Delete">
                      <Trash2 className="w-3.5 h-3.5 text-chain-red/60 hover:text-chain-red" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderSupplierList = (items: PreferredSupplier[]) => (
    <div className="bg-white rounded border border-slate-200 overflow-hidden">
      <table className="w-full text-left">
        <thead>
          <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 bg-slate-50/50">
            <th className="px-4 py-3">Supplier</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3">Region</th>
            <th className="px-4 py-3">Note</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {items.map((s, i) => (
            <tr key={`${s.supplier_id}-${s.category_l2}-${i}`} className="hover:bg-slate-50/50 transition-colors">
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Star className="w-3 h-3 text-jade" />
                  <div>
                    <div className="text-xs font-bold text-chain-black">{s.supplier_name}</div>
                    <div className="text-[10px] font-mono text-slate-400">{s.supplier_id}</div>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3"><span className="text-[10px] text-slate-600">{s.category_l1} &rsaquo; {s.category_l2}</span></td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-1">
                  {(s.region_scope ?? []).map((r) => (<span key={r} className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-500">{r}</span>))}
                  {!s.region_scope && <span className="text-[10px] text-slate-300 italic">Global</span>}
                </div>
              </td>
              <td className="px-4 py-3 text-[10px] text-slate-500 max-w-xs truncate">{s.policy_note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderRestricted = () => (
    <div className="space-y-3">
      {filteredRestricted.map((s, i) => (
        <div key={`${s.supplier_id}-${s.category_l2}-${i}`} className="p-4 bg-white rounded border border-chain-red/10 hover:border-chain-red/30 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-chain-red" />
              <div>
                <span className="text-xs font-bold text-chain-black">{s.supplier_name}</span>
                <span className="text-[10px] font-mono text-slate-400 ml-2">{s.supplier_id}</span>
              </div>
            </div>
            <span className="text-[10px] text-slate-500">{s.category_l1} &rsaquo; {s.category_l2}</span>
          </div>
          <div className="flex items-center gap-3 mb-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Scope:</span>
            {s.restriction_scope.map((r) => (<span key={r} className="px-1.5 py-0.5 rounded bg-chain-red/5 text-[9px] font-bold text-chain-red uppercase">{r}</span>))}
          </div>
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-chain-red shrink-0 mt-0.5" />
            <p className="text-[10px] text-chain-red font-medium">{s.restriction_reason}</p>
          </div>
        </div>
      ))}
    </div>
  );

  const renderCategoryRules = () => (
    <div className="space-y-3">
      {filteredCategoryRules.map((r) => (
        <div key={r.rule_id} className="p-4 bg-white rounded border border-slate-200 hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-mono font-bold text-slate-500">{r.rule_id}</span>
              <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-chain-red/5 text-chain-red">{r.rule_type.replace(/_/g, ' ')}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-400">{r.category_l1} &rsaquo; {r.category_l2}</span>
              <button onClick={() => handleDeleteRule(r.rule_id, 'category_rules')} className="p-1 rounded hover:bg-chain-red/10 transition-colors" title="Delete">
                <Trash2 className="w-3 h-3 text-slate-400 hover:text-chain-red" />
              </button>
            </div>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{r.rule_text}</p>
        </div>
      ))}
    </div>
  );

  const renderGeoRules = () => (
    <div className="space-y-3">
      {filteredGeoRules.map((r) => (
        <div key={r.rule_id} className="p-4 bg-white rounded border border-slate-200 hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-mono font-bold text-slate-500">{r.rule_id}</span>
              <div className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-chain-red" />
                <span className="text-[10px] font-bold text-chain-black uppercase">
                  {r.country ?? r.applies_to_country ?? r.region ?? r.applies_to_region ?? 'Global'}
                </span>
              </div>
              {r.rule_type && <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-100 text-slate-500">{r.rule_type.replace(/_/g, ' ')}</span>}
            </div>
            <button onClick={() => handleDeleteRule(r.rule_id, 'geography_rules')} className="p-1 rounded hover:bg-chain-red/10 transition-colors" title="Delete">
              <Trash2 className="w-3 h-3 text-slate-400 hover:text-chain-red" />
            </button>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{r.rule_text ?? r.rule}</p>
          {(r.applies_to || r.countries) && (
            <div className="flex items-center gap-2 mt-2">
              <span className="text-[10px] text-slate-400 font-bold">Applies to:</span>
              {(r.applies_to || r.countries || []).map((a) => (<span key={a} className="px-1.5 py-0.5 rounded bg-slate-100 text-[9px] font-bold text-slate-500">{a}</span>))}
            </div>
          )}
        </div>
      ))}
    </div>
  );

  const renderEscalation = () => (
    <div className="space-y-3">
      {filteredEscalation.map((r) => (
        <div key={r.rule_id} className="p-4 bg-white rounded border border-slate-200 hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono font-bold text-slate-500">{r.rule_id}</span>
            <button onClick={() => handleDeleteRule(r.rule_id, 'escalation_rules')} className="p-1 rounded hover:bg-chain-red/10 transition-colors" title="Delete">
              <Trash2 className="w-3 h-3 text-slate-400 hover:text-chain-red" />
            </button>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="px-3 py-2 rounded bg-amber/10 border border-amber/20">
              <div className="text-[9px] font-bold text-amber uppercase tracking-widest mb-0.5">Trigger</div>
              <div className="text-xs font-medium text-chain-black">{r.trigger.replace(/_/g, ' ')}</div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300" />
            <div className="px-3 py-2 rounded bg-chain-red/5 border border-chain-red/10">
              <div className="text-[9px] font-bold text-chain-red uppercase tracking-widest mb-0.5">Escalate To</div>
              <div className="text-xs font-medium text-chain-black">{r.escalate_to ?? r.escalation_target ?? r.action}</div>
            </div>
            {r.applies_to_currencies && (
              <div className="flex items-center gap-1 ml-2">
                {r.applies_to_currencies.map((c) => (<span key={c} className="px-1.5 py-0.5 rounded bg-slate-100 text-[9px] font-bold text-slate-500">{c}</span>))}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );

  const renderDocs = () => (
    <div className="space-y-4">
      {/* RAG AI Agent banner */}
      <div className="p-4 rounded border border-dashed border-chain-red/20 bg-chain-red/[0.02]">
        <div className="flex items-center gap-2 mb-2">
          <Bot className="w-4 h-4 text-chain-red" />
          <span className="text-[10px] font-bold text-chain-red uppercase tracking-[0.2em]">AI Agent RAG Index</span>
        </div>
        <p className="text-[11px] text-slate-600 leading-relaxed">
          Upload documents (.txt, .md, .csv, .json, .pdf) and they will be automatically chunked, embedded, and indexed using Azure AI Search + Azure OpenAI.
          The procurement agent uses these documents for retrieval-augmented generation (RAG) to make policy-informed decisions.
        </p>
      </div>

      {/* Upload area */}
      <div className="bg-white rounded border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs font-bold text-chain-black uppercase tracking-wider flex items-center gap-2">
            <Upload className="w-4 h-4 text-chain-red" /> Upload Document
          </h3>
          {uploading && <Loader2 className="w-4 h-4 animate-spin text-chain-red" />}
        </div>
        <div
          className="border-2 border-dashed border-slate-200 rounded-lg p-8 text-center hover:border-chain-red/30 transition-colors cursor-pointer"
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('border-chain-red/50'); }}
          onDragLeave={(e) => { e.currentTarget.classList.remove('border-chain-red/50'); }}
          onDrop={(e) => { e.preventDefault(); e.currentTarget.classList.remove('border-chain-red/50'); const f = e.dataTransfer.files[0]; if (f) handleUploadFile(f); }}
        >
          <Upload className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-xs font-semibold text-chain-black">Drop a file here or click to browse</p>
          <p className="text-[10px] text-slate-400 mt-1">Supports .txt, .md, .csv, .json, .pdf</p>
        </div>
        <input ref={fileInputRef} type="file" className="hidden" accept=".txt,.md,.csv,.json,.pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUploadFile(f); e.target.value = ''; }} />
        {uploadError && <p className="text-xs text-chain-red font-medium mt-2">{uploadError}</p>}
      </div>

      {/* Uploaded documents list */}
      <div className="bg-white rounded border border-slate-200 overflow-hidden">
        <button onClick={() => toggleDocSection('uploaded')} className="w-full p-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-chain-red/5 text-chain-red"><FileText className="w-5 h-5" /></div>
            <div className="text-left">
              <h3 className="font-display font-bold text-sm text-chain-black">Uploaded Documents</h3>
              <p className="text-[10px] text-slate-500 mt-0.5">Documents indexed in the RAG system for AI agent knowledge</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-400">{uploadedDocs.length} docs</span>
            {expandedDocs.has('uploaded') ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
          </div>
        </button>
        {expandedDocs.has('uploaded') && (
          <div className="border-t border-slate-100">
            {uploadedDocs.length === 0 ? (
              <div className="p-8 text-center">
                <File className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs text-slate-400">No documents uploaded yet. Upload your first document above.</p>
              </div>
            ) : (
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-50/50">
                    <th className="px-4 py-2">Document</th>
                    <th className="px-4 py-2">Category</th>
                    <th className="px-4 py-2">Uploaded</th>
                    <th className="px-4 py-2">Chunks</th>
                    <th className="px-4 py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {uploadedDocs.map((doc) => (
                    <tr key={doc.documentId} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <FileText className="w-3.5 h-3.5 text-chain-red" />
                          <span className="text-xs font-medium text-chain-black">{doc.fileName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3"><span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-100 text-slate-500">{doc.category}</span></td>
                      <td className="px-4 py-3 text-[10px] text-slate-400">{doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString() : '—'}</td>
                      <td className="px-4 py-3 text-[10px] font-bold text-chain-black">{doc.chunks ?? '—'}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => handleDeleteDoc(doc.documentId)} className="p-1 rounded hover:bg-chain-red/10 transition-colors" title="Delete document & index">
                          <Trash2 className="w-3.5 h-3.5 text-slate-400 hover:text-chain-red" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* RAG Query Panel */}
      <div className="bg-white rounded border border-slate-200 p-5">
        <div className="flex items-center gap-2 mb-3">
          <MessageSquare className="w-4 h-4 text-chain-red" />
          <h3 className="text-xs font-bold text-chain-black uppercase tracking-wider">Ask the Policy Agent</h3>
        </div>
        <p className="text-[10px] text-slate-400 mb-3">
          Ask questions about your uploaded documents. The AI will search through all indexed content and generate an answer with sources.
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            value={ragQuestion}
            onChange={(e) => setRagQuestion(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleRagQuery()}
            placeholder="e.g. What are the data residency requirements for Germany?"
            className="flex-1 text-sm px-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-chain-red/20 focus:border-chain-red placeholder:text-slate-300"
          />
          <button
            onClick={handleRagQuery}
            disabled={ragLoading || !ragQuestion.trim()}
            className="px-4 py-2.5 bg-chain-red text-white rounded-lg text-xs font-semibold hover:bg-chain-red/90 transition-colors disabled:opacity-50 flex items-center gap-1.5"
          >
            {ragLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Ask
          </button>
        </div>
        {ragAnswer && (
          <div className="mt-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
            <div className="flex items-center gap-2 mb-2">
              <Bot className="w-4 h-4 text-chain-red" />
              <span className="text-[10px] font-bold text-chain-red uppercase tracking-widest">AI Answer</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{ragAnswer}</p>
            {ragSources.length > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-200">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Sources</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {ragSources.map((s, i) => (
                    <span key={i} className="px-2 py-0.5 rounded bg-chain-red/5 text-[9px] font-bold text-chain-red">
                      {s.fileName} ({(s.score * 100).toFixed(0)}%)
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Static reference docs */}
      {DOCS_SECTIONS.map((section) => (
        <div key={section.id} className="bg-white rounded border border-slate-200 overflow-hidden">
          <button onClick={() => toggleDocSection(section.id)} className="w-full p-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded bg-chain-red/5 text-chain-red"><section.icon className="w-5 h-5" /></div>
              <div className="text-left">
                <h3 className="font-display font-bold text-sm text-chain-black">{section.title}</h3>
                <p className="text-[10px] text-slate-500 mt-0.5">{section.description}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-400">{section.items.length} docs</span>
              {expandedDocs.has(section.id) ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
            </div>
          </button>
          {expandedDocs.has(section.id) && (
            <div className="border-t border-slate-100">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-50/50">
                    <th className="px-4 py-2">Document</th>
                    <th className="px-4 py-2">Type</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2">Region</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {section.items.map((item, i) => (
                    <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <FileText className="w-3.5 h-3.5 text-slate-400" />
                          <span className="text-xs font-medium text-chain-black">{item.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3"><span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-100 text-slate-500">{item.type}</span></td>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-1 text-[10px] font-bold text-jade uppercase">
                          <div className="w-1.5 h-1.5 rounded-full bg-jade" />{item.status}
                        </span>
                      </td>
                      <td className="px-4 py-3"><span className="px-1.5 py-0.5 rounded bg-chain-red/5 text-[9px] font-bold text-chain-red">{item.region}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ))}
    </div>
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'thresholds': return renderThresholds();
      case 'preferred': return renderSupplierList(filteredPreferred);
      case 'restricted': return renderRestricted();
      case 'category': return renderCategoryRules();
      case 'geography': return renderGeoRules();
      case 'escalation': return renderEscalation();
      case 'docs': return renderDocs();
    }
  };

  return (
    <div className="p-8 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-chain-red rounded flex items-center justify-center shadow-lg shadow-chain-red/20">
            <Gavel className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-display font-bold text-2xl text-chain-black tracking-tight uppercase">Policy &amp; Rules Engine</h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.3em] mt-1">
              Manage procurement policies &middot; Automatic &amp; Manual governance
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Rules</div>
            <div className="text-xl font-display font-bold text-chain-red">
              {policies.approval_thresholds.length + policies.preferred_suppliers.length +
                policies.restricted_suppliers.length + policies.category_rules.length +
                policies.geography_rules.length + policies.escalation_rules.length}
            </div>
          </div>
          <div className="h-10 w-px bg-slate-200" />
          {canAddRule && (
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded bg-chain-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-chain-red transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Rule
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "p-3 rounded border text-left transition-all",
              activeTab === tab.id
                ? "border-chain-red bg-chain-red/5 ring-1 ring-chain-red/20"
                : "border-slate-200 bg-white hover:border-slate-300"
            )}
          >
            <tab.icon className={cn("w-4 h-4 mb-1", activeTab === tab.id ? "text-chain-red" : "text-slate-400")} />
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 truncate">{tab.label}</div>
            {tab.count !== undefined && (
              <div className={cn("text-lg font-display font-bold mt-0.5", activeTab === tab.id ? "text-chain-red" : "text-chain-black")}>{tab.count}</div>
            )}
          </button>
        ))}
      </div>

      {/* Search + Filters */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search rules, suppliers, triggers, regions..."
            className="w-full pl-10 pr-4 py-2.5 rounded border border-slate-200 text-sm text-slate-600 placeholder:text-slate-300 focus:outline-none focus:border-chain-red focus:ring-1 focus:ring-chain-red/20"
          />
        </div>
        {(activeTab === 'preferred' || activeTab === 'restricted' || activeTab === 'category') && (
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="px-3 py-2.5 rounded border border-slate-200 text-xs font-medium text-slate-600 bg-white">
            <option value="all">All Categories</option>
            {uniqueCategories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
        {activeTab === 'thresholds' && (
          <select value={currencyFilter} onChange={(e) => setCurrencyFilter(e.target.value)} className="px-3 py-2.5 rounded border border-slate-200 text-xs font-medium text-slate-600 bg-white">
            <option value="all">All Currencies</option>
            {uniqueCurrencies.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
      </div>

      {/* Content */}
      <div className="min-h-[400px]">{renderContent()}</div>

      {/* Add Rule Modal */}
      {showAddModal && canAddRule && (
        <AddRuleModal type={activeTab} onClose={() => setShowAddModal(false)} onCreated={loadPolicies} />
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   STATIC DOCS SECTIONS (reference)
   ══════════════════════════════════════════════════════════════════════════════ */

const DOCS_SECTIONS = [
  {
    id: 'procurement-law',
    title: 'Procurement Legislation',
    icon: Landmark,
    description: 'National and EU public procurement directives, tender law requirements, and competitive bidding obligations.',
    items: [
      { name: 'EU Procurement Directive 2014/24/EU', type: 'Regulation', status: 'active', region: 'EU' },
      { name: 'Swiss Federal Procurement Act (BöB)', type: 'Legislation', status: 'active', region: 'CH' },
      { name: 'German Competition Law (GWB Part 4)', type: 'Legislation', status: 'active', region: 'DE' },
      { name: 'French Public Procurement Code (CMP)', type: 'Legislation', status: 'active', region: 'FR' },
    ],
  },
  {
    id: 'contracts',
    title: 'Contract Templates & Frameworks',
    icon: FileText,
    description: 'Standard contract clauses, framework agreement templates, NDAs, and master service agreements.',
    items: [
      { name: 'Master Service Agreement (MSA) Template v3.2', type: 'Template', status: 'active', region: 'Global' },
      { name: 'Framework Agreement — IT Hardware', type: 'Framework', status: 'active', region: 'EU' },
      { name: 'Framework Agreement — Cloud Services', type: 'Framework', status: 'active', region: 'Global' },
      { name: 'Standard NDA Template', type: 'Template', status: 'active', region: 'Global' },
      { name: 'Data Processing Agreement (DPA)', type: 'Template', status: 'active', region: 'EU' },
    ],
  },
  {
    id: 'data-privacy',
    title: 'Data Privacy & Compliance',
    icon: ShieldCheck,
    description: 'GDPR, LGPD, CCPA, and regional data protection requirements affecting supplier selection.',
    items: [
      { name: 'GDPR Compliance Guidelines', type: 'Regulation', status: 'active', region: 'EU' },
      { name: 'Swiss nFADP (revFADP)', type: 'Regulation', status: 'active', region: 'CH' },
      { name: 'Brazil LGPD Requirements', type: 'Regulation', status: 'active', region: 'BR' },
      { name: 'US CCPA / CPRA Guidelines', type: 'Regulation', status: 'active', region: 'US' },
      { name: 'Singapore PDPA Standards', type: 'Regulation', status: 'active', region: 'SG' },
    ],
  },
  {
    id: 'supplier-agreements',
    title: 'Supplier Agreements & SLAs',
    icon: Users,
    description: 'Active supplier agreements, SLA definitions, penalty clauses, and performance benchmarks.',
    items: [
      { name: 'Dell Enterprise Europe — SLA 2026', type: 'SLA', status: 'active', region: 'EU' },
      { name: 'Azure Enterprise — Cloud SLA', type: 'SLA', status: 'active', region: 'Global' },
      { name: 'Accenture Advisory — Rate Card 2026', type: 'Rate Card', status: 'active', region: 'EU' },
      { name: 'Kinnarps — Furniture Framework', type: 'Framework', status: 'active', region: 'EU' },
      { name: 'WPP Performance — Media Services SLA', type: 'SLA', status: 'active', region: 'EU' },
    ],
  },
  {
    id: 'esg-standards',
    title: 'ESG & Sustainability Standards',
    icon: BookOpen,
    description: 'Environmental, social, and governance criteria for supplier evaluation and assessments.',
    items: [
      { name: 'Corporate ESG Policy v2.1', type: 'Policy', status: 'active', region: 'Global' },
      { name: 'Supplier Code of Conduct', type: 'Policy', status: 'active', region: 'Global' },
      { name: 'Carbon Footprint Reporting Requirements', type: 'Standard', status: 'active', region: 'EU' },
      { name: 'Modern Slavery Statement', type: 'Compliance', status: 'active', region: 'Global' },
    ],
  },
];

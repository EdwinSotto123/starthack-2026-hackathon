import React, { useMemo, useState, useEffect } from 'react';
import { cn } from '../lib/utils';
import {
  Search,
  Mail,
  Phone,
  Globe,
  Building2,
  AlertTriangle,
  Star,
  Package,
  MapPin,
  Clock,
  FileText,
  MessageCircle,
  Send,
  ChevronRight,
  Award,
  TrendingUp,
  History,
  BadgeCheck,
  Ban,
  Briefcase,
  Users,
} from 'lucide-react';

import { getSuppliers, getHistoricalAwards } from '../lib/api';

/* ─── CSV parser ─── */
function parseCsv(raw: string): Array<Record<string, string>> {
  const rows: Array<Record<string, string>> = [];
  const lines = raw.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim().length > 0);
  if (!lines.length) return rows;
  const parseLine = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') { if (inQ && line[i + 1] === '"') { current += '"'; i++; } else { inQ = !inQ; } }
      else if (c === ',' && !inQ) { out.push(current); current = ''; }
      else { current += c; }
    }
    out.push(current);
    return out;
  };
  const headers = parseLine(lines[0]).map((h) => h.trim());
  for (let i = 1; i < lines.length; i++) {
    const cols = parseLine(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => { row[h] = (cols[idx] ?? '').trim(); });
    rows.push(row);
  }
  return rows;
}

function toNum(v: string, f = 0) { const n = Number.parseFloat(v); return Number.isFinite(n) ? n : f; }
function toBool(v: string) { return v.toLowerCase() === 'true'; }

/* ─── Contact generation (deterministic from supplier data) ─── */
function generateContact(name: string, id: string) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '.');
  const domain = slug.split('.').filter(Boolean).slice(0, 2).join('') + '.com';
  const hash = id.replace('SUP-', '');
  return {
    email: `procurement@${domain}`,
    salesEmail: `sales.team@${domain}`,
    phone: `+49 ${hash.slice(0, 3)} ${hash.slice(1)}${Math.abs(parseInt(hash) * 7 % 900 + 100)}`,
    website: `https://www.${domain}`,
    accountManager: `Account Manager #${hash}`,
  };
}

/* ─── Types ─── */
interface SupplierProfile {
  supplier_id: string;
  supplier_name: string;
  country_hq: string;
  categories: { l1: string; l2: string; pricing_model: string }[];
  service_regions: string[];
  currency: string;
  quality_score: number;
  risk_score: number;
  esg_score: number;
  preferred: boolean;
  restricted: boolean;
  restriction_reason: string;
  contract_status: string;
  data_residency: boolean;
  capacity: number;
  contact: ReturnType<typeof generateContact>;
  awards: AwardRecord[];
}

interface AwardRecord {
  award_id: string;
  request_id: string;
  award_date: string;
  category_l2: string;
  country: string;
  total_value: number;
  currency: string;
  awarded: boolean;
  decision_rationale: string;
  savings_pct: number;
  lead_time_days: number;
}

interface CommEvent {
  date: string;
  type: 'rfq_sent' | 'quote_received' | 'award_notification' | 'contract_signed' | 'meeting' | 'email';
  subject: string;
  detail: string;
}

function buildCommHistory(awards: AwardRecord[], supplierName: string): CommEvent[] {
  const events: CommEvent[] = [];
  awards.forEach((aw) => {
    const d = new Date(aw.award_date);
    const rfqDate = new Date(d.getTime() - 14 * 86400000);
    const quoteDate = new Date(d.getTime() - 7 * 86400000);

    events.push({
      date: rfqDate.toISOString().slice(0, 10),
      type: 'rfq_sent',
      subject: `RFQ for ${aw.category_l2} (${aw.request_id})`,
      detail: `Sent request for quotation to ${supplierName} for ${aw.category_l2} in ${aw.country}. Requested delivery timeline and volume pricing.`,
    });
    events.push({
      date: quoteDate.toISOString().slice(0, 10),
      type: 'quote_received',
      subject: `Quote received — ${aw.currency} ${aw.total_value.toLocaleString()}`,
      detail: `${supplierName} submitted commercial proposal: ${aw.currency} ${aw.total_value.toLocaleString()} with ${aw.lead_time_days}-day lead time.`,
    });
    if (aw.awarded) {
      events.push({
        date: aw.award_date,
        type: 'award_notification',
        subject: `Award confirmed for ${aw.request_id}`,
        detail: `${supplierName} was selected. Rationale: ${aw.decision_rationale}. Savings: ${aw.savings_pct}%.`,
      });
      const contractDate = new Date(d.getTime() + 3 * 86400000);
      events.push({
        date: contractDate.toISOString().slice(0, 10),
        type: 'contract_signed',
        subject: `Contract executed — ${aw.request_id}`,
        detail: `Purchase order issued and contract signed with ${supplierName} for ${aw.category_l2}.`,
      });
    }
  });
  events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return events;
}

/* ═══════════════════════════════════════════════════════
   SUPPLIER CRM COMPONENT
   ═══════════════════════════════════════════════════════ */
export default function SupplierHub() {
  const [apiRows, setApiRows] = useState<Record<string, unknown>[]>([]);
  const [awardRows, setAwardRows] = useState<Record<string, unknown>[]>([]);
  const [apiLoading, setApiLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getSuppliers(), getHistoricalAwards()])
      .then(([{ suppliers }, { awards }]) => {
        if (cancelled) return;
        setApiRows(suppliers as Record<string, unknown>[]);
        setAwardRows(awards as Record<string, unknown>[]);
      })
      .catch((_err) => {
        // API unavailable — profiles remain empty, spinner clears
      })
      .finally(() => {
        if (!cancelled) setApiLoading(false);
      });

    return () => { cancelled = true; };
  }, []);

  const profiles = useMemo<SupplierProfile[]>(() => {
    const map = new Map<string, SupplierProfile>();

    apiRows.forEach((row) => {
      const id = row.supplier_id as string;
      if (!id) return;
      if (!map.has(id)) {
        const name = row.supplier_name as string ?? '';
        map.set(id, {
          supplier_id: id,
          supplier_name: name,
          country_hq: row.country_hq as string ?? '',
          categories: [],
          service_regions: ((row.service_regions as string) ?? '').split(';').map((s) => s.trim()).filter(Boolean),
          currency: row.currency as string ?? 'EUR',
          quality_score: row.quality_score as number ?? 0,
          risk_score: row.risk_score as number ?? 0,
          esg_score: row.esg_score as number ?? 0,
          preferred: row.preferred_supplier as boolean ?? false,
          restricted: row.is_restricted as boolean ?? false,
          restriction_reason: row.restriction_reason as string ?? '',
          contract_status: row.contract_status as string ?? 'active',
          data_residency: row.data_residency_supported as boolean ?? false,
          capacity: row.capacity_per_month as number ?? 0,
          contact: generateContact(name, id),
          awards: [],
        });
      }
      const profile = map.get(id)!;
      const cat = {
        l1: row.category_l1 as string ?? '',
        l2: row.category_l2 as string ?? '',
        pricing_model: row.pricing_model as string ?? '',
      };
      if (!profile.categories.some((c) => c.l1 === cat.l1 && c.l2 === cat.l2)) {
        profile.categories.push(cat);
      }
      if ((row.quality_score as number) > profile.quality_score) profile.quality_score = row.quality_score as number;
      if ((row.esg_score as number) > profile.esg_score) profile.esg_score = row.esg_score as number;
    });

    awardRows.forEach((row) => {
      const profile = map.get(row.supplier_id as string);
      if (!profile) return;
      profile.awards.push({
        award_id: row.award_id as string,
        request_id: row.request_id as string,
        award_date: row.award_date as string,
        category_l2: row.category_l2 as string,
        country: row.country as string,
        total_value: typeof row.total_value === 'number' ? row.total_value : toNum(String(row.total_value ?? 0)),
        currency: row.currency as string,
        awarded: typeof row.awarded === 'boolean' ? row.awarded : String(row.awarded).toLowerCase() === 'true',
        decision_rationale: row.decision_rationale as string ?? '',
        savings_pct: typeof row.savings_pct === 'number' ? row.savings_pct : toNum(String(row.savings_pct ?? 0)),
        lead_time_days: typeof row.lead_time_days === 'number' ? row.lead_time_days : toNum(String(row.lead_time_days ?? 0)),
      });
    });

    return Array.from(map.values()).sort((a, b) => a.supplier_name.localeCompare(b.supplier_name));
  }, [apiRows, awardRows]);

  /* State */
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(profiles[0]?.supplier_id ?? '');
  const [activeTab, setActiveTab] = useState<'overview' | 'products' | 'history' | 'comms'>('overview');
  const [catFilter, setCatFilter] = useState('all');
  const [messageText, setMessageText] = useState('');
  const [sentMessages, setSentMessages] = useState<{ date: string; text: string }[]>([]);

  const uniqueL1 = useMemo(() => {
    const set = new Set<string>();
    profiles.forEach((p) => p.categories.forEach((c) => set.add(c.l1)));
    return Array.from(set).sort();
  }, [profiles]);

  const filtered = useMemo(() => {
    let list = profiles;
    if (catFilter !== 'all') list = list.filter((p) => p.categories.some((c) => c.l1 === catFilter));
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((p) =>
      p.supplier_name.toLowerCase().includes(q) || p.supplier_id.toLowerCase().includes(q) || p.country_hq.toLowerCase().includes(q)
    );
    return list;
  }, [profiles, query, catFilter]);

  const selected = profiles.find((p) => p.supplier_id === selectedId) ?? profiles[0];
  const commHistory = useMemo(() => selected ? buildCommHistory(selected.awards, selected.supplier_name) : [], [selected]);
  const totalAwardValue = selected?.awards.filter((a) => a.awarded).reduce((s, a) => s + a.total_value, 0) ?? 0;
  const wonAwards = selected?.awards.filter((a) => a.awarded).length ?? 0;
  const totalBids = selected?.awards.length ?? 0;

  const commTypeIcon: Record<string, React.ReactNode> = {
    rfq_sent: <Send className="w-3.5 h-3.5 text-blue-500" />,
    quote_received: <FileText className="w-3.5 h-3.5 text-amber" />,
    award_notification: <Award className="w-3.5 h-3.5 text-jade" />,
    contract_signed: <BadgeCheck className="w-3.5 h-3.5 text-emerald-600" />,
    meeting: <Users className="w-3.5 h-3.5 text-indigo-500" />,
    email: <Mail className="w-3.5 h-3.5 text-slate-500" />,
  };

  // Sync selectedId when profiles first load from the API
  useEffect(() => {
    if (!selectedId && profiles.length > 0) {
      setSelectedId(profiles[0].supplier_id);
    }
  }, [profiles, selectedId]);

  const handleSendMessage = () => {
    if (!messageText.trim()) return;
    setSentMessages((prev) => [{ date: new Date().toISOString().slice(0, 10), text: messageText.trim() }, ...prev]);
    setMessageText('');
  };

  if (apiLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-chain-red border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Loading suppliers…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 animate-in fade-in duration-500 min-h-full">
      {/* Header */}
      <div className="bg-white rounded border border-slate-200 shadow-sm p-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded bg-gradient-to-br from-chain-black to-chain-red text-white">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-xl text-chain-black uppercase tracking-tight">Supplier CRM</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-0.5">
              {profiles.length} suppliers · {uniqueL1.length} categories · Full relationship management
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 rounded border border-slate-200 text-xs font-bold text-chain-black bg-white"
          >
            <option value="all">All Categories</option>
            {uniqueL1.map((l1) => <option key={l1} value={l1}>{l1}</option>)}
          </select>
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search supplier, ID, country..."
              className="w-full pl-9 pr-3 py-2 rounded bg-slate-50 border border-slate-200 text-xs font-bold text-chain-black focus:outline-none focus:ring-1 focus:ring-chain-red"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6" style={{ minHeight: 'calc(100vh - 220px)' }}>
        {/* ─── Supplier List (left) ─── */}
        <div className="col-span-4 xl:col-span-3 bg-white rounded border border-slate-200 shadow-sm flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            {filtered.length} supplier{filtered.length !== 1 ? 's' : ''}
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {filtered.map((p) => (
              <button
                key={p.supplier_id}
                onClick={() => { setSelectedId(p.supplier_id); setActiveTab('overview'); }}
                className={cn(
                  'w-full text-left px-4 py-3.5 border-b border-slate-50 transition-all hover:bg-slate-50/80 flex items-center gap-3',
                  selected?.supplier_id === p.supplier_id && 'bg-chain-red/[0.04] border-l-2 border-l-chain-red'
                )}
              >
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-500 shrink-0">
                  {p.supplier_name.slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-chain-black truncate">{p.supplier_name}</div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] font-mono text-slate-400">{p.supplier_id}</span>
                    {p.preferred && <Star className="w-3 h-3 text-amber fill-amber" />}
                    {p.restricted && <Ban className="w-3 h-3 text-chain-red" />}
                  </div>
                  <div className="text-[9px] text-slate-400 mt-0.5 truncate">
                    {p.categories.map((c) => c.l2).slice(0, 3).join(' · ')}{p.categories.length > 3 ? ` +${p.categories.length - 3}` : ''}
                  </div>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              </button>
            ))}
          </div>
        </div>

        {/* ─── Right: Supplier Profile ─── */}
        {selected && (
          <div className="col-span-8 xl:col-span-9 space-y-5">
            {/* Profile header */}
            <div className="bg-white rounded border border-slate-200 shadow-sm p-6">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-lg bg-gradient-to-br from-chain-black to-chain-red flex items-center justify-center text-white font-bold text-lg">
                    {selected.supplier_name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-bold text-xl text-chain-black">{selected.supplier_name}</h3>
                      {selected.preferred && (
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber/10 text-amber text-[9px] font-bold uppercase tracking-wider">
                          <Star className="w-3 h-3 fill-amber" /> Preferred
                        </span>
                      )}
                      {selected.restricted && (
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-chain-red/10 text-chain-red text-[9px] font-bold uppercase tracking-wider">
                          <Ban className="w-3 h-3" /> Restricted
                        </span>
                      )}
                      <span className={cn(
                        'px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider',
                        selected.contract_status === 'active' ? 'bg-jade/10 text-jade' : 'bg-slate-100 text-slate-500'
                      )}>
                        {selected.contract_status}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 mt-1.5 text-xs text-slate-500">
                      <span className="flex items-center gap-1"><Building2 className="w-3.5 h-3.5" /> HQ: {selected.country_hq}</span>
                      <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {selected.service_regions.join(', ')}</span>
                      <span className="flex items-center gap-1"><Package className="w-3.5 h-3.5" /> {selected.categories.length} product lines</span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-[10px] font-mono text-slate-400">{selected.supplier_id}</span>
                  <span className="text-[10px] text-slate-400">{selected.currency}</span>
                </div>
              </div>

              {/* Contact strip */}
              <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                <a href={`mailto:${selected.contact.email}`} className="flex items-center gap-2 p-2.5 rounded bg-slate-50 border border-slate-100 hover:border-chain-red/30 transition-colors group">
                  <Mail className="w-4 h-4 text-chain-red group-hover:scale-110 transition-transform" />
                  <div className="min-w-0">
                    <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Email</div>
                    <div className="text-[10px] font-bold text-chain-black truncate">{selected.contact.email}</div>
                  </div>
                </a>
                <a href={`mailto:${selected.contact.salesEmail}`} className="flex items-center gap-2 p-2.5 rounded bg-slate-50 border border-slate-100 hover:border-chain-red/30 transition-colors group">
                  <Send className="w-4 h-4 text-blue-500 group-hover:scale-110 transition-transform" />
                  <div className="min-w-0">
                    <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Sales</div>
                    <div className="text-[10px] font-bold text-chain-black truncate">{selected.contact.salesEmail}</div>
                  </div>
                </a>
                <div className="flex items-center gap-2 p-2.5 rounded bg-slate-50 border border-slate-100">
                  <Phone className="w-4 h-4 text-jade" />
                  <div>
                    <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Phone</div>
                    <div className="text-[10px] font-bold text-chain-black">{selected.contact.phone}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 p-2.5 rounded bg-slate-50 border border-slate-100">
                  <Globe className="w-4 h-4 text-indigo-500" />
                  <div>
                    <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Web</div>
                    <div className="text-[10px] font-bold text-chain-black truncate">{selected.contact.website}</div>
                  </div>
                </div>
              </div>

              {/* KPI strip */}
              <div className="mt-4 grid grid-cols-2 md:grid-cols-6 gap-3">
                {[
                  { label: 'Quality', value: String(selected.quality_score), color: 'text-amber' },
                  { label: 'Risk', value: String(selected.risk_score), color: selected.risk_score <= 20 ? 'text-jade' : 'text-chain-red' },
                  { label: 'ESG', value: String(selected.esg_score), color: 'text-emerald-500' },
                  { label: 'Capacity/mo', value: selected.capacity.toLocaleString(), color: 'text-chain-black' },
                  { label: 'Awards Won', value: `${wonAwards}/${totalBids}`, color: 'text-blue-600' },
                  { label: 'Total Value', value: `${selected.currency} ${(totalAwardValue / 1000).toFixed(0)}k`, color: 'text-chain-red' },
                ].map((kpi) => (
                  <div key={kpi.label} className="p-2.5 rounded bg-slate-50 border border-slate-100 text-center">
                    <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{kpi.label}</div>
                    <div className={cn('text-sm font-bold mt-0.5', kpi.color)}>{kpi.value}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Tab bar */}
            <div className="flex gap-1 bg-white rounded border border-slate-200 shadow-sm p-1">
              {([
                { id: 'overview' as const, label: 'Overview', icon: Building2 },
                { id: 'products' as const, label: 'Products & Services', icon: Package },
                { id: 'history' as const, label: 'Award History', icon: History },
                { id: 'comms' as const, label: 'Communications', icon: MessageCircle },
              ]).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex items-center gap-2 px-4 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all',
                    activeTab === tab.id ? 'bg-chain-black text-white' : 'text-slate-500 hover:bg-slate-50'
                  )}
                >
                  <tab.icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab content */}
            <div className="animate-in fade-in duration-300">
              {/* ── OVERVIEW ── */}
              {activeTab === 'overview' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="bg-white rounded border border-slate-200 shadow-sm p-5 space-y-4">
                    <h4 className="font-display font-bold text-sm text-chain-black uppercase tracking-tight flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-chain-red" /> Company Profile
                    </h4>
                    <div className="space-y-3">
                      {[
                        { label: 'Headquarters', value: selected.country_hq },
                        { label: 'Service Regions', value: selected.service_regions.join(', ') },
                        { label: 'Primary Currency', value: selected.currency },
                        { label: 'Contract Status', value: selected.contract_status },
                        { label: 'Data Residency', value: selected.data_residency ? 'Supported' : 'Not supported' },
                        { label: 'Monthly Capacity', value: selected.capacity.toLocaleString() + ' units' },
                        { label: 'Account Manager', value: selected.contact.accountManager },
                      ].map((item) => (
                        <div key={item.label} className="flex justify-between items-center text-xs border-b border-slate-50 pb-2">
                          <span className="text-slate-500 font-medium">{item.label}</span>
                          <span className="font-bold text-chain-black">{item.value}</span>
                        </div>
                      ))}
                    </div>
                    {selected.restricted && selected.restriction_reason && (
                      <div className="p-3 rounded bg-chain-red/[0.04] border border-chain-red/20">
                        <div className="flex items-center gap-2 mb-1">
                          <AlertTriangle className="w-3.5 h-3.5 text-chain-red" />
                          <span className="text-[10px] font-bold text-chain-red uppercase tracking-widest">Restriction Notice</span>
                        </div>
                        <p className="text-[10px] text-chain-red/80">{selected.restriction_reason}</p>
                      </div>
                    )}
                  </div>

                  <div className="bg-white rounded border border-slate-200 shadow-sm p-5 space-y-4">
                    <h4 className="font-display font-bold text-sm text-chain-black uppercase tracking-tight flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-chain-red" /> Performance Metrics
                    </h4>
                    {[
                      { label: 'Quality Score', value: selected.quality_score, color: 'bg-amber' },
                      { label: 'Risk Score', value: selected.risk_score, color: selected.risk_score > 25 ? 'bg-chain-red' : 'bg-jade' },
                      { label: 'ESG Score', value: selected.esg_score, color: 'bg-emerald-500' },
                    ].map((m) => (
                      <div key={m.label} className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-500 font-medium">{m.label}</span>
                          <span className="font-bold text-chain-black">{m.value}/100</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className={cn('h-full rounded-full transition-all', m.color)} style={{ width: `${m.value}%` }} />
                        </div>
                      </div>
                    ))}
                    <div className="pt-4 border-t border-slate-100">
                      <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Win Rate Analysis</h5>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="text-center p-2 rounded bg-slate-50 border border-slate-100">
                          <div className="text-lg font-bold text-chain-black">{totalBids}</div>
                          <div className="text-[9px] text-slate-400 font-bold uppercase">Total Bids</div>
                        </div>
                        <div className="text-center p-2 rounded bg-jade/[0.06] border border-jade/20">
                          <div className="text-lg font-bold text-jade">{wonAwards}</div>
                          <div className="text-[9px] text-jade font-bold uppercase">Won</div>
                        </div>
                        <div className="text-center p-2 rounded bg-amber/[0.06] border border-amber/20">
                          <div className="text-lg font-bold text-amber">{totalBids > 0 ? ((wonAwards / totalBids) * 100).toFixed(0) : 0}%</div>
                          <div className="text-[9px] text-amber font-bold uppercase">Win Rate</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ── PRODUCTS ── */}
              {activeTab === 'products' && (
                <div className="bg-white rounded border border-slate-200 shadow-sm">
                  <div className="p-5 border-b border-slate-100">
                    <h4 className="font-display font-bold text-sm text-chain-black uppercase tracking-tight flex items-center gap-2">
                      <Package className="w-4 h-4 text-chain-red" /> Product & Service Catalog — {selected.categories.length} lines
                    </h4>
                  </div>
                  <div className="divide-y divide-slate-50">
                    {Object.entries(
                      selected.categories.reduce<Record<string, typeof selected.categories>>((acc, c) => {
                        (acc[c.l1] ??= []).push(c);
                        return acc;
                      }, {})
                    ).map(([l1, cats]: [string, typeof selected.categories]) => (
                      <div key={l1} className="p-5">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-2 h-2 rounded-full bg-chain-red" />
                          <span className="text-xs font-bold text-chain-black uppercase tracking-tight">{l1}</span>
                          <span className="text-[9px] text-slate-400 font-bold">{cats.length} product{cats.length > 1 ? 's' : ''}</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                          {cats.map((c) => (
                            <div key={c.l2} className="flex items-center gap-3 p-3 rounded bg-slate-50 border border-slate-100">
                              <div className="w-8 h-8 rounded bg-white border border-slate-200 flex items-center justify-center">
                                <Package className="w-4 h-4 text-slate-400" />
                              </div>
                              <div>
                                <div className="text-xs font-bold text-chain-black">{c.l2}</div>
                                <div className="text-[9px] text-slate-400 font-bold uppercase">{c.pricing_model} pricing</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── HISTORY ── */}
              {activeTab === 'history' && (
                <div className="bg-white rounded border border-slate-200 shadow-sm">
                  <div className="p-5 border-b border-slate-100">
                    <h4 className="font-display font-bold text-sm text-chain-black uppercase tracking-tight flex items-center gap-2">
                      <History className="w-4 h-4 text-chain-red" /> Award History — {selected.awards.length} records
                    </h4>
                  </div>
                  {selected.awards.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 bg-slate-50/50">
                            <th className="px-5 py-3">Request</th>
                            <th className="px-5 py-3">Category</th>
                            <th className="px-5 py-3">Country</th>
                            <th className="px-5 py-3">Value</th>
                            <th className="px-5 py-3">Date</th>
                            <th className="px-5 py-3">Result</th>
                            <th className="px-5 py-3">Savings</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {selected.awards.map((aw) => (
                            <tr key={aw.award_id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-5 py-3 text-xs font-mono font-bold text-chain-black">{aw.request_id}</td>
                              <td className="px-5 py-3 text-xs text-slate-600">{aw.category_l2}</td>
                              <td className="px-5 py-3 text-xs text-slate-600">{aw.country}</td>
                              <td className="px-5 py-3 text-xs font-mono font-bold text-chain-black">
                                {aw.currency} {aw.total_value.toLocaleString()}
                              </td>
                              <td className="px-5 py-3 text-xs text-slate-500">{aw.award_date}</td>
                              <td className="px-5 py-3">
                                <span className={cn(
                                  'text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded',
                                  aw.awarded ? 'bg-jade/10 text-jade' : 'bg-slate-100 text-slate-500'
                                )}>
                                  {aw.awarded ? 'Won' : 'Not Selected'}
                                </span>
                              </td>
                              <td className="px-5 py-3 text-xs font-bold text-jade">{aw.savings_pct > 0 ? `${aw.savings_pct}%` : '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-8 text-center text-sm text-slate-400">No award history available for this supplier.</div>
                  )}
                </div>
              )}

              {/* ── COMMUNICATIONS ── */}
              {activeTab === 'comms' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  {/* Timeline */}
                  <div className="lg:col-span-2 bg-white rounded border border-slate-200 shadow-sm">
                    <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                      <h4 className="font-display font-bold text-sm text-chain-black uppercase tracking-tight flex items-center gap-2">
                        <MessageCircle className="w-4 h-4 text-chain-red" /> Communication Timeline
                      </h4>
                      <span className="text-[10px] font-bold text-slate-400">{commHistory.length + sentMessages.length} events</span>
                    </div>
                    <div className="max-h-[500px] overflow-y-auto custom-scrollbar p-5">
                      <div className="relative pl-6">
                        <div className="absolute left-[7px] top-2 bottom-0 w-px bg-slate-100" />

                        {sentMessages.map((msg, i) => (
                          <div key={`sent-${i}`} className="relative flex gap-4 mb-4">
                            <div className="absolute left-[-17px] w-4 h-4 rounded-full bg-chain-red flex items-center justify-center z-10">
                              <Send className="w-2 h-2 text-white" />
                            </div>
                            <div className="flex-1 p-3 rounded bg-chain-red/[0.04] border border-chain-red/20">
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-[10px] font-bold text-chain-red uppercase">Outbound Message</span>
                                <span className="text-[10px] text-slate-400">{msg.date}</span>
                              </div>
                              <p className="text-xs text-slate-600 whitespace-pre-line">{msg.text}</p>
                            </div>
                          </div>
                        ))}

                        {commHistory.map((ev, i) => (
                          <div key={i} className="relative flex gap-4 mb-4">
                            <div className="absolute left-[-17px] w-4 h-4 rounded-full bg-white border-2 border-slate-200 flex items-center justify-center z-10">
                              <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                            </div>
                            <div className="flex-1 p-3 rounded bg-slate-50/50 border border-slate-100 hover:border-slate-200 transition-colors">
                              <div className="flex items-center justify-between mb-1">
                                <div className="flex items-center gap-2">
                                  {commTypeIcon[ev.type] ?? <Clock className="w-3.5 h-3.5 text-slate-400" />}
                                  <span className="text-[10px] font-bold text-chain-black uppercase tracking-tight">{ev.subject}</span>
                                </div>
                                <span className="text-[10px] text-slate-400">{ev.date}</span>
                              </div>
                              <p className="text-[10px] text-slate-500 leading-relaxed">{ev.detail}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Quick message */}
                  <div className="bg-white rounded border border-slate-200 shadow-sm p-5 space-y-4">
                    <h4 className="font-display font-bold text-sm text-chain-black uppercase tracking-tight flex items-center gap-2">
                      <Send className="w-4 h-4 text-chain-red" /> Quick Message
                    </h4>
                    <div className="space-y-3">
                      <div className="p-3 rounded bg-slate-50 border border-slate-100">
                        <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">To</div>
                        <div className="text-xs font-bold text-chain-black mt-0.5">{selected.contact.email}</div>
                      </div>
                      <textarea
                        value={messageText}
                        onChange={(e) => setMessageText(e.target.value)}
                        placeholder="Type your message to the supplier..."
                        rows={5}
                        className="w-full px-3 py-2 rounded border border-slate-200 text-xs text-chain-black focus:outline-none focus:ring-1 focus:ring-chain-red resize-none"
                      />
                      <button
                        onClick={handleSendMessage}
                        disabled={!messageText.trim()}
                        className="w-full py-2.5 rounded bg-chain-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-chain-red transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        <Send className="w-3.5 h-3.5" /> Send Message
                      </button>
                    </div>

                    <div className="pt-4 border-t border-slate-100">
                      <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Quick Actions</h5>
                      <div className="space-y-2">
                        {[
                          { label: 'Request Updated Quote', action: `Dear ${selected.supplier_name},\n\nWe would like to request an updated quotation for our upcoming requirements. Please provide your latest pricing and availability.\n\nBest regards,\nProcurement Team` },
                          { label: 'Schedule Review Meeting', action: `Dear ${selected.supplier_name},\n\nWe would like to schedule a quarterly business review meeting to discuss our ongoing partnership and upcoming needs.\n\nBest regards,\nProcurement Team` },
                          { label: 'Request Compliance Docs', action: `Dear ${selected.supplier_name},\n\nAs part of our annual compliance review, we kindly request updated certifications and compliance documentation.\n\nBest regards,\nProcurement Team` },
                        ].map((qa) => (
                          <button
                            key={qa.label}
                            onClick={() => setMessageText(qa.action)}
                            className="w-full text-left px-3 py-2 rounded border border-slate-100 text-[10px] font-bold text-slate-600 uppercase tracking-wider hover:bg-slate-50 transition-colors"
                          >
                            {qa.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

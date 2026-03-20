import React, { useEffect, useMemo, useState } from 'react';
import { SupplierComparison } from '../types';
import { cn } from '../lib/utils';
import { 
  Trophy, 
  ShieldCheck, 
  AlertTriangle, 
  Info,
  Star,
  Zap,
  Leaf,
  ShieldAlert,
  MessageSquareQuote,
  Handshake,
  CheckCircle2,
  X,
  MapPin,
  Clock,
  TrendingDown,
  Package,
  FileText,
  History
} from 'lucide-react';

import suppliersCsvRaw from '../../data/suppliers.csv?raw';
import historicalCsvRaw from '../../data/historical_awards.csv?raw';

interface SupplierCsvRow {
  supplier_id: string;
  supplier_name: string;
  category_l1: string;
  category_l2: string;
  country_hq: string;
  service_regions: string;
  currency: string;
  pricing_model: string;
  quality_score: number;
  risk_score: number;
  esg_score: number;
  preferred_supplier: boolean;
  is_restricted: boolean;
  restriction_reason: string;
  contract_status: string;
  data_residency_supported: boolean;
  capacity_per_month: number;
  notes: string;
}

interface HistoricalAward {
  award_id: string;
  request_id: string;
  award_date: string;
  category_l1: string;
  category_l2: string;
  country: string;
  supplier_id: string;
  supplier_name: string;
  total_value: number;
  currency: string;
  quantity: number;
  awarded: boolean;
  decision_rationale: string;
  savings_pct: number;
  lead_time_days: number;
}

function parseCsv<T>(raw: string, transform: (row: Record<string, string>) => T): T[] {
  const lines = raw.trim().split('\n');
  if (lines.length < 2) return [];
  const headers = lines[0].split(',');
  return lines.slice(1).map((line) => {
    const values = line.split(',');
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h.trim()] = (values[i] ?? '').trim(); });
    return transform(obj);
  });
}

const allSupplierRows: SupplierCsvRow[] = parseCsv(suppliersCsvRaw, (r) => ({
  supplier_id: r.supplier_id ?? '',
  supplier_name: r.supplier_name ?? '',
  category_l1: r.category_l1 ?? '',
  category_l2: r.category_l2 ?? '',
  country_hq: r.country_hq ?? '',
  service_regions: r.service_regions ?? '',
  currency: r.currency ?? '',
  pricing_model: r.pricing_model ?? '',
  quality_score: Number(r.quality_score) || 0,
  risk_score: Number(r.risk_score) || 0,
  esg_score: Number(r.esg_score) || 0,
  preferred_supplier: r.preferred_supplier === 'True',
  is_restricted: r.is_restricted === 'True',
  restriction_reason: r.restriction_reason ?? '',
  contract_status: r.contract_status ?? '',
  data_residency_supported: r.data_residency_supported === 'True',
  capacity_per_month: Number(r.capacity_per_month) || 0,
  notes: r.notes ?? '',
}));

const allHistoricalAwards: HistoricalAward[] = parseCsv(historicalCsvRaw, (r) => ({
  award_id: r.award_id ?? '',
  request_id: r.request_id ?? '',
  award_date: r.award_date ?? '',
  category_l1: r.category_l1 ?? '',
  category_l2: r.category_l2 ?? '',
  country: r.country ?? '',
  supplier_id: r.supplier_id ?? '',
  supplier_name: r.supplier_name ?? '',
  total_value: Number(r.total_value) || 0,
  currency: r.currency ?? '',
  quantity: Number(r.quantity) || 0,
  awarded: r.awarded === 'True',
  decision_rationale: r.decision_rationale ?? '',
  savings_pct: Number(r.savings_pct) || 0,
  lead_time_days: Number(r.lead_time_days) || 0,
}));

const CLASSIFICATION_DESCRIPTIONS: Record<string, string> = {
  'eligibility': 'Suppliers are ranked by their policy compliance status, restriction flags, and contract eligibility for the requested category and delivery region.',
  'pricing': 'Suppliers are compared based on tiered pricing, expedited lead times, estimated negotiation gap, and total cost of ownership for the requested quantity.',
  'ranking': 'Final ranking combines weighted price competitiveness, quality scores, ESG alignment, risk profile, and delivery feasibility into a single composite score.',
};

interface SupplierArenaProps {
  data: SupplierComparison;
  mode?: 'eligibility' | 'pricing' | 'ranking';
}

export default function SupplierArena({ data, mode = 'ranking' }: SupplierArenaProps) {
  const [scoringWeight, setScoringWeight] = useState(50);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>(data.supplier_shortlist[0]?.supplier_id ?? '');
  const [businessAction, setBusinessAction] = useState('No action executed yet.');
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileSupplierId, setProfileSupplierId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedSupplierId(data.supplier_shortlist[0]?.supplier_id ?? '');
  }, [data.request_id]);

  const rankedSuppliers = useMemo(() => {
    if (!data.supplier_shortlist.length) {
      return [];
    }

    const priceWeight = scoringWeight / 100;
    const qualityWeight = 1 - priceWeight;
    const prices = data.supplier_shortlist.map((s) => s.total_price_eur);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const priceRange = Math.max(maxPrice - minPrice, 1);

    return data.supplier_shortlist
      .map((supplier) => {
        const priceScore = ((maxPrice - supplier.total_price_eur) / priceRange) * 100;
        const weightedScore = (priceScore * priceWeight) + (supplier.quality_score * qualityWeight);
        return {
          ...supplier,
          mock_score: Number(weightedScore.toFixed(1)),
        };
      })
      .sort((a, b) => b.mock_score - a.mock_score)
      .map((supplier, index) => ({ ...supplier, mock_rank: index + 1 }));
  }, [data.supplier_shortlist, scoringWeight]);

  const selectedSupplier = rankedSuppliers.find((s) => s.supplier_id === selectedSupplierId) ?? rankedSuppliers[0];
  const modeTitle = mode === 'eligibility' ? 'Eligibility Board' : mode === 'pricing' ? 'Pricing Board' : 'Ranking Board';
  const modeHint = mode === 'eligibility'
    ? 'Focus on policy eligibility and delivery feasibility by supplier.'
    : mode === 'pricing'
      ? 'Compare tier pricing, lead time and expected negotiation window.'
      : 'Prioritize top recommendation using weighted business criteria.';

  const profileSupplierData = useMemo(() => {
    if (!profileSupplierId) return null;
    const shortlisted = rankedSuppliers.find((s) => s.supplier_id === profileSupplierId);
    const csvRows = allSupplierRows.filter((r) => r.supplier_id === profileSupplierId);
    const mainRow = csvRows[0];
    const history = allHistoricalAwards.filter((a) => a.supplier_id === profileSupplierId);
    const categoryHistory = allHistoricalAwards.filter(
      (a) => a.supplier_id === profileSupplierId && shortlisted && csvRows.some((r) => r.category_l2 === a.category_l2)
    );
    return { shortlisted, csvRows, mainRow, history, categoryHistory };
  }, [profileSupplierId, rankedSuppliers]);

  const getClassificationLabel = (supplier: typeof rankedSuppliers[0]) => {
    const csvRow = allSupplierRows.find(
      (r) => r.supplier_id === supplier.supplier_id && r.category_l2 === data.supplier_shortlist.find(s => s.supplier_id === supplier.supplier_id)?.supplier_name ? true : true
    );
    if (!csvRow) return { label: 'Unclassified', color: 'text-slate-400 bg-slate-50 border-slate-200' };
    if (csvRow.is_restricted) return { label: 'Restricted', color: 'text-chain-red bg-chain-red/10 border-chain-red/20' };
    if (csvRow.preferred_supplier) return { label: 'Preferred', color: 'text-jade bg-jade/10 border-jade/20' };
    return { label: 'Eligible', color: 'text-amber bg-amber/10 border-amber/20' };
  };

  return (
    <div className="p-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="bg-white border border-slate-200 rounded p-5 shadow-sm">
        <h2 className="font-display font-bold text-lg text-chain-black uppercase tracking-tight">{modeTitle}</h2>
        <p className="text-xs text-slate-500 font-medium mt-1">{modeHint}</p>
        <div className="mt-3 p-3 rounded border border-dashed border-slate-200 bg-slate-50/50">
          <div className="flex items-center gap-2 mb-1">
            <Info className="w-3.5 h-3.5 text-chain-red" />
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">How This Classification Works</span>
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">{CLASSIFICATION_DESCRIPTIONS[mode]}</p>
        </div>
      </div>

      {/* Simulation Header */}
      <div className="bg-white p-6 rounded border border-slate-200 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded bg-chain-red/10 text-chain-red">
            <Zap className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-display font-bold text-xl text-chain-black">Scoring Simulation</h2>
            <p className="text-xs text-slate-400 font-medium">Adjust weights to see impact on supplier ranking</p>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="flex flex-col items-end gap-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Price vs Quality Weight</span>
            <input 
              type="range" 
              min="0" 
              max="100" 
              value={scoringWeight}
              onChange={(e) => setScoringWeight(parseInt(e.target.value))}
              className="w-48 h-1.5 bg-slate-100 rounded-full appearance-none cursor-pointer accent-chain-red"
            />
              <div className="flex items-center justify-between w-48 text-[8px] font-bold text-slate-400 uppercase tracking-wider">
                <span>Quality {100 - scoringWeight}%</span>
                <span>Price {scoringWeight}%</span>
              </div>
            </div>
            <div className="h-10 w-px bg-slate-200" />
            <div className="text-right">
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Active Strategy</div>
              <div className="text-sm text-chain-red font-bold uppercase tracking-wider">
                {scoringWeight > 65 ? 'Cost Optimization' : scoringWeight < 35 ? 'Quality Focus' : 'Balanced Optimization'}
              </div>
            </div>
          </div>
        </div>

        {/* Scoring Formula Transparency */}
        <div className="bg-white p-5 rounded border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded bg-chain-red/10 text-chain-red">
              <Info className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-chain-black uppercase tracking-tight">Scoring Methodology — How Composite Score Is Calculated</h3>
              <p className="text-[10px] text-slate-400 mt-0.5">The simulation slider adjusts Price vs Quality weight. Risk &amp; ESG are included in the original composite score from the system.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded border border-dashed border-slate-200 bg-slate-50/50">
              <div className="text-[10px] font-bold text-chain-red uppercase tracking-widest mb-2">Simulation Score (slider-driven)</div>
              <code className="text-[11px] font-mono text-chain-black leading-loose block">
                Score = (PriceNorm × <span className="text-chain-red font-bold">{scoringWeight}%</span>) + (Quality × <span className="text-chain-red font-bold">{100 - scoringWeight}%</span>)
              </code>
              <p className="text-[10px] text-slate-500 mt-2 leading-relaxed">
                PriceNorm = ((MaxPrice - SupplierPrice) / PriceRange) × 100<br/>
                Higher price score = more competitively priced vs. peers.
              </p>
            </div>
            <div className="p-4 rounded border border-dashed border-slate-200 bg-slate-50/50">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Original Composite (system default)</div>
              <code className="text-[11px] font-mono text-chain-black leading-loose block">
                Composite = (PriceComp × 0.40)<br/>
                &nbsp;&nbsp;+ (Quality × 0.30)<br/>
                &nbsp;&nbsp;+ (ESG × 0.20)<br/>
                &nbsp;&nbsp;+ ((100 - Risk) × 0.10)
              </code>
              <p className="text-[10px] text-slate-500 mt-2 leading-relaxed">
                Default weights: Price 40% · Quality 30% · ESG 20% · Risk Safety 10%
              </p>
            </div>
          </div>
          {rankedSuppliers[0] && (
            <div className="mt-4 p-4 rounded border border-jade/20 bg-jade/[0.04]">
              <div className="text-[10px] font-bold text-jade uppercase tracking-widest mb-2">Top Supplier Score Breakdown ({rankedSuppliers[0].supplier_name})</div>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <div className="text-center p-2 rounded bg-white border border-slate-100">
                  <div className="text-[9px] text-slate-400 font-bold uppercase">Quality</div>
                  <div className="text-sm font-bold text-chain-black">{rankedSuppliers[0].quality_score}</div>
                  <div className="text-[8px] text-slate-400">× 30%</div>
                </div>
                <div className="text-center p-2 rounded bg-white border border-slate-100">
                  <div className="text-[9px] text-slate-400 font-bold uppercase">ESG</div>
                  <div className="text-sm font-bold text-chain-black">{rankedSuppliers[0].esg_score}</div>
                  <div className="text-[8px] text-slate-400">× 20%</div>
                </div>
                <div className="text-center p-2 rounded bg-white border border-slate-100">
                  <div className="text-[9px] text-slate-400 font-bold uppercase">Risk Safety</div>
                  <div className="text-sm font-bold text-chain-black">{100 - rankedSuppliers[0].risk_score}</div>
                  <div className="text-[8px] text-slate-400">× 10%</div>
                </div>
                <div className="text-center p-2 rounded bg-white border border-slate-100">
                  <div className="text-[9px] text-slate-400 font-bold uppercase">Orig. Composite</div>
                  <div className="text-sm font-bold text-slate-600">{rankedSuppliers[0].composite_score}</div>
                  <div className="text-[8px] text-slate-400">system</div>
                </div>
                <div className="text-center p-2 rounded bg-chain-red/5 border border-chain-red/20">
                  <div className="text-[9px] text-chain-red font-bold uppercase">Sim. Score</div>
                  <div className="text-sm font-bold text-chain-red">{rankedSuppliers[0].mock_score}</div>
                  <div className="text-[8px] text-chain-red">slider</div>
                </div>
              </div>
            </div>
          )}
        </div>

      {/* Top 3 Ranking Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {rankedSuppliers.map((supplier) => {
          const classif = getClassificationLabel(supplier);
          return (
          <div 
            key={supplier.supplier_id} 
            className={cn(
              "bg-white p-6 rounded border transition-all duration-300 hover:-translate-y-1 flex flex-col relative cursor-pointer",
              selectedSupplier?.supplier_id === supplier.supplier_id ? 'ring-1 ring-jade/40' : '',
              supplier.mock_rank === 1 ? "border-chain-red shadow-md ring-1 ring-chain-red/20" : "border-slate-200 shadow-sm hover:border-slate-300"
            )}
            onClick={() => setSelectedSupplierId(supplier.supplier_id)}
          >
            {supplier.mock_rank === 1 && (
              <div className="absolute -top-3 left-6 px-3 py-1 bg-chain-red rounded flex items-center gap-1.5 shadow-lg">
                <Trophy className="w-3 h-3 text-white" />
                <span className="text-[10px] font-bold text-white uppercase tracking-wider">Top Recommendation</span>
              </div>
            )}
            
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className="text-[10px] font-mono font-bold text-slate-400">{supplier.supplier_id}</span>
                <h3 className="text-lg font-display font-bold text-chain-black mt-1 leading-tight">
                  {supplier.supplier_name}
                </h3>
                <div className={cn('mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[9px] font-bold uppercase tracking-widest', classif.color)}>
                  {classif.label === 'Preferred' && <Star className="w-3 h-3" />}
                  {classif.label === 'Restricted' && <ShieldAlert className="w-3 h-3" />}
                  {classif.label === 'Eligible' && <CheckCircle2 className="w-3 h-3" />}
                  {classif.label}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Score</div>
                <div className="text-2xl font-display font-bold text-chain-red">{supplier.mock_score}</div>
              </div>
            </div>

            <p className="text-[10px] text-slate-500 leading-relaxed mb-4">
              {supplier.policy_compliant
                ? `Policy-compliant supplier with composite score of ${supplier.composite_score}. Quality ${supplier.quality_score}/100, Risk ${supplier.risk_score}/100, ESG ${supplier.esg_score}/100.`
                : `Fails one or more compliance checks. Risk score ${supplier.risk_score}/100. Requires override for consideration.`}
            </p>

            <div className="space-y-4 flex-1">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 rounded bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Price</span>
                  <span className="text-sm font-mono font-bold text-chain-black">
                    {new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(supplier.total_price_eur)}
                  </span>
                </div>
                <div className="p-3 rounded bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">Lead Time</span>
                  <span className="text-sm font-bold text-chain-black">{supplier.expedited_lead_time_days} Days</span>
                </div>
              </div>

              <div className="space-y-2">
                {[
                  { label: 'Quality', value: supplier.quality_score, icon: Star, color: 'text-amber' },
                  { label: 'Risk', value: 100 - supplier.risk_score, icon: ShieldCheck, color: 'text-jade' },
                  { label: 'ESG', value: supplier.esg_score, icon: Leaf, color: 'text-emerald-500' },
                ].map((metric, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <metric.icon className={cn("w-3.5 h-3.5", metric.color)} />
                    <div className="flex-1 h-1 bg-slate-100 rounded-full overflow-hidden">
                      <div className={cn("h-full", metric.color.replace('text-', 'bg-'))} style={{ width: `${metric.value}%` }} />
                    </div>
                    <span className="text-[10px] font-bold text-slate-500 w-6 text-right">{metric.value}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                setProfileSupplierId(supplier.supplier_id);
                setProfileOpen(true);
              }}
              className="mt-6 w-full py-2.5 rounded bg-chain-black text-white text-[10px] font-bold hover:bg-chain-red transition-all uppercase tracking-widest"
            >
              View Full Profile
            </button>
          </div>
          );
        })}
      </div>

      {/* Comparison Table & Exclusions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white rounded border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h2 className="font-display font-bold text-lg text-chain-black">Detailed Comparison</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50 bg-slate-50/50">
                  <th className="px-6 py-4">Supplier</th>
                  <th className="px-6 py-4">Compliance</th>
                  <th className="px-6 py-4">Price (EUR)</th>
                  <th className="px-6 py-4">Lead Time</th>
                  <th className="px-6 py-4">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {rankedSuppliers.map((s) => (
                  <tr
                    key={s.supplier_id}
                    className={cn('hover:bg-slate-50/50 transition-colors cursor-pointer', selectedSupplier?.supplier_id === s.supplier_id ? 'bg-jade/[0.06]' : '')}
                    onClick={() => setSelectedSupplierId(s.supplier_id)}
                  >
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-chain-black">{s.supplier_name}</span>
                        <span className="text-[10px] font-mono text-slate-400">{s.supplier_id}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className={cn(
                        'flex items-center gap-1.5 px-2 py-0.5 rounded border w-fit',
                        s.policy_compliant ? 'bg-jade/10 border-jade/20' : 'bg-chain-red/10 border-chain-red/20'
                      )}>
                        <ShieldCheck className={cn('w-3 h-3', s.policy_compliant ? 'text-jade' : 'text-chain-red')} />
                        <span className={cn('text-[9px] font-bold uppercase', s.policy_compliant ? 'text-jade' : 'text-chain-red')}>
                          {s.policy_compliant ? 'Compliant' : 'Not Compliant'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs font-mono font-bold text-slate-600">
                      {new Intl.NumberFormat('de-DE').format(s.total_price_eur)}
                    </td>
                    <td className="px-6 py-4 text-xs font-bold text-slate-500">{s.expedited_lead_time_days}d</td>
                    <td className="px-6 py-4">
                      <span className="text-sm font-display font-bold text-chain-red">{s.mock_score}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded border border-slate-200 shadow-sm flex flex-col">
          <div className="p-6 border-b border-slate-100 flex items-center gap-3">
            <div className="p-2 rounded bg-chain-red/10 text-chain-red">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <h2 className="font-display font-bold text-lg text-chain-black">Exclusion Logic</h2>
          </div>
          <div className="p-6 space-y-4">
            {data.excluded.map((item) => (
              <div key={item.supplier_id} className="p-4 rounded border border-chain-red/10 bg-chain-red/[0.02]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-chain-black">{item.supplier_name}</span>
                  <span className="text-[10px] font-mono text-slate-400">{item.supplier_id}</span>
                </div>
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-chain-red shrink-0 mt-0.5" />
                  <p className="text-[10px] font-bold text-chain-red uppercase tracking-tight">
                    Reason: {item.reason.replace(/_/g, ' ')}
                  </p>
                </div>
                <p className="text-[10px] text-slate-500 mt-2 leading-relaxed">
                  Supplier failed risk assessment threshold for the specified delivery region.
                </p>
              </div>
            ))}
            <div className="mt-4 p-4 rounded border border-dashed border-slate-200 bg-slate-50/50">
              <div className="flex items-center gap-2 text-slate-400">
                <Info className="w-4 h-4" />
                <span className="text-[10px] font-bold uppercase tracking-widest">Audit Note</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-2 italic font-medium">
                Exclusions are based on real-time policy engine checks against the latest supplier risk database.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white rounded border border-slate-200 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-lg text-chain-black uppercase tracking-tight">Supplier Intelligence</h2>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Business ready view</span>
          </div>
          {selectedSupplier ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded border border-slate-100 bg-slate-50/50">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Selected Supplier</div>
                  <div className="text-sm font-bold text-chain-black mt-1">{selectedSupplier.supplier_name}</div>
                  <div className="text-[10px] font-mono text-slate-500 mt-1">{selectedSupplier.supplier_id}</div>
                </div>
                <div className="p-4 rounded border border-slate-100 bg-slate-50/50">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Negotiation Gap</div>
                  <div className="text-sm font-bold text-chain-black mt-1">{Math.max(0, Math.round((selectedSupplier.total_price_eur * 0.07)))} EUR</div>
                  <div className="text-[10px] text-slate-500 mt-1">Estimated room for discount</div>
                </div>
                <div className="p-4 rounded border border-slate-100 bg-slate-50/50">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Delivery Feasibility</div>
                  <div className={cn('text-sm font-bold mt-1', selectedSupplier.expedited_lead_time_days <= 14 ? 'text-jade' : 'text-chain-red')}>
                    {selectedSupplier.expedited_lead_time_days <= 14 ? 'Feasible' : 'Risky'}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">Expedited lead time: {selectedSupplier.expedited_lead_time_days} days</div>
                </div>
              </div>

              <div className="p-4 rounded border border-slate-100 bg-slate-50/50">
                <div className="flex items-center gap-2 mb-3">
                  <MessageSquareQuote className="w-4 h-4 text-chain-red" />
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Business Rationale</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {selectedSupplier.policy_compliant
                    ? `${selectedSupplier.supplier_name} meets current policy checks and is a valid candidate for negotiation. The recommendation can move forward if commercial terms are optimized.`
                    : `${selectedSupplier.supplier_name} fails one or more policy checks. Keep as reference but do not proceed without override and escalation.`}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No supplier selected.</p>
          )}
        </div>

        <div className="bg-white rounded border border-slate-200 shadow-sm p-6">
          <h3 className="font-display font-bold text-base text-chain-black uppercase tracking-tight mb-4">Business Actions</h3>
          <div className="space-y-3">
            <button
              onClick={() => setBusinessAction(`RFQ sent to ${selectedSupplier?.supplier_name ?? 'selected supplier'}.`)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded border border-slate-200 text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:bg-slate-50 transition-colors"
            >
              <MessageSquareQuote className="w-3.5 h-3.5" />
              <span>Request Updated Quote</span>
            </button>
            <button
              onClick={() => setBusinessAction(`Negotiation workflow opened with ${selectedSupplier?.supplier_name ?? 'selected supplier'}.`)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded bg-chain-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-chain-red transition-colors"
            >
              <Handshake className="w-3.5 h-3.5" />
              <span>Start Negotiation</span>
            </button>
            <button
              onClick={() => setBusinessAction(`Feasibility marked for ${selectedSupplier?.supplier_name ?? 'selected supplier'} and sent to approval queue.`)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded border border-jade/30 text-[10px] font-bold uppercase tracking-widest text-jade hover:bg-jade/[0.06] transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark As Feasible</span>
            </button>
          </div>
          <div className="mt-4 p-3 rounded border border-slate-100 bg-slate-50/40">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Last Action</div>
            <p className="text-xs text-slate-600">{businessAction}</p>
          </div>
        </div>
      </div>

      {/* Floating Supplier Profile Panel */}
      {profileOpen && profileSupplierData?.mainRow && (
        <div className="fixed inset-0 z-50 flex justify-end" onClick={() => setProfileOpen(false)}>
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" />
          <div
            className="relative w-full max-w-2xl bg-white shadow-2xl border-l border-slate-200 overflow-y-auto animate-in slide-in-from-right-8 duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Panel Header */}
            <div className="sticky top-0 z-10 bg-white border-b border-slate-200 p-6 flex items-start justify-between">
              <div>
                <span className="text-[10px] font-mono font-bold text-slate-400">{profileSupplierData.mainRow.supplier_id}</span>
                <h2 className="font-display font-bold text-xl text-chain-black mt-1">{profileSupplierData.mainRow.supplier_name}</h2>
                <div className="flex items-center gap-3 mt-2">
                  <div className="flex items-center gap-1 text-[10px] text-slate-500">
                    <MapPin className="w-3 h-3" />
                    HQ: {profileSupplierData.mainRow.country_hq}
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-slate-500">
                    <Package className="w-3 h-3" />
                    {profileSupplierData.mainRow.pricing_model}
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-slate-500">
                    <Clock className="w-3 h-3" />
                    {profileSupplierData.mainRow.contract_status}
                  </div>
                </div>
              </div>
              <button onClick={() => setProfileOpen(false)} className="p-2 rounded hover:bg-slate-100 transition-colors">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Classification & Status */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded border border-slate-100 bg-slate-50/50">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</div>
                  <div className="flex items-center gap-2 mt-2">
                    {profileSupplierData.mainRow.preferred_supplier ? (
                      <span className="flex items-center gap-1 px-2 py-1 rounded bg-jade/10 border border-jade/20 text-[10px] font-bold text-jade uppercase">
                        <Star className="w-3 h-3" /> Preferred
                      </span>
                    ) : profileSupplierData.mainRow.is_restricted ? (
                      <span className="flex items-center gap-1 px-2 py-1 rounded bg-chain-red/10 border border-chain-red/20 text-[10px] font-bold text-chain-red uppercase">
                        <ShieldAlert className="w-3 h-3" /> Restricted
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 px-2 py-1 rounded bg-amber/10 border border-amber/20 text-[10px] font-bold text-amber uppercase">
                        <CheckCircle2 className="w-3 h-3" /> Eligible
                      </span>
                    )}
                  </div>
                  {profileSupplierData.mainRow.restriction_reason && (
                    <p className="text-[10px] text-chain-red mt-2">{profileSupplierData.mainRow.restriction_reason}</p>
                  )}
                </div>
                <div className="p-4 rounded border border-slate-100 bg-slate-50/50">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Capacity</div>
                  <div className="text-lg font-display font-bold text-chain-black mt-1">
                    {profileSupplierData.mainRow.capacity_per_month >= 999999 ? '∞' : new Intl.NumberFormat('de-DE').format(profileSupplierData.mainRow.capacity_per_month)}
                  </div>
                  <div className="text-[10px] text-slate-500">units/month</div>
                </div>
              </div>

              {/* Scores */}
              <div className="p-4 rounded border border-slate-100 bg-white">
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-4">Performance Scores</h3>
                <div className="space-y-3">
                  {[
                    { label: 'Quality', value: profileSupplierData.mainRow.quality_score, color: 'bg-amber' },
                    { label: 'Risk (inverted)', value: 100 - profileSupplierData.mainRow.risk_score, color: 'bg-jade' },
                    { label: 'ESG', value: profileSupplierData.mainRow.esg_score, color: 'bg-emerald-500' },
                  ].map((m) => (
                    <div key={m.label} className="flex items-center gap-3">
                      <span className="text-[10px] font-bold text-slate-500 w-24">{m.label}</span>
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className={cn("h-full rounded-full", m.color)} style={{ width: `${m.value}%` }} />
                      </div>
                      <span className="text-xs font-bold text-chain-black w-8 text-right">{m.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Categories Covered */}
              <div className="p-4 rounded border border-slate-100 bg-white">
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-3">Categories Covered</h3>
                <div className="flex flex-wrap gap-2">
                  {profileSupplierData.csvRows.map((r, i) => (
                    <span key={i} className="px-2 py-1 rounded bg-slate-100 text-[10px] font-medium text-slate-600">
                      {r.category_l1} › {r.category_l2}
                    </span>
                  ))}
                </div>
              </div>

              {/* Service Regions */}
              <div className="p-4 rounded border border-slate-100 bg-white">
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-3">Service Regions</h3>
                <div className="flex flex-wrap gap-1.5">
                  {profileSupplierData.mainRow.service_regions.split(';').map((r) => (
                    <span key={r} className="px-2 py-0.5 rounded bg-chain-red/5 border border-chain-red/10 text-[10px] font-bold text-chain-red uppercase">
                      {r}
                    </span>
                  ))}
                </div>
              </div>

              {/* Data Residency */}
              <div className="p-4 rounded border border-slate-100 bg-white flex items-center justify-between">
                <div>
                  <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Data Residency Support</h3>
                  <p className="text-[10px] text-slate-500 mt-1">Whether supplier infrastructure supports in-country data residency requirements</p>
                </div>
                <span className={cn(
                  'px-3 py-1 rounded text-[10px] font-bold uppercase',
                  profileSupplierData.mainRow.data_residency_supported ? 'bg-jade/10 text-jade' : 'bg-slate-100 text-slate-400'
                )}>
                  {profileSupplierData.mainRow.data_residency_supported ? 'Supported' : 'Not Supported'}
                </span>
              </div>

              {/* Purchase History */}
              <div className="p-4 rounded border border-slate-100 bg-white">
                <div className="flex items-center gap-2 mb-4">
                  <History className="w-4 h-4 text-chain-red" />
                  <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Purchase History — Similar Awards</h3>
                </div>
                {profileSupplierData.history.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No historical awards found for this supplier.</p>
                ) : (
                  <div className="space-y-3 max-h-80 overflow-y-auto custom-scrollbar">
                    {profileSupplierData.history.slice(0, 15).map((award) => (
                      <div key={award.award_id} className={cn(
                        "p-3 rounded border",
                        award.awarded ? "border-jade/20 bg-jade/[0.03]" : "border-slate-100 bg-slate-50/30"
                      )}>
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono font-bold text-slate-500">{award.award_id}</span>
                            <span className={cn(
                              'px-1.5 py-0.5 rounded text-[8px] font-bold uppercase',
                              award.awarded ? 'bg-jade/10 text-jade' : 'bg-slate-100 text-slate-400'
                            )}>
                              {award.awarded ? 'Awarded' : 'Not Awarded'}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400">{award.award_date}</span>
                        </div>
                        <div className="text-xs font-bold text-chain-black">{award.category_l1} › {award.category_l2}</div>
                        <div className="flex items-center gap-4 mt-1.5">
                          <span className="text-[10px] text-slate-500">
                            {new Intl.NumberFormat('de-DE', { style: 'currency', currency: award.currency }).format(award.total_value)}
                          </span>
                          <span className="text-[10px] text-slate-500">Qty: {award.quantity}</span>
                          <span className="text-[10px] text-slate-500">{award.country}</span>
                          {award.savings_pct > 0 && (
                            <span className="flex items-center gap-0.5 text-[10px] text-jade font-bold">
                              <TrendingDown className="w-3 h-3" />-{award.savings_pct}%
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500 mt-1 italic">{award.decision_rationale}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Shortlisted Performance (if in current comparison) */}
              {profileSupplierData.shortlisted && (
                <div className="p-4 rounded border border-chain-red/20 bg-chain-red/[0.02]">
                  <div className="flex items-center gap-2 mb-3">
                    <FileText className="w-4 h-4 text-chain-red" />
                    <h3 className="text-[10px] font-bold text-chain-red uppercase tracking-[0.2em]">Current Request Performance</h3>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Total Price</div>
                      <div className="text-sm font-bold text-chain-black mt-0.5">
                        {new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(profileSupplierData.shortlisted.total_price_eur)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Composite Score</div>
                      <div className="text-sm font-bold text-chain-red mt-0.5">{profileSupplierData.shortlisted.composite_score}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase">Lead Time</div>
                      <div className="text-sm font-bold text-chain-black mt-0.5">{profileSupplierData.shortlisted.expedited_lead_time_days}d</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

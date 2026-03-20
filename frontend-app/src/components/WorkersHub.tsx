import React, { useEffect, useState } from 'react';
import {
  Users,
  Mail,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  RefreshCw,
  UserCheck,
  Inbox,
  X,
  Search,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { getStaff, getStaffRequests, assignRequest } from '../lib/api';
import type { StaffMember, StaffRequest } from '../lib/api';

// ── Helpers ───────────────────────────────────────────────────────────────────

function roleLabel(role: string) {
  const map: Record<string, string> = {
    admin: 'Admin',
    analyst: 'Sourcing Analyst',
    manager: 'Procurement Manager',
    approver: 'Approver',
    viewer: 'Viewer',
  };
  return map[role] ?? role;
}

function roleBadgeClass(role: string) {
  if (role === 'admin') return 'bg-chain-red/10 text-chain-red border-chain-red/20';
  if (role === 'manager') return 'bg-amber/10 text-amber-700 border-amber-200';
  if (role === 'approver') return 'bg-jade/10 text-jade border-jade/20';
  return 'bg-slate-100 text-slate-600 border-slate-200';
}

function statusBadge(status: string) {
  if (status === 'completed') return 'bg-jade/10 text-jade';
  if (status === 'escalated') return 'bg-chain-red/10 text-chain-red';
  if (status === 'pending') return 'bg-amber/10 text-amber-700';
  if (status === 'pending_approval') return 'bg-blue-50 text-blue-700';
  return 'bg-slate-100 text-slate-600';
}

function avatarInitials(name: string) {
  return name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

// ── Sub-components ────────────────────────────────────────────────────────────

interface WorkerCardProps {
  key?: React.Key;
  member: StaffMember;
  selected: boolean;
  onSelect: () => void;
}

function WorkerCard({ member, selected, onSelect }: WorkerCardProps) {
  return (
    <button
      onClick={onSelect}
      className={cn(
        'w-full text-left p-4 rounded-lg border transition-all duration-150',
        selected
          ? 'border-chain-red bg-chain-red/5 shadow-sm'
          : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm',
      )}
    >
      <div className="flex items-start gap-3">
        {/* Avatar */}
        <div className={cn(
          'w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0',
          selected ? 'bg-chain-red text-white' : 'bg-slate-100 text-slate-600',
        )}>
          {member.avatar_url
            ? <img src={member.avatar_url} alt={member.full_name} className="w-10 h-10 rounded-full object-cover" />
            : avatarInitials(member.full_name)
          }
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-sm text-chain-black truncate">{member.full_name}</p>
            <span className={cn('text-[10px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-wide', roleBadgeClass(member.role))}>
              {roleLabel(member.role)}
            </span>
          </div>
          <p className="text-xs text-slate-400 truncate mt-0.5">{member.email}</p>

          {/* Stats row */}
          <div className="flex items-center gap-3 mt-2 text-xs">
            <span className="flex items-center gap-1 text-slate-500">
              <Inbox className="w-3 h-3" />
              {member.assigned_requests} assigned
            </span>
            {member.pending_count > 0 && (
              <span className="flex items-center gap-1 text-amber-600">
                <Clock className="w-3 h-3" />
                {member.pending_count} pending
              </span>
            )}
            {member.escalated_count > 0 && (
              <span className="flex items-center gap-1 text-chain-red">
                <AlertTriangle className="w-3 h-3" />
                {member.escalated_count} escalated
              </span>
            )}
            {member.completed_count > 0 && (
              <span className="flex items-center gap-1 text-jade">
                <CheckCircle2 className="w-3 h-3" />
                {member.completed_count} done
              </span>
            )}
          </div>
        </div>

        <ChevronRight className={cn('w-4 h-4 flex-shrink-0 mt-1 transition-colors', selected ? 'text-chain-red' : 'text-slate-300')} />
      </div>
    </button>
  );
}

// ── Assign modal ──────────────────────────────────────────────────────────────

interface AssignModalProps {
  requestId: string;
  requestTitle: string;
  staff: StaffMember[];
  currentAssignee: number | null;
  onClose: () => void;
  onAssigned: (userId: number | null) => void;
}

function AssignModal({ requestId, requestTitle, staff, currentAssignee, onClose, onAssigned }: AssignModalProps) {
  const [selectedUser, setSelectedUser] = useState<number | null>(currentAssignee);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await assignRequest(requestId, selectedUser);
      onAssigned(selectedUser);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-chain-black">Assign Request</h3>
            <p className="text-xs text-slate-400 mt-0.5 truncate max-w-xs">{requestTitle}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-chain-black transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-2 max-h-72 overflow-y-auto">
          {/* Unassign option */}
          <button
            onClick={() => setSelectedUser(null)}
            className={cn(
              'w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-all',
              selectedUser === null
                ? 'border-chain-red bg-chain-red/5 text-chain-red font-semibold'
                : 'border-slate-200 text-slate-500 hover:border-slate-300',
            )}
          >
            Unassigned
          </button>
          {staff.map((m) => (
            <button
              key={m.user_id}
              onClick={() => setSelectedUser(m.user_id)}
              className={cn(
                'w-full text-left px-4 py-2.5 rounded-lg border transition-all flex items-center gap-3',
                selectedUser === m.user_id
                  ? 'border-chain-red bg-chain-red/5'
                  : 'border-slate-200 hover:border-slate-300',
              )}
            >
              <div className={cn(
                'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0',
                selectedUser === m.user_id ? 'bg-chain-red text-white' : 'bg-slate-100 text-slate-600',
              )}>
                {avatarInitials(m.full_name)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-chain-black truncate">{m.full_name}</p>
                <p className="text-xs text-slate-400 truncate">{roleLabel(m.role)} · {m.assigned_requests} assigned</p>
              </div>
              {selectedUser === m.user_id && <CheckCircle2 className="w-4 h-4 text-chain-red flex-shrink-0" />}
            </button>
          ))}
        </div>

        <div className="flex gap-2 p-4 border-t border-slate-100">
          <button onClick={onClose} className="flex-1 px-4 py-2 text-sm text-slate-500 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 px-4 py-2 text-sm font-semibold bg-chain-red text-white rounded-lg hover:bg-chain-red/90 disabled:opacity-50 transition-colors"
          >
            {saving ? 'Saving…' : 'Assign'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function WorkersHub() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMember, setSelectedMember] = useState<StaffMember | null>(null);
  const [memberRequests, setMemberRequests] = useState<StaffRequest[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Assign modal state
  const [assignModal, setAssignModal] = useState<{
    requestId: string;
    requestTitle: string;
    currentAssignee: number | null;
  } | null>(null);

  // Load staff list
  async function loadStaff() {
    setLoading(true);
    setError(null);
    try {
      const res = await getStaff();
      setStaff(res.staff);
      if (res.staff.length > 0 && !selectedMember) {
        setSelectedMember(res.staff[0]);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  // Load requests for selected member
  async function loadMemberRequests(userId: number) {
    setDetailLoading(true);
    try {
      const res = await getStaffRequests(userId);
      setMemberRequests(res.requests);
    } catch {
      setMemberRequests([]);
    } finally {
      setDetailLoading(false);
    }
  }

  useEffect(() => { loadStaff(); }, []);

  useEffect(() => {
    if (selectedMember) loadMemberRequests(selectedMember.user_id);
  }, [selectedMember]);

  const filteredStaff = staff.filter((m) => {
    const q = search.toLowerCase();
    return (
      m.full_name.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.role.toLowerCase().includes(q)
    );
  });

  const filteredRequests = memberRequests.filter((r) => {
    if (statusFilter === 'all') return true;
    return r.status === statusFilter;
  });

  const STATUS_FILTERS = [
    { id: 'all', label: 'All' },
    { id: 'pending', label: 'Pending' },
    { id: 'completed', label: 'Completed' },
    { id: 'escalated', label: 'Escalated' },
    { id: 'pending_approval', label: 'Pending Approval' },
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-8 py-5 flex items-center gap-4">
        <div className="w-9 h-9 rounded-lg bg-chain-red/10 flex items-center justify-center">
          <Users className="w-5 h-5 text-chain-red" />
        </div>
        <div>
          <h2 className="font-display font-bold text-lg text-chain-black">Internal Workers</h2>
          <p className="text-xs text-slate-400 mt-0.5">View team members and manage request assignments by status</p>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span className="text-sm text-slate-400">{staff.length} workers</span>
          <button
            onClick={loadStaff}
            className="p-2 rounded-lg text-slate-400 hover:text-chain-black hover:bg-slate-100 transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="mx-8 mt-4 px-4 py-3 rounded-lg bg-chain-red/10 border border-chain-red/20 text-sm text-chain-red">
          {error}
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        {/* Left panel — worker list */}
        <div className="w-80 flex-shrink-0 border-r border-slate-200 bg-white flex flex-col">
          {/* Search */}
          <div className="p-4 border-b border-slate-100">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search workers…"
                className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-chain-red transition-colors"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <RefreshCw className="w-5 h-5 text-slate-300 animate-spin" />
              </div>
            ) : filteredStaff.length === 0 ? (
              <p className="text-center text-sm text-slate-400 py-12">No workers found</p>
            ) : (
              filteredStaff.map((m) => (
                <WorkerCard
                  key={m.user_id}
                  member={m}
                  selected={selectedMember?.user_id === m.user_id}
                  onSelect={() => setSelectedMember(m)}
                />
              ))
            )}
          </div>
        </div>

        {/* Right panel — selected worker's requests */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {selectedMember ? (
            <>
              {/* Worker header */}
              <div className="bg-white border-b border-slate-200 px-8 py-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-chain-red text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
                  {avatarInitials(selectedMember.full_name)}
                </div>
                <div>
                  <h3 className="font-bold text-chain-black">{selectedMember.full_name}</h3>
                  <div className="flex items-center gap-3 mt-0.5 text-xs text-slate-400">
                    <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{selectedMember.email}</span>
                    <span className={cn('px-2 py-0.5 rounded border font-bold uppercase tracking-wide', roleBadgeClass(selectedMember.role))}>
                      {roleLabel(selectedMember.role)}
                    </span>
                  </div>
                </div>
                {/* KPI pills */}
                <div className="ml-auto flex items-center gap-2">
                  {[
                    { count: selectedMember.assigned_requests, label: 'Total', className: 'bg-slate-100 text-slate-600' },
                    { count: selectedMember.pending_count, label: 'Pending', className: 'bg-amber/10 text-amber-700' },
                    { count: selectedMember.escalated_count, label: 'Escalated', className: 'bg-chain-red/10 text-chain-red' },
                    { count: selectedMember.completed_count, label: 'Done', className: 'bg-jade/10 text-jade' },
                  ].map((pill) => (
                    <div key={pill.label} className={cn('px-3 py-1.5 rounded-lg text-center', pill.className)}>
                      <p className="text-base font-bold leading-none">{pill.count}</p>
                      <p className="text-[10px] font-medium mt-0.5">{pill.label}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Status filter bar */}
              <div className="bg-white border-b border-slate-200 px-8 py-3 flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-400 mr-1">Filter:</span>
                {STATUS_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setStatusFilter(f.id)}
                    className={cn(
                      'px-3 py-1 text-xs font-semibold rounded-full border transition-all',
                      statusFilter === f.id
                        ? 'bg-chain-red text-white border-chain-red'
                        : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300',
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Requests table */}
              <div className="flex-1 overflow-y-auto p-6">
                {detailLoading ? (
                  <div className="flex items-center justify-center py-16">
                    <RefreshCw className="w-5 h-5 text-slate-300 animate-spin" />
                  </div>
                ) : filteredRequests.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <UserCheck className="w-10 h-10 text-slate-200 mb-3" />
                    <p className="text-sm font-semibold text-slate-400">No requests</p>
                    <p className="text-xs text-slate-300 mt-1">
                      {statusFilter !== 'all' ? `No ${statusFilter} requests assigned to this worker` : 'No requests assigned yet'}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-sm">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50">
                          <th className="text-left px-5 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Request ID</th>
                          <th className="text-left px-5 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Title</th>
                          <th className="text-left px-5 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Category</th>
                          <th className="text-left px-5 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                          <th className="text-left px-5 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Budget</th>
                          <th className="text-left px-5 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Required By</th>
                          <th className="text-left px-5 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredRequests.map((r) => (
                          <tr key={r.request_id} className="hover:bg-slate-50 transition-colors">
                            <td className="px-5 py-3">
                              <span className="font-mono text-xs font-semibold text-slate-500">{r.request_id}</span>
                            </td>
                            <td className="px-5 py-3 max-w-xs">
                              <p className="font-medium text-chain-black truncate">{r.title || '—'}</p>
                            </td>
                            <td className="px-5 py-3">
                              <p className="text-xs text-slate-500 truncate max-w-[140px]">{r.category_l2 || '—'}</p>
                            </td>
                            <td className="px-5 py-3">
                              <span className={cn('px-2 py-0.5 rounded text-xs font-semibold capitalize', statusBadge(r.status))}>
                                {r.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="px-5 py-3">
                              <p className="text-xs text-slate-600">
                                {r.budget_amount ? `${r.currency} ${r.budget_amount.toLocaleString()}` : '—'}
                              </p>
                            </td>
                            <td className="px-5 py-3">
                              <p className="text-xs text-slate-500">
                                {r.required_by_date ? new Date(r.required_by_date).toLocaleDateString() : '—'}
                              </p>
                            </td>
                            <td className="px-5 py-3">
                              <button
                                onClick={() => setAssignModal({
                                  requestId: r.request_id,
                                  requestTitle: r.title || r.request_id,
                                  currentAssignee: selectedMember.user_id,
                                })}
                                className="text-xs font-semibold text-chain-red hover:underline"
                              >
                                Re-assign
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <Users className="w-12 h-12 text-slate-200 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-400">Select a worker to view their assignments</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Assign modal */}
      {assignModal && (
        <AssignModal
          requestId={assignModal.requestId}
          requestTitle={assignModal.requestTitle}
          staff={staff}
          currentAssignee={assignModal.currentAssignee}
          onClose={() => setAssignModal(null)}
          onAssigned={() => {
            setAssignModal(null);
            if (selectedMember) loadMemberRequests(selectedMember.user_id);
            loadStaff();
          }}
        />
      )}
    </div>
  );
}

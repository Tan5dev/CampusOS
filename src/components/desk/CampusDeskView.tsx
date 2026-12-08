import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Cpu,
  Filter,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  CampusDatabase,
  CampusRequest,
  OperationalDisruptionLevel,
  PriorityLevel,
  RequestCategory,
  RequestStatus,
  SafetyImpactLevel,
  User,
} from '../../types/campus';
import {
  detectPossibleDuplicates,
  evaluateRequestIntelligence,
} from '../../services/intelligenceEngine';
import {
  canAccessRequest,
  canManageRequestStatus,
  hasPermission,
} from '../../services/permissions';
import { CreateRequestPayload } from '../../services/dataService';
import { PriorityBadge, StatusBadge } from '../ui/StatusIndicators';

const CATEGORIES: RequestCategory[] = [
  'Infrastructure',
  'Internet and IT',
  'Laboratory Equipment',
  'Academic Assistance',
  'Administrative Support',
  'Sanitation',
  'Electrical',
  'Student Services',
  'Other',
];

const SAFETY_LEVELS: SafetyImpactLevel[] = ['None', 'Low', 'Moderate', 'High', 'Critical'];
const DISRUPTION_LEVELS: OperationalDisruptionLevel[] = ['Minimal', 'Moderate', 'Significant', 'Severe'];
const STATUS_OPTIONS: RequestStatus[] = ['Reported', 'Assigned', 'In Progress', 'Resolved'];

interface CampusDeskViewProps {
  db: CampusDatabase;
  user: User;
  initialSelectedRequestId?: string;
  openCreateModalSignal?: number;
  onCreateRequest: (payload: CreateRequestPayload) => void;
  onUpdateRequest: (
    requestId: string,
    updates: {
      status?: RequestStatus;
      assignedDepartmentId?: string;
      assignedToName?: string;
      resolutionNotes?: string;
    }
  ) => void;
}

export function CampusDeskView({
  db,
  user,
  initialSelectedRequestId,
  openCreateModalSignal,
  onCreateRequest,
  onUpdateRequest,
}: CampusDeskViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | RequestStatus>('All');
  const [categoryFilter, setCategoryFilter] = useState<'All' | RequestCategory>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');
  const [sortBy, setSortBy] = useState<'priority-desc' | 'priority-asc' | 'newest' | 'oldest'>('priority-desc');

  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(
    initialSelectedRequestId ?? null
  );
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<RequestCategory>('Internet and IT');
  const [location, setLocation] = useState('');
  const [peopleAffected, setPeopleAffected] = useState<string>('25');
  const [safetyImpact, setSafetyImpact] = useState<SafetyImpactLevel>('None');
  const [operationalDisruption, setOperationalDisruption] =
    useState<OperationalDisruptionLevel>('Moderate');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [editStatus, setEditStatus] = useState<RequestStatus>('Reported');
  const [editDeptId, setEditDeptId] = useState<string>('');
  const [editAssignee, setEditAssignee] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');

  useEffect(() => {
    if (initialSelectedRequestId) {
      setSelectedRequestId(initialSelectedRequestId);
    }
  }, [initialSelectedRequestId]);

  useEffect(() => {
    if (openCreateModalSignal && openCreateModalSignal > 0) {
      setCreateOpen(true);
    }
  }, [openCreateModalSignal]);

  const accessibleRequests = useMemo(() => {
    return db.requests.filter((req) => canAccessRequest(user, req));
  }, [db.requests, user]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accessibleRequests
      .filter((r) => (statusFilter === 'All' ? true : r.status === statusFilter))
      .filter((r) => (categoryFilter === 'All' ? true : r.category === categoryFilter))
      .filter((r) => (priorityFilter === 'All' ? true : r.priorityLevel === priorityFilter))
      .filter((r) => {
        if (!q) return true;
        return (
          r.id.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.location.toLowerCase().includes(q) ||
          r.requesterName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'priority-desc') return b.priorityScore - a.priorityScore;
        if (sortBy === 'priority-asc') return a.priorityScore - b.priorityScore;
        if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
  }, [accessibleRequests, search, statusFilter, categoryFilter, priorityFilter, sortBy]);

  const selectedRequest: CampusRequest | undefined = useMemo(
    () => accessibleRequests.find((r) => r.id === selectedRequestId),
    [accessibleRequests, selectedRequestId]
  );

  useEffect(() => {
    if (selectedRequest) {
      setEditStatus(selectedRequest.status);
      setEditDeptId(selectedRequest.assignedDepartmentId);
      setEditAssignee(selectedRequest.assignedToName);
      setEditNotes(selectedRequest.resolutionNotes ?? '');
    }
  }, [selectedRequest]);

  const liveIntel = useMemo(() => {
    const count = Math.max(1, parseInt(peopleAffected, 10) || 1);
    return evaluateRequestIntelligence(
      {
        title: title || 'New campus request',
        description: description || '',
        category,
        peopleAffected: count,
        safetyImpact,
        operationalDisruption,
        createdAt: new Date().toISOString(),
        status: 'Reported',
      },
      db.config.departmentRules
    );
  }, [title, description, category, peopleAffected, safetyImpact, operationalDisruption, db.config.departmentRules]);

  const liveDuplicates = useMemo(() => {
    if (title.trim().length < 4 && description.trim().length < 6) return [];
    return detectPossibleDuplicates(
      { title, description, category, location },
      db.requests
    );
  }, [title, description, category, location, db.requests]);

  const selectedBreakdown = useMemo(() => {
    if (!selectedRequest) return null;
    return evaluateRequestIntelligence(
      {
        title: selectedRequest.title,
        description: selectedRequest.description,
        category: selectedRequest.category,
        peopleAffected: selectedRequest.peopleAffected,
        safetyImpact: selectedRequest.safetyImpact,
        operationalDisruption: selectedRequest.operationalDisruption,
        createdAt: selectedRequest.createdAt,
        status: selectedRequest.status,
        resolvedAt: selectedRequest.resolvedAt,
      },
      db.config.departmentRules
    );
  }, [selectedRequest, db.config.departmentRules]);

  const selectedDuplicates = useMemo(() => {
    if (!selectedRequest) return [];
    return detectPossibleDuplicates(
      {
        title: selectedRequest.title,
        description: selectedRequest.description,
        category: selectedRequest.category,
        location: selectedRequest.location,
        excludeId: selectedRequest.id,
      },
      db.requests
    );
  }, [selectedRequest, db.requests]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (title.trim().length < 6) errors.title = 'Enter a descriptive title (at least 6 characters).';
    if (description.trim().length < 15) errors.description = 'Provide issue details (at least 15 characters).';
    if (location.trim().length < 3) errors.location = 'Specify the campus building, room, or hostel location.';
    const countNum = parseInt(peopleAffected, 10);
    if (isNaN(countNum) || countNum < 1 || countNum > 5000) {
      errors.peopleAffected = 'Enter estimated people affected between 1 and 5000.';
    }
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    onCreateRequest({
      title: title.trim(),
      description: description.trim(),
      category,
      location: location.trim(),
      peopleAffected: countNum,
      safetyImpact,
      operationalDisruption,
    });

    setTitle('');
    setDescription('');
    setLocation('');
    setPeopleAffected('25');
    setSafetyImpact('None');
    setOperationalDisruption('Moderate');
    setFormErrors({});
    setCreateOpen(false);
  };

  const handleSaveWorkflowUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;
    onUpdateRequest(selectedRequest.id, {
      status: editStatus,
      assignedDepartmentId: editDeptId,
      assignedToName: editAssignee.trim() || selectedRequest.assignedToName,
      resolutionNotes: editNotes,
    });
  };

  const canAssignDept = hasPermission(user, 'request:assign_department');
  const canUpdateSelected = selectedRequest ? canManageRequestStatus(user, selectedRequest) : false;

  const scopeLabel =
    user.role === 'student'
      ? `Showing your submitted requests (${accessibleRequests.length})`
      : user.role === 'faculty'
      ? `Showing faculty & department-authorized requests (${accessibleRequests.length})`
      : `Showing all campus requests (${accessibleRequests.length})`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#A6A1B5]">
            Campus Desk · {scopeLabel}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F5F3FF]">
            Issue &amp; Request Management
          </h1>
        </div>
        {hasPermission(user, 'request:create') && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-sm font-semibold text-[#12121A] hover:brightness-110 transition-all whitespace-nowrap shrink-0 shadow-md shadow-[#8B5CF6]/20"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Submit Campus Request</span>
          </button>
        )}
      </div>

      {/* Signal -> Understand -> Act -> Learn Engine Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 rounded-2xl border border-white/[0.08] bg-[#201E2C]/90 p-4">
        <div>
          <p className="text-xs font-semibold text-[#67E8F9]">01. SIGNAL</p>
          <p className="text-xs text-[#A6A1B5] mt-1">
            Structured intake with location, affected count, safety &amp; disruption capture.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold text-[#A78BFA]">02. UNDERSTAND</p>
          <p className="text-xs text-[#A6A1B5] mt-1">
            Deterministic weighted scoring (0–100) + duplicate similarity checks.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold text-[#C4B5FD]">03. ACT</p>
          <p className="text-xs text-[#A6A1B5] mt-1">
            Keyword-driven department recommendation &amp; SLA workflow tracking.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold text-emerald-300">04. LEARN</p>
          <p className="text-xs text-[#A6A1B5] mt-1">
            Live waiting-time escalation, recurring cluster detection &amp; resolution metrics.
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C]/90 p-4 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A6A1B5]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by ID (REQ-2026-...), title, location, or requester..."
              className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] py-2 pl-9 pr-3 text-sm text-[#F5F3FF] placeholder:text-[#A6A1B5]/60 focus:border-[#A78BFA]/60 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#17161F] px-2.5 py-1.5">
              <Filter className="h-3.5 w-3.5 text-[#A6A1B5]" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'All' | RequestCategory)}
                aria-label="Filter by category"
                className="bg-transparent text-xs text-[#F5F3FF] focus:outline-none"
              >
                <option value="All" className="bg-[#201E2C]">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c} className="bg-[#201E2C]">{c}</option>
                ))}
              </select>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#17161F] px-2.5 py-1.5">
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as 'All' | PriorityLevel)}
                aria-label="Filter by priority"
                className="bg-transparent text-xs text-[#F5F3FF] focus:outline-none"
              >
                <option value="All" className="bg-[#201E2C]">All Priorities</option>
                {(['Critical', 'High', 'Medium', 'Low'] as PriorityLevel[]).map((p) => (
                  <option key={p} value={p} className="bg-[#201E2C]">{p}</option>
                ))}
              </select>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#17161F] px-2.5 py-1.5">
              <ArrowUpDown className="h-3.5 w-3.5 text-[#A6A1B5]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label="Sort requests"
                className="bg-transparent text-xs text-[#F5F3FF] focus:outline-none"
              >
                <option value="priority-desc" className="bg-[#201E2C]">Priority (High to Low)</option>
                <option value="priority-asc" className="bg-[#201E2C]">Priority (Low to High)</option>
                <option value="newest" className="bg-[#201E2C]">Newest First</option>
                <option value="oldest" className="bg-[#201E2C]">Oldest First</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', ...STATUS_OPTIONS] as const).map((st) => {
            const count =
              st === 'All'
                ? accessibleRequests.length
                : accessibleRequests.filter((r) => r.status === st).length;
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#8B5CF6]/20 text-[#F5F3FF] border border-[#A78BFA]/35'
                    : 'text-[#A6A1B5] hover:text-[#F5F3FF] hover:bg-[#292638] border border-transparent'
                }`}
              >
                {st} <span className="font-mono tabular-nums ml-1 opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main List + Detail Split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className={selectedRequest ? 'xl:col-span-7' : 'xl:col-span-12'}>
          <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C]/90 overflow-hidden">
            {filteredRequests.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-[#F5F3FF]">No matching campus requests found</p>
                <p className="text-xs text-[#A6A1B5] mt-1">
                  Try clearing active filters or submit a new request signal.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[11px] font-semibold text-[#A6A1B5] bg-[#12121A]/70">
                      <th className="py-3 px-4">Request</th>
                      <th className="py-3 px-3 hidden sm:table-cell">Department</th>
                      <th className="py-3 px-3 text-right hidden md:table-cell">Affected</th>
                      <th className="py-3 px-3">Priority</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredRequests.map((req) => {
                      const dept = db.departments.find((d) => d.id === req.assignedDepartmentId);
                      const isSelected = req.id === selectedRequestId;
                      const ageHours = Math.round((Date.now() - new Date(req.createdAt).getTime()) / 3600000);
                      const isOverdue = req.status !== 'Resolved' && ageHours >= db.config.overdueHoursThreshold;

                      return (
                        <tr
                          key={req.id}
                          onClick={() => setSelectedRequestId(req.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-[#8B5CF6]/15' : 'hover:bg-[#292638]/60'
                          }`}
                        >
                          <td className="py-3.5 px-4 max-w-[340px]">
                            <div className="flex items-center gap-2 text-xs text-[#A6A1B5]">
                              <span className="font-mono text-[#C4B5FD]">{req.id}</span>
                              <span aria-hidden="true">·</span>
                              <span>{req.category}</span>
                              {isOverdue && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-rose-300 font-medium">Overdue {ageHours}h</span>
                                </>
                              )}
                            </div>
                            <p className="text-sm font-medium text-[#F5F3FF] mt-1 truncate">{req.title}</p>
                            <p className="text-xs text-[#A6A1B5] mt-0.5 truncate">
                              {req.location} · by {req.requesterName}
                            </p>
                          </td>
                          <td className="py-3.5 px-3 hidden sm:table-cell text-xs text-[#F5F3FF]">
                            <p className="font-medium">{dept?.name ?? 'Unassigned'}</p>
                            <p className="text-[#A6A1B5] truncate max-w-[140px]">{req.assignedToName}</p>
                          </td>
                          <td className="py-3.5 px-3 text-right hidden md:table-cell font-mono tabular-nums text-xs text-[#F5F3FF]">
                            {req.peopleAffected}
                          </td>
                          <td className="py-3.5 px-3">
                            <PriorityBadge level={req.priorityLevel} score={req.priorityScore} />
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge status={req.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Request Detail & Intelligence Inspector */}
        {selectedRequest && selectedBreakdown && (
          <aside className="xl:col-span-5 rounded-2xl border border-white/[0.08] bg-[#201E2C]/95 p-5 space-y-5 self-start">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#A6A1B5]">
                  <span className="font-mono text-[#C4B5FD]">{selectedRequest.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedRequest.category}</span>
                </div>
                <h2 className="mt-1 text-lg font-semibold text-[#F5F3FF]">{selectedRequest.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRequestId(null)}
                className="rounded-lg p-1.5 text-[#A6A1B5] hover:bg-[#292638] hover:text-[#F5F3FF]"
                aria-label="Close request details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <PriorityBadge level={selectedRequest.priorityLevel} score={selectedRequest.priorityScore} />
              <StatusBadge status={selectedRequest.status} />
              <span className="text-xs text-[#A6A1B5] ml-auto font-mono">
                {new Date(selectedRequest.createdAt).toLocaleString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[#F5F3FF]/90">{selectedRequest.description}</p>

            <div className="grid grid-cols-2 gap-3 text-xs border-y border-white/[0.08] py-3">
              <div className="flex items-center gap-2 text-[#F5F3FF]">
                <MapPin className="h-3.5 w-3.5 text-[#A78BFA] shrink-0" />
                <span className="truncate">{selectedRequest.location}</span>
              </div>
              <div className="flex items-center gap-2 text-[#F5F3FF]">
                <Users className="h-3.5 w-3.5 text-[#A78BFA] shrink-0" />
                <span className="font-mono tabular-nums">{selectedRequest.peopleAffected} people affected</span>
              </div>
              <div className="text-[#A6A1B5]">
                Requester: <span className="text-[#F5F3FF]">{selectedRequest.requesterName} ({selectedRequest.requesterRole})</span>
              </div>
              <div className="text-[#A6A1B5]">
                Elapsed wait: <span className="font-mono tabular-nums text-[#F5F3FF]">{selectedBreakdown.waitingHours}h</span>
              </div>
            </div>

            {/* Intelligence Engine Priority Formula Breakdown */}
            <div className="rounded-xl border border-white/[0.08] bg-[#17161F] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#C4B5FD] flex items-center gap-1.5">
                  <Cpu className="h-3.5 w-3.5 text-[#67E8F9]" aria-hidden="true" />
                  <span>Intelligence Score Breakdown</span>
                </span>
                <span className="font-mono tabular-nums text-sm font-bold text-[#F5F3FF]">
                  {selectedBreakdown.priorityScore}/100
                </span>
              </div>
              <p className="text-xs text-[#A6A1B5]">{selectedBreakdown.explanation}</p>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-[#A6A1B5] font-mono tabular-nums">
                <div>Safety (40%): {selectedBreakdown.safetyNormalized} → +{selectedBreakdown.safetyContribution}</div>
                <div>Affected (25%): {selectedBreakdown.peopleNormalized} → +{selectedBreakdown.peopleContribution}</div>
                <div>Disruption (20%): {selectedBreakdown.disruptionNormalized} → +{selectedBreakdown.disruptionContribution}</div>
                <div>Wait Time (15%): {selectedBreakdown.waitingNormalized} → +{selectedBreakdown.waitingContribution}</div>
              </div>
              <div className="pt-2 border-t border-white/[0.08] text-xs text-[#A6A1B5]">
                <span>Recommended Dept:</span>{' '}
                <span className="font-medium text-[#67E8F9]">{selectedBreakdown.recommendedDepartmentName}</span>
                <p className="text-[11px] text-[#A6A1B5] mt-0.5">{selectedBreakdown.recommendationReason}</p>
              </div>
            </div>

            {selectedDuplicates.length > 0 && (
              <div className="rounded-xl border border-amber-400/25 bg-amber-500/5 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Possible Similar Requests ({selectedDuplicates.length})</span>
                </p>
                {selectedDuplicates.map((dup) => (
                  <button
                    key={dup.request.id}
                    type="button"
                    onClick={() => setSelectedRequestId(dup.request.id)}
                    className="w-full text-left rounded-lg bg-[#17161F] p-2 hover:bg-[#292638] transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[#C4B5FD]">{dup.request.id}</span>
                      <span className="font-mono tabular-nums text-amber-300">{dup.similarityScore}% match</span>
                    </div>
                    <p className="text-xs text-[#F5F3FF] mt-0.5 truncate">{dup.request.title}</p>
                    <p className="text-[11px] text-[#A6A1B5] mt-0.5">{dup.matchReasons.join(' · ')}</p>
                  </button>
                ))}
              </div>
            )}

            {canUpdateSelected ? (
              <form onSubmit={handleSaveWorkflowUpdate} className="space-y-3 border-t border-white/[0.08] pt-4">
                <h3 className="text-xs font-semibold text-[#F5F3FF]">Workflow &amp; Resolution Controls</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#A6A1B5] mb-1">Status</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as RequestStatus)}
                      className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#A6A1B5] mb-1">
                      Assigned Department {!canAssignDept && '(Admin only)'}
                    </label>
                    <select
                      value={editDeptId}
                      disabled={!canAssignDept}
                      onChange={(e) => {
                        const newDept = e.target.value;
                        setEditDeptId(newDept);
                        const d = db.departments.find((x) => x.id === newDept);
                        if (d) setEditAssignee(d.headName);
                      }}
                      className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none disabled:opacity-60"
                    >
                      {db.departments.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-[#A6A1B5] mb-1">Assigned Owner</label>
                  <input
                    type="text"
                    value={editAssignee}
                    disabled={!canAssignDept}
                    onChange={(e) => setEditAssignee(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-[#A6A1B5] mb-1">Resolution / Field Notes</label>
                  <textarea
                    rows={2}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Add inspection findings or resolution summary..."
                    className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] placeholder:text-[#A6A1B5]/60 focus:border-[#A78BFA] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-xs font-semibold text-[#12121A] hover:brightness-110 transition-all"
                >
                  Save Request Update
                </button>
              </form>
            ) : (
              selectedRequest.resolutionNotes && (
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/5 p-3">
                  <p className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Resolution Notes</span>
                  </p>
                  <p className="text-xs text-[#F5F3FF] mt-1">{selectedRequest.resolutionNotes}</p>
                </div>
              )
            )}

            <div className="border-t border-white/[0.08] pt-4">
              <h3 className="text-xs font-semibold text-[#F5F3FF] mb-3 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#A78BFA]" />
                <span>Activity History</span>
              </h3>
              <div className="space-y-3">
                {selectedRequest.activityHistory.map((entry) => (
                  <div key={entry.id} className="text-xs border-b border-white/[0.06] pb-2.5 last:border-none last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#F5F3FF]">{entry.action}</span>
                      <span className="font-mono text-[11px] text-[#A6A1B5]">
                        {new Date(entry.timestamp).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-[#A6A1B5] mt-0.5">
                      by {entry.actorName} ({entry.actorRole})
                    </p>
                    {entry.note && <p className="text-[#C4B5FD] mt-1">{entry.note}</p>}
                  </div>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* New Campus Request Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-request-title"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-white/[0.08] bg-[#201E2C] p-6 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <div>
                <h2 id="new-request-title" className="text-lg font-semibold text-[#F5F3FF]">
                  Submit New Campus Request
                </h2>
                <p className="text-xs text-[#A6A1B5] mt-0.5">
                  Campus Intelligence Engine scores priority &amp; checks duplicates in real time.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1.5 text-[#A6A1B5] hover:bg-[#292638] hover:text-[#F5F3FF]"
                aria-label="Close new request form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#F5F3FF] mb-1">Issue Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Wi-Fi router failure in Hostel Block C Floor 2"
                  className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF] placeholder:text-[#A6A1B5]/60 focus:border-[#A78BFA] focus:outline-none"
                />
                {formErrors.title && <p className="mt-1 text-xs text-rose-300">{formErrors.title}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#F5F3FF] mb-1">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as RequestCategory)}
                    className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#F5F3FF] mb-1">Campus Location *</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g., Turing Block - Lab 204"
                    className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF] placeholder:text-[#A6A1B5]/60 focus:border-[#A78BFA] focus:outline-none"
                  />
                  {formErrors.location && <p className="mt-1 text-xs text-rose-300">{formErrors.location}</p>}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#F5F3FF] mb-1">Detailed Description *</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what happened, equipment affected, and urgency..."
                  className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF] placeholder:text-[#A6A1B5]/60 focus:border-[#A78BFA] focus:outline-none"
                />
                {formErrors.description && <p className="mt-1 text-xs text-rose-300">{formErrors.description}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#F5F3FF] mb-1">People Affected *</label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={peopleAffected}
                    onChange={(e) => setPeopleAffected(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm font-mono text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                  />
                  {formErrors.peopleAffected && (
                    <p className="mt-1 text-xs text-rose-300">{formErrors.peopleAffected}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#F5F3FF] mb-1">Safety Impact (40%)</label>
                  <select
                    value={safetyImpact}
                    onChange={(e) => setSafetyImpact(e.target.value as SafetyImpactLevel)}
                    className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                  >
                    {SAFETY_LEVELS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#F5F3FF] mb-1">Disruption (20%)</label>
                  <select
                    value={operationalDisruption}
                    onChange={(e) => setOperationalDisruption(e.target.value as OperationalDisruptionLevel)}
                    className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                  >
                    {DISRUPTION_LEVELS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-[#A78BFA]/25 bg-[#17161F] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#C4B5FD] flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[#67E8F9]" aria-hidden="true" />
                    <span>Live Intelligence Preview</span>
                  </span>
                  <PriorityBadge level={liveIntel.priorityLevel} score={liveIntel.priorityScore} />
                </div>
                <p className="text-xs text-[#F5F3FF]">
                  Recommended Department:{' '}
                  <span className="font-semibold text-[#67E8F9]">{liveIntel.recommendedDepartmentName}</span>{' '}
                  <span className="text-[#A6A1B5]">({liveIntel.recommendationReason})</span>
                </p>
              </div>

              {liveDuplicates.length > 0 && (
                <div className="rounded-xl border border-amber-400/30 bg-amber-500/5 p-3.5 space-y-1.5">
                  <p className="text-xs font-semibold text-amber-300">
                    Similar existing requests detected (you may still submit if distinct):
                  </p>
                  {liveDuplicates.map((dup) => (
                    <div key={dup.request.id} className="text-xs text-[#F5F3FF] flex items-center justify-between gap-2">
                      <span className="truncate">
                        <span className="font-mono text-[#C4B5FD]">{dup.request.id}</span> · {dup.request.title} ({dup.request.status})
                      </span>
                      <span className="font-mono text-amber-300 shrink-0">{dup.similarityScore}%</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-white/[0.08] px-4 py-2 text-sm font-medium text-[#A6A1B5] hover:bg-[#292638] hover:text-[#F5F3FF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-sm font-semibold text-[#12121A] hover:brightness-110 transition-all"
                >
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

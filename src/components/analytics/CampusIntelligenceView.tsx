import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Cpu,
  Layers,
  MapPin,
  Repeat,
  Sliders,
  Sparkles,
} from 'lucide-react';
import {
  CampusDatabase,
  OperationalDisruptionLevel,
  RequestCategory,
  SafetyImpactLevel,
  User,
} from '../../types/campus';
import {
  computeIntelligenceAnalytics,
  evaluateRequestIntelligence,
} from '../../services/intelligenceEngine';
import { canAccessRequest } from '../../services/permissions';
import { PriorityBadge, StatusBadge } from '../ui/StatusIndicators';

interface CampusIntelligenceViewProps {
  db: CampusDatabase;
  user: User;
  onNavigate: (view: string, entityId?: string) => void;
}

const CATEGORIES: RequestCategory[] = [
  'Internet and IT',
  'Electrical',
  'Infrastructure',
  'Laboratory Equipment',
  'Sanitation',
  'Academic Assistance',
  'Administrative Support',
  'Student Services',
  'Other',
];

export function CampusIntelligenceView({
  db,
  user,
  onNavigate,
}: CampusIntelligenceViewProps) {
  // Interactive Priority & Routing Simulator state
  const [simTitle, setSimTitle] = useState('Wi-Fi switch failure in Hostel Block C');
  const [simCategory, setSimCategory] = useState<RequestCategory>('Internet and IT');
  const [simPeople, setSimPeople] = useState(120);
  const [simSafety, setSimSafety] = useState<SafetyImpactLevel>('Moderate');
  const [simDisruption, setSimDisruption] =
    useState<OperationalDisruptionLevel>('Significant');
  const [simHours, setSimHours] = useState(24);

  const simCreatedAt = useMemo(
    () => new Date(Date.now() - simHours * 3600000).toISOString(),
    [simHours]
  );

  const simBreakdown = useMemo(
    () =>
      evaluateRequestIntelligence(
        {
          title: simTitle,
          description: simTitle,
          category: simCategory,
          peopleAffected: simPeople,
          safetyImpact: simSafety,
          operationalDisruption: simDisruption,
          createdAt: simCreatedAt,
          status: 'Reported',
        },
        db.config.departmentRules
      ),
    [simTitle, simCategory, simPeople, simSafety, simDisruption, simCreatedAt, db.config.departmentRules]
  );

  const scopedRequests = useMemo(
    () => db.requests.filter((r) => canAccessRequest(user, r)),
    [db.requests, user]
  );

  const fullAnalytics = useMemo(
    () =>
      computeIntelligenceAnalytics(
        user.role === 'admin' ? db.requests : scopedRequests,
        db.departments,
        db.config.overdueHoursThreshold
      ),
    [db.requests, scopedRequests, db.departments, db.config.overdueHoursThreshold, user.role]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#A6A1B5]">
            Campus Intelligence Engine · Deterministic SIGNAL → UNDERSTAND → ACT → LEARN
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F5F3FF]">
            Campus Intelligence Hub
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('campus-desk')}
            className="rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-xs font-semibold text-[#12121A] hover:brightness-110 transition-all whitespace-nowrap"
          >
            Open Campus Desk
          </button>
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="rounded-xl border border-white/[0.1] bg-[#201E2C] px-4 py-2 text-xs font-medium text-[#F5F3FF] hover:border-[#A78BFA]/40 whitespace-nowrap"
            >
              Full Analytics
            </button>
          )}
        </div>
      </div>

      {/* 4-Stage Pipeline Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5">
          <p className="text-xs font-semibold text-[#67E8F9]">01. SIGNAL</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#F5F3FF]">
            {fullAnalytics.totalRequests}
          </p>
          <p className="mt-1 text-xs text-[#A6A1B5]">
            Structured campus requests captured in {user.role} scope
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5">
          <p className="text-xs font-semibold text-[#A78BFA]">02. UNDERSTAND</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#F5F3FF]">
            {fullAnalytics.criticalCount + fullAnalytics.highCount}
          </p>
          <p className="mt-1 text-xs text-[#A6A1B5]">
            Active Critical ({fullAnalytics.criticalCount}) &amp; High ({fullAnalytics.highCount}) priority
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5">
          <p className="text-xs font-semibold text-[#C4B5FD]">03. ACT</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#F5F3FF]">
            {db.config.departmentRules.length} rules
          </p>
          <p className="mt-1 text-xs text-[#A6A1B5]">
            Automated department routing &amp; SLA escalation (&gt;{db.config.overdueHoursThreshold}h)
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5">
          <p className="text-xs font-semibold text-emerald-300">04. LEARN</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#F5F3FF]">
            {fullAnalytics.recurringClusters.length}
          </p>
          <p className="mt-1 text-xs text-[#A6A1B5]">
            Recurring location-category problem clusters identified
          </p>
        </div>
      </div>

      {/* Interactive Priority Formula Simulator + Top Prioritized Signals */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-6 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div>
              <h2 className="text-base font-semibold text-[#F5F3FF] flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#A78BFA]" />
                <span>Priority Scoring Simulator</span>
              </h2>
              <p className="text-xs text-[#A6A1B5] mt-0.5">
                Test the deterministic weighted formula &amp; department routing rules live
              </p>
            </div>
            <PriorityBadge level={simBreakdown.priorityLevel} score={simBreakdown.priorityScore} />
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs text-[#A6A1B5] mb-1">Sample Issue Description / Keywords</label>
              <input
                type="text"
                value={simTitle}
                onChange={(e) => setSimTitle(e.target.value)}
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#A6A1B5] mb-1">Category</label>
                <select
                  value={simCategory}
                  onChange={(e) => setSimCategory(e.target.value as RequestCategory)}
                  className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A6A1B5] mb-1">
                  People Affected: <span className="font-mono text-[#F5F3FF]">{simPeople}</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={350}
                  value={simPeople}
                  onChange={(e) => setSimPeople(Number(e.target.value))}
                  className="w-full accent-[#8B5CF6] mt-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[#A6A1B5] mb-1">Safety (40%)</label>
                <select
                  value={simSafety}
                  onChange={(e) => setSimSafety(e.target.value as SafetyImpactLevel)}
                  className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF]"
                >
                  {(['None', 'Low', 'Moderate', 'High', 'Critical'] as SafetyImpactLevel[]).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A6A1B5] mb-1">Disruption (20%)</label>
                <select
                  value={simDisruption}
                  onChange={(e) => setSimDisruption(e.target.value as OperationalDisruptionLevel)}
                  className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF]"
                >
                  {(['Minimal', 'Moderate', 'Significant', 'Severe'] as OperationalDisruptionLevel[]).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A6A1B5] mb-1">
                  Wait: <span className="font-mono text-[#F5F3FF]">{simHours}h</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={96}
                  value={simHours}
                  onChange={(e) => setSimHours(Number(e.target.value))}
                  className="w-full accent-[#67E8F9] mt-2"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#17161F] p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#C4B5FD] flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#67E8F9]" />
                <span>Recommended Department: {simBreakdown.recommendedDepartmentName}</span>
              </span>
              <span className="font-mono text-[#F5F3FF] font-bold">{simBreakdown.priorityScore}/100</span>
            </div>
            <p className="text-xs text-[#A6A1B5]">{simBreakdown.explanation}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/[0.06] text-[11px] font-mono tabular-nums text-[#A6A1B5]">
              <div>Safety: +{simBreakdown.safetyContribution}</div>
              <div>People: +{simBreakdown.peopleContribution}</div>
              <div>Disrupt: +{simBreakdown.disruptionContribution}</div>
              <div>Wait: +{simBreakdown.waitingContribution}</div>
            </div>
          </div>
        </section>

        {/* Top Ranked Signals & Recurring Patterns */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-6 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h2 className="text-base font-semibold text-[#F5F3FF] flex items-center gap-2">
              <Cpu className="h-4 w-4 text-[#67E8F9]" />
              <span>Highest-Ranked Active Signals</span>
            </h2>
            <span className="text-xs text-[#A6A1B5]">Sorted by live score</span>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {scopedRequests
              .filter((r) => r.status !== 'Resolved')
              .sort((a, b) => b.priorityScore - a.priorityScore)
              .slice(0, 4)
              .map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => onNavigate('campus-desk', req.id)}
                  className="w-full py-3 first:pt-0 last:pb-0 text-left hover:bg-[#292638]/50 -mx-2 px-2 rounded-xl transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-[#C4B5FD]">{req.id}</span>
                    <div className="flex items-center gap-2">
                      <PriorityBadge level={req.priorityLevel} score={req.priorityScore} />
                      <StatusBadge status={req.status} />
                    </div>
                  </div>
                  <p className="text-sm font-medium text-[#F5F3FF] mt-1 truncate">{req.title}</p>
                  <p className="text-xs text-[#A6A1B5] mt-0.5 flex items-center gap-1.5">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span className="truncate">{req.location} · {req.peopleAffected} affected</span>
                  </p>
                </button>
              ))}
          </div>

          {fullAnalytics.recurringClusters.length > 0 && (
            <div className="pt-3 border-t border-white/[0.08] space-y-2">
              <p className="text-xs font-semibold text-[#F5F3FF] flex items-center gap-1.5">
                <Repeat className="h-3.5 w-3.5 text-amber-300" />
                <span>Detected Recurring Patterns</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {fullAnalytics.recurringClusters.slice(0, 2).map((cl) => (
                  <div key={cl.label} className="rounded-xl border border-white/[0.06] bg-[#17161F] p-3">
                    <p className="text-xs font-medium text-[#F5F3FF] truncate">{cl.label}</p>
                    <p className="text-[11px] font-mono text-[#A6A1B5] mt-1">
                      {cl.count} tickets · {cl.openCount} open
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => onNavigate('campus-desk')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A78BFA] hover:text-[#C4B5FD]"
          >
            <span>Inspect all tickets in Campus Desk</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>
      </div>

      {/* Category & Department Routing Summary */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[#F5F3FF] flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#A78BFA]" />
            <span>Active Department Routing Rules</span>
          </h2>
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="text-xs font-medium text-[#C4B5FD] hover:text-[#F5F3FF]"
            >
              Edit Rules in Settings
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {db.config.departmentRules.map((rule) => (
            <div key={rule.id} className="rounded-xl border border-white/[0.06] bg-[#17161F] p-4 space-y-1.5">
              <p className="text-sm font-semibold text-[#C4B5FD]">{rule.departmentName}</p>
              <p className="text-xs text-[#F5F3FF]">Categories: {rule.categories.join(', ')}</p>
              <p className="text-[11px] text-[#A6A1B5] line-clamp-2">
                Keywords: {rule.keywords.join(', ')}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

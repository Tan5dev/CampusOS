import React from 'react';
import {
  AlertOctagon,
  Clock,
  Cpu,
  MapPin,
  Repeat,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CampusDatabase } from '../../types/campus';
import { computeIntelligenceAnalytics } from '../../services/intelligenceEngine';
import { PriorityBadge, StatusBadge } from '../ui/StatusIndicators';
import { Heatmap } from '../dashboard/Heatmap';
import { TimeframeView } from '../layout/Header';

interface IntelligenceAnalyticsViewProps {
  db: CampusDatabase;
  timeframe: TimeframeView;
  onNavigateToRequest: (requestId: string) => void;
}

export function IntelligenceAnalyticsView({
  db,
  timeframe,
  onNavigateToRequest,
}: IntelligenceAnalyticsViewProps) {
  const analytics = computeIntelligenceAnalytics(
    db.requests,
    db.departments,
    db.config.overdueHoursThreshold
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#A6A1B5]">
          Operational Analytics · Computed Live from CampusOS Dataset
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F5F3FF]">
          Campus Analytics &amp; Performance
        </h1>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5">
          <div className="flex items-center justify-between text-[#A6A1B5]">
            <span className="text-xs font-medium">Open vs Resolved</span>
            <TrendingUp className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#F5F3FF]">
            {analytics.openRequests}{' '}
            <span className="text-sm font-normal text-[#A6A1B5]">
              open / {analytics.resolvedRequests} resolved
            </span>
          </p>
          <p className="mt-1 text-xs text-[#A6A1B5]">
            Across {analytics.totalRequests} recorded campus requests
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5">
          <div className="flex items-center justify-between text-[#A6A1B5]">
            <span className="text-xs font-medium">Average Resolution Time</span>
            <Clock className="h-4 w-4 text-[#67E8F9]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#F5F3FF]">
            {analytics.averageResolutionHours}h
          </p>
          <p className="mt-1 text-xs text-[#A6A1B5]">
            Computed from closed ticket durations
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5">
          <div className="flex items-center justify-between text-[#A6A1B5]">
            <span className="text-xs font-medium">Overdue SLA Tickets</span>
            <AlertOctagon className="h-4 w-4 text-amber-300" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-300">
            {analytics.overdueCount}
          </p>
          <p className="mt-1 text-xs text-[#A6A1B5]">
            Open longer than {db.config.overdueHoursThreshold} hours
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5">
          <div className="flex items-center justify-between text-[#A6A1B5]">
            <span className="text-xs font-medium">Recurring Problem Clusters</span>
            <Repeat className="h-4 w-4 text-[#C4B5FD]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#F5F3FF]">
            {analytics.recurringClusters.length}
          </p>
          <p className="mt-1 text-xs text-[#A6A1B5]">
            Location-category pairs with 2+ reports
          </p>
        </div>
      </div>

      {/* Heatmap */}
      <Heatmap db={db} timeframe={timeframe} />

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-[#F5F3FF]">7-Day Request Signal Trend</h2>
          <p className="text-xs text-[#A6A1B5] mt-0.5 mb-4">
            Daily reported vs resolved requests computed from request timestamps
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.dailyTrend} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <defs>
                  <linearGradient id="gradReportedViolet" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradResolvedCyan" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#67E8F9" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#67E8F9" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: '#A6A1B5', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#A6A1B5', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#17161F',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F5F3FF',
                  }}
                />
                <Area type="monotone" dataKey="reported" name="Reported" stroke="#A78BFA" fill="url(#gradReportedViolet)" strokeWidth={2} />
                <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#67E8F9" fill="url(#gradResolvedCyan)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-[#F5F3FF]">Most Affected Campus Locations</h2>
          <p className="text-xs text-[#A6A1B5] mt-0.5 mb-4">
            Total reports and high/critical concentration by campus zone
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.topLocations.slice(0, 6)}
                margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="location"
                  tick={{ fill: '#A6A1B5', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: string) => (v.length > 14 ? v.slice(0, 13) + '…' : v)}
                />
                <YAxis tick={{ fill: '#A6A1B5', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#17161F',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F5F3FF',
                  }}
                />
                <Bar dataKey="count" name="Total Reports" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="criticalOrHigh" name="Critical / High" fill="#F59E0B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Overdue Queue & Recurring Clusters */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 lg:col-span-7">
          <h2 className="text-base font-semibold text-[#F5F3FF] mb-3">
            Unresolved &amp; Overdue Requests (&gt; {db.config.overdueHoursThreshold}h)
          </h2>
          {analytics.overdueRequests.length === 0 ? (
            <p className="text-sm text-[#A6A1B5]">No requests currently exceed the SLA threshold.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {analytics.overdueRequests.map((req) => {
                const hrs = Math.round((Date.now() - new Date(req.createdAt).getTime()) / 3600000);
                return (
                  <div
                    key={req.id}
                    onClick={() => onNavigateToRequest(req.id)}
                    className="py-3 first:pt-0 last:pb-0 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between cursor-pointer hover:bg-[#292638]/50 -mx-2 px-2 rounded-xl transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#A6A1B5]">
                        <span className="font-mono text-[#C4B5FD]">{req.id}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-rose-300">{hrs}h open</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{req.location}</span>
                      </div>
                      <p className="text-sm font-medium text-[#F5F3FF] mt-1 truncate">{req.title}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <PriorityBadge level={req.priorityLevel} score={req.priorityScore} />
                      <StatusBadge status={req.status} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 lg:col-span-5 space-y-4">
          <h2 className="text-base font-semibold text-[#F5F3FF] flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#67E8F9]" aria-hidden="true" />
            <span>Learned Insights &amp; Hotspots</span>
          </h2>
          <div className="space-y-3">
            {analytics.recurringClusters.map((cluster) => (
              <div key={cluster.label} className="rounded-xl border border-white/[0.06] bg-[#17161F] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#F5F3FF] flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-amber-300" />
                    <span>{cluster.label}</span>
                  </span>
                  <span className="font-mono tabular-nums text-xs text-amber-300">
                    {cluster.count} reports
                  </span>
                </div>
                <p className="text-xs text-[#A6A1B5] mt-1 font-mono">
                  {cluster.openCount} active · IDs: {cluster.requestIds.join(', ')}
                </p>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-white/[0.06] bg-[#17161F] p-3.5 text-xs text-[#F5F3FF]">
            <p className="font-semibold text-[#C4B5FD]">Scoring Formula Reference</p>
            <p className="mt-1 font-mono text-[11px] text-[#A6A1B5]">
              Score = (Safety × 0.40) + (Affected × 0.25) + (Disruption × 0.20) + (WaitTime × 0.15)
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

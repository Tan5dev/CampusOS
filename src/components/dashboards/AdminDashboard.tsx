import React from 'react';
import {
  Activity,
  AlertOctagon,
  Building2,
  CheckCircle2,
  GraduationCap,
  Inbox,
  Repeat,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CampusDatabase, User } from '../../types/campus';
import { computeIntelligenceAnalytics } from '../../services/intelligenceEngine';
import { getAllStudentsAttendanceOverview } from '../../services/academicCalculator';
import { TimeframeView } from '../layout/Header';
import { DashboardGrid } from '../dashboard/DashboardGrid';
import { WelcomePanel, WelcomeStatItem } from '../dashboard/WelcomePanel';
import { IntelligenceHeroCard } from '../dashboard/IntelligenceHeroCard';
import { CalendarWidget } from '../dashboard/CalendarWidget';
import { MetricCard } from '../dashboard/MetricCard';
import { Heatmap } from '../dashboard/Heatmap';
import { AnalyticsCard } from '../dashboard/AnalyticsCard';
import { PriorityBadge, StatusBadge } from '../ui/StatusIndicators';

interface AdminDashboardProps {
  db: CampusDatabase;
  user: User;
  timeframe: TimeframeView;
  selectedCampusZone: string;
  onNavigate: (view: string, entityId?: string) => void;
}

export function AdminDashboard({
  db,
  user,
  timeframe,
  selectedCampusZone,
  onNavigate,
}: AdminDashboardProps) {
  // Optional campus zone scoping derived strictly from real locations
  const zoneRequests =
    selectedCampusZone === 'All Campus Zones'
      ? db.requests
      : db.requests.filter((r) => {
          const loc = r.location.toLowerCase();
          if (selectedCampusZone === 'Academic Blocks A & B') return loc.includes('academic block');
          if (selectedCampusZone === 'Turing & Lab Complex') return loc.includes('turing') || loc.includes('lab');
          if (selectedCampusZone === 'Hostels & Residential') return loc.includes('hostel') || loc.includes('canteen');
          if (selectedCampusZone === 'Central Library & Admin') return loc.includes('library') || loc.includes('admin') || loc.includes('auditorium');
          return true;
        });

  const analytics = computeIntelligenceAnalytics(
    zoneRequests,
    db.departments,
    db.config.overdueHoursThreshold
  );

  const attendanceOverview = getAllStudentsAttendanceOverview(
    db.students,
    db.attendance,
    db.config.attendanceThreshold
  );
  const avgCampusAttendance =
    attendanceOverview.length > 0
      ? Math.round(
          (attendanceOverview.reduce((acc, s) => acc + s.percentage, 0) /
            attendanceOverview.length) *
            10
        ) / 10
      : 0;
  const studentsAtRisk = attendanceOverview.filter((s) => s.belowThreshold).length;

  const resolutionRate =
    analytics.totalRequests > 0
      ? Math.round((analytics.resolvedRequests / analytics.totalRequests) * 100)
      : 0;

  const topDept = analytics.departmentWorkload[0];

  const welcomeStats: WelcomeStatItem[] = [
    {
      label: 'Total Students',
      value: String(db.students.length),
      detail: `${db.faculty.length} faculty members`,
      accent: 'purple',
      onClick: () => onNavigate('people'),
    },
    {
      label: 'Active Requests',
      value: String(analytics.openRequests),
      detail: `${analytics.overdueCount} overdue SLA`,
      accent: 'cyan',
      onClick: () => onNavigate('campus-desk'),
    },
    {
      label: 'Critical & High',
      value: String(analytics.criticalCount + analytics.highCount),
      detail: `${analytics.criticalCount} critical · ${analytics.highCount} high`,
      accent: analytics.criticalCount > 0 ? 'rose' : 'amber',
      onClick: () => onNavigate('campus-desk'),
    },
    {
      label: 'Resolution Rate',
      value: `${resolutionRate}%`,
      detail: `Avg fix ${analytics.averageResolutionHours}h`,
      accent: 'emerald',
      onClick: () => onNavigate('analytics'),
    },
  ];

  const primaryInsight =
    analytics.criticalCount + analytics.highCount > 0
      ? `${analytics.criticalCount + analytics.highCount} critical/high campus issues require attention · ${topDept?.departmentName ?? 'Operations'} currently leads open workload (${topDept?.openCount ?? 0}).`
      : `All critical queues clear · ${topDept?.departmentName ?? 'Operations'} holds ${topDept?.openCount ?? 0} open request(s).`;

  const criticalAndHigh = zoneRequests
    .filter((r) => r.status !== 'Resolved' && (r.priorityLevel === 'Critical' || r.priorityLevel === 'High'))
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const sparkTrend = analytics.dailyTrend.map((d) => ({ v: d.reported }));

  return (
    <DashboardGrid
      leftPanel={
        <WelcomePanel
          userName={user.name}
          roleLabel={`Administration Command · ${selectedCampusZone}`}
          stats={welcomeStats}
          primaryActionLabel="Triage Campus Desk"
          onPrimaryAction={() => onNavigate('campus-desk')}
          secondaryActionLabel="Analytics"
          onSecondaryAction={() => onNavigate('analytics')}
        />
      }
      heroPanel={
        <IntelligenceHeroCard
          primaryInsight={primaryInsight}
          secondaryInsights={[
            `${analytics.overdueCount} overdue > ${db.config.overdueHoursThreshold}h`,
            `${analytics.recurringClusters.length} recurring clusters`,
            `${studentsAtRisk} students < ${db.config.attendanceThreshold}%`,
          ]}
          signalCountLabel={`${analytics.totalRequests} campus signals`}
          onExplore={() => onNavigate('intelligence')}
        />
      }
      rightPanel={<CalendarWidget db={db} user={user} onNavigate={onNavigate} />}
      metricsRow={
        <>
          <MetricCard
            label="Students & Faculty"
            value={`${db.students.length} / ${db.faculty.length}`}
            trend={`${avgCampusAttendance}%`}
            trendTone="positive"
            sublabel="avg campus attendance"
            icon={Users}
            onClick={() => onNavigate('people')}
          />
          <MetricCard
            label="Active Requests"
            value={String(analytics.openRequests)}
            trend={`${analytics.criticalCount} critical`}
            trendTone={analytics.criticalCount > 0 ? 'warning' : 'neutral'}
            sublabel={`${analytics.totalRequests} total logged`}
            icon={Inbox}
            sparkline={sparkTrend}
            sparkColor="#A78BFA"
            onClick={() => onNavigate('campus-desk')}
          />
          <MetricCard
            label="Resolution Rate"
            value={`${resolutionRate}%`}
            trend={`${analytics.averageResolutionHours}h avg`}
            trendTone="positive"
            sublabel={`${analytics.resolvedRequests} closed tickets`}
            icon={CheckCircle2}
            onClick={() => onNavigate('analytics')}
          />
          <MetricCard
            label="Top Dept Workload"
            value={String(topDept?.openCount ?? 0)}
            trend={topDept?.departmentName ?? 'None'}
            trendTone="neutral"
            sublabel="open tickets assigned"
            icon={Building2}
            onClick={() => onNavigate('departments')}
          />
        </>
      }
      analyticsRow={
        <>
          <div className="lg:col-span-6">
            <Heatmap db={db} timeframe={timeframe} />
          </div>
          <div className="lg:col-span-6">
            <AnalyticsCard
              title="Department Workload"
              subtitle="Live open vs resolved request distribution"
              actionLabel="All Departments"
              onAction={() => onNavigate('departments')}
            >
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.departmentWorkload}
                    margin={{ top: 8, right: 12, left: -16, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis
                      dataKey="departmentName"
                      tick={{ fill: '#A6A1B5', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                      tickFormatter={(val: string) => (val.length > 13 ? val.slice(0, 12) + '…' : val)}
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
                    <Bar dataKey="openCount" name="Open" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="resolvedCount" name="Resolved" fill="#67E8F9" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </AnalyticsCard>
          </div>
        </>
      }
      bottomRow={
        <>
          <div className="lg:col-span-5">
            <AnalyticsCard
              title="Priority Triage Queue"
              subtitle="Critical & High severity signals"
              actionLabel="Manage Queue"
              onAction={() => onNavigate('campus-desk')}
            >
              <div className="divide-y divide-white/[0.06]">
                {criticalAndHigh.slice(0, 4).map((req) => (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => onNavigate('campus-desk', req.id)}
                    className="w-full py-2.5 first:pt-0 last:pb-0 text-left hover:bg-[#292638]/50 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#C4B5FD] flex items-center gap-1.5">
                        <AlertOctagon className="h-3 w-3 text-rose-300" />
                        <span>{req.id}</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <PriorityBadge level={req.priorityLevel} score={req.priorityScore} />
                        <StatusBadge status={req.status} />
                      </div>
                    </div>
                    <p className="text-xs font-medium text-[#F5F3FF] mt-1 truncate">{req.title}</p>
                    <p className="text-[11px] text-[#A6A1B5] truncate">
                      {req.location} · {req.peopleAffected} affected
                    </p>
                  </button>
                ))}
              </div>
            </AnalyticsCard>
          </div>

          <div className="lg:col-span-4">
            <AnalyticsCard
              title="Recurring Campus Problems"
              subtitle="Location-category hotspots"
              actionLabel="Deep Analytics"
              onAction={() => onNavigate('analytics')}
            >
              <div className="divide-y divide-white/[0.06]">
                {analytics.recurringClusters.slice(0, 4).map((cl) => (
                  <div key={cl.label} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F5F3FF] flex items-center gap-1.5 truncate">
                        <Repeat className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                        <span className="truncate">{cl.label}</span>
                      </span>
                      <span className="font-mono tabular-nums text-xs text-amber-300 shrink-0">
                        {cl.count} tickets
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-[#A6A1B5] mt-1 truncate">
                      {cl.openCount} active · {cl.requestIds.join(', ')}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs text-[#A6A1B5]">
                <span className="flex items-center gap-1.5">
                  <GraduationCap className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>{studentsAtRisk} students &lt; {db.config.attendanceThreshold}%</span>
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('people')}
                  className="text-[#C4B5FD] hover:text-[#F5F3FF]"
                >
                  Inspect
                </button>
              </div>
            </AnalyticsCard>
          </div>

          <div className="lg:col-span-3">
            <AnalyticsCard
              title="Recent Activity"
              subtitle="Live campus audit log"
              actionLabel="Monitoring"
              onAction={() => onNavigate('notifications')}
            >
              <div className="space-y-3">
                {db.activityLogs.slice(0, 4).map((log) => (
                  <div key={log.id} className="border-b border-white/[0.06] pb-2.5 last:border-none last:pb-0">
                    <p className="text-xs font-medium text-[#F5F3FF] flex items-center gap-1.5">
                      <Activity className="h-3 w-3 text-[#67E8F9] shrink-0" />
                      <span className="truncate">{log.action}</span>
                    </p>
                    <p className="text-[11px] text-[#A6A1B5] mt-0.5 line-clamp-2">{log.details}</p>
                    <p className="text-[10px] font-mono text-[#A6A1B5]/70 mt-1">
                      {log.actorName} ·{' '}
                      {new Date(log.timestamp).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                ))}
              </div>
            </AnalyticsCard>
          </div>
        </>
      }
    />
  );
}

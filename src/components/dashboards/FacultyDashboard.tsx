import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarCheck,
  FileText,
  Inbox,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CampusDatabase, User } from '../../types/campus';
import {
  getAllStudentsAttendanceOverview,
  getAttendanceTrendByDate,
} from '../../services/academicCalculator';
import { canAccessRequest } from '../../services/permissions';
import { TimeframeView } from '../layout/Header';
import { DashboardGrid } from '../dashboard/DashboardGrid';
import { WelcomePanel, WelcomeStatItem } from '../dashboard/WelcomePanel';
import { IntelligenceHeroCard } from '../dashboard/IntelligenceHeroCard';
import { CalendarWidget } from '../dashboard/CalendarWidget';
import { MetricCard } from '../dashboard/MetricCard';
import { Heatmap } from '../dashboard/Heatmap';
import { AnalyticsCard } from '../dashboard/AnalyticsCard';
import { PriorityBadge, StatusBadge } from '../ui/StatusIndicators';

interface FacultyDashboardProps {
  db: CampusDatabase;
  user: User;
  timeframe: TimeframeView;
  onNavigate: (view: string, entityId?: string) => void;
}

export function FacultyDashboard({
  db,
  user,
  timeframe,
  onNavigate,
}: FacultyDashboardProps) {
  const facultyId = user.linkedFacultyId ?? 'fac-01';
  const facultyProfile = db.faculty.find((f) => f.id === facultyId) ?? db.faculty[0];
  const mySubjects = db.subjects.filter((s) => s.facultyId === facultyId);
  const myTimetable = db.timetable.filter((t) => t.facultyId === facultyId);

  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const todaysClasses = myTimetable.filter((t) => t.day === todayName);
  const displaySlots = todaysClasses.length > 0 ? todaysClasses : myTimetable;

  const studentOverview = getAllStudentsAttendanceOverview(
    db.students,
    db.attendance,
    db.config.attendanceThreshold
  );
  const lowAttendanceStudents = studentOverview
    .filter((s) => s.belowThreshold)
    .sort((a, b) => a.percentage - b.percentage);

  const avgClassAttendance =
    studentOverview.length > 0
      ? Math.round(
          (studentOverview.reduce((acc, s) => acc + s.percentage, 0) / studentOverview.length) * 10
        ) / 10
      : 0;

  const classTrend = getAttendanceTrendByDate(db.attendance);
  const trendSlice = timeframe === 'weekly' ? classTrend.slice(-7) : classTrend;

  const myAssignments = db.assignments
    .filter((a) => a.facultyId === facultyId)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const todayIso = new Date().toISOString().split('T')[0];
  const pendingAssignments = myAssignments.filter((a) => a.dueDate >= todayIso);

  const authorizedRequests = db.requests
    .filter((r) => canAccessRequest(user, r))
    .sort((a, b) => b.priorityScore - a.priorityScore);
  const activeRequests = authorizedRequests.filter((r) => r.status !== 'Resolved');

  const welcomeStats: WelcomeStatItem[] = [
    {
      label: todaysClasses.length > 0 ? 'Classes Today' : 'Weekly Classes',
      value: String(displaySlots.length),
      detail: `${mySubjects.length} assigned subjects`,
      accent: 'purple',
      onClick: () => onNavigate('timetable'),
    },
    {
      label: 'Avg Attendance',
      value: `${avgClassAttendance}%`,
      detail: `${lowAttendanceStudents.length} below ${db.config.attendanceThreshold}%`,
      accent: lowAttendanceStudents.length > 0 ? 'amber' : 'emerald',
      onClick: () => onNavigate('attendance'),
    },
    {
      label: 'Upcoming Tasks',
      value: String(pendingAssignments.length),
      detail: `${myAssignments.length} total published`,
      accent: 'cyan',
      onClick: () => onNavigate('assignments'),
    },
    {
      label: 'Assigned Desk',
      value: String(activeRequests.length),
      detail: `${authorizedRequests.length} in faculty scope`,
      accent: activeRequests.some((r) => r.priorityLevel === 'Critical') ? 'rose' : 'purple',
      onClick: () => onNavigate('campus-desk'),
    },
  ];

  const primaryInsight =
    lowAttendanceStudents.length > 0
      ? `Attendance risk detected: ${lowAttendanceStudents.length} of ${db.students.length} students are tracking below ${db.config.attendanceThreshold}%.`
      : `All ${db.students.length} students currently meet the ${db.config.attendanceThreshold}% attendance threshold.`;

  return (
    <DashboardGrid
      leftPanel={
        <WelcomePanel
          userName={facultyProfile?.name ?? user.name}
          roleLabel={`Faculty Workspace · ${facultyProfile?.employeeId ?? 'Faculty'} · ${facultyProfile?.department ?? 'Academic'}`}
          stats={welcomeStats}
          primaryActionLabel="Mark Attendance"
          onPrimaryAction={() => onNavigate('attendance')}
          secondaryActionLabel="New Assignment"
          onSecondaryAction={() => onNavigate('assignments')}
        />
      }
      heroPanel={
        <IntelligenceHeroCard
          primaryInsight={primaryInsight}
          secondaryInsights={[
            `${activeRequests.length} active faculty requests`,
            `${pendingAssignments.length} upcoming deadlines`,
            `${myTimetable.length} weekly sessions`,
          ]}
          signalCountLabel={`${authorizedRequests.length} scoped tickets`}
          onExplore={() => onNavigate('intelligence')}
        />
      }
      rightPanel={<CalendarWidget db={db} user={user} onNavigate={onNavigate} />}
      metricsRow={
        <>
          <MetricCard
            label="Class Attendance"
            value={`${avgClassAttendance}%`}
            trend={`${lowAttendanceStudents.length} at risk`}
            trendTone={lowAttendanceStudents.length > 0 ? 'warning' : 'positive'}
            sublabel={`threshold ${db.config.attendanceThreshold}%`}
            icon={CalendarCheck}
            sparkline={trendSlice.map((t) => ({ v: t.percentage }))}
            sparkColor="#67E8F9"
            onClick={() => onNavigate('attendance')}
          />
          <MetricCard
            label="Students Watchlist"
            value={String(lowAttendanceStudents.length)}
            trend={`of ${db.students.length}`}
            trendTone={lowAttendanceStudents.length > 0 ? 'warning' : 'positive'}
            sublabel="require outreach"
            icon={Users}
            onClick={() => onNavigate('student-management')}
          />
          <MetricCard
            label="Active Assignments"
            value={String(pendingAssignments.length)}
            trend={`${myAssignments.length} total`}
            trendTone="neutral"
            sublabel="across your courses"
            icon={FileText}
            onClick={() => onNavigate('assignments')}
          />
          <MetricCard
            label="Faculty Requests"
            value={String(activeRequests.length)}
            trend={activeRequests[0] ? `Top ${activeRequests[0].priorityScore}` : 'Clear'}
            trendTone={activeRequests.length > 0 ? 'warning' : 'positive'}
            sublabel="assigned in scope"
            icon={Inbox}
            onClick={() => onNavigate('campus-desk')}
          />
        </>
      }
      analyticsRow={
        <>
          <div className="lg:col-span-7">
            <Heatmap db={db} timeframe={timeframe} />
          </div>
          <div className="lg:col-span-5">
            <AnalyticsCard
              title="Cohort Attendance Trend"
              subtitle={`Average across ${db.students.length} enrolled students`}
              actionLabel="Attendance Register"
              onAction={() => onNavigate('attendance')}
            >
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendSlice} margin={{ top: 8, right: 8, left: -16, bottom: 2 }}>
                    <defs>
                      <linearGradient id="facAttFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#67E8F9" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#67E8F9" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#A6A1B5', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#A6A1B5', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#17161F',
                        borderColor: 'rgba(255,255,255,0.1)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F5F3FF',
                      }}
                    />
                    <ReferenceLine y={db.config.attendanceThreshold} stroke="#F59E0B" strokeDasharray="4 4" />
                    <Area
                      type="monotone"
                      dataKey="percentage"
                      name="Cohort %"
                      stroke="#67E8F9"
                      strokeWidth={2}
                      fill="url(#facAttFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </AnalyticsCard>
          </div>
        </>
      }
      bottomRow={
        <>
          <div className="lg:col-span-4">
            <AnalyticsCard
              title="Students Requiring Attention"
              subtitle={`Below ${db.config.attendanceThreshold}% attendance threshold`}
              actionLabel="Student Management"
              onAction={() => onNavigate('student-management')}
            >
              <div className="divide-y divide-white/[0.06]">
                {lowAttendanceStudents.slice(0, 4).map((item) => (
                  <div key={item.student.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F5F3FF] truncate">{item.student.name}</p>
                      <p className="text-[11px] font-mono text-[#A6A1B5]">
                        {item.student.rollNumber} · CGPA {item.student.cgpa.toFixed(2)}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-amber-300 flex items-center gap-1 shrink-0">
                      <AlertTriangle className="h-3 w-3" />
                      {item.percentage}%
                    </span>
                  </div>
                ))}
              </div>
            </AnalyticsCard>
          </div>

          <div className="lg:col-span-4">
            <AnalyticsCard
              title="Assigned Campus Requests"
              subtitle="Authorized faculty & lab queue"
              actionLabel="Campus Desk"
              onAction={() => onNavigate('campus-desk')}
            >
              <div className="divide-y divide-white/[0.06]">
                {activeRequests.slice(0, 3).map((req) => (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => onNavigate('campus-desk', req.id)}
                    className="w-full py-2.5 first:pt-0 last:pb-0 text-left hover:bg-[#292638]/50 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#C4B5FD]">{req.id}</span>
                      <div className="flex items-center gap-1.5">
                        <PriorityBadge level={req.priorityLevel} score={req.priorityScore} />
                        <StatusBadge status={req.status} />
                      </div>
                    </div>
                    <p className="text-xs font-medium text-[#F5F3FF] mt-1 truncate">{req.title}</p>
                  </button>
                ))}
              </div>
            </AnalyticsCard>
          </div>

          <div className="lg:col-span-4">
            <AnalyticsCard
              title="Teaching Schedule"
              subtitle={`${mySubjects.length} assigned courses`}
              actionLabel="Full Timetable"
              onAction={() => onNavigate('timetable')}
            >
              <div className="divide-y divide-white/[0.06]">
                {myTimetable.slice(0, 4).map((slot) => (
                  <div key={slot.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F5F3FF] truncate flex items-center gap-1.5">
                        <BookOpen className="h-3 w-3 text-[#A78BFA] shrink-0" />
                        <span>{slot.subjectCode} · {slot.subjectName}</span>
                      </p>
                      <p className="text-[11px] text-[#A6A1B5]">{slot.day} · {slot.room}</p>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] text-[#67E8F9] shrink-0">
                      {slot.startTime}
                    </span>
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

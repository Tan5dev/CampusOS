import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Inbox,
  Megaphone,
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
  calculateAttendanceSummary,
  calculateRequiredConsecutiveClasses,
  getAttendanceTrendByDate,
  getStudentSubjectAttendance,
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

interface StudentDashboardProps {
  db: CampusDatabase;
  user: User;
  timeframe: TimeframeView;
  onNavigate: (view: string, entityId?: string) => void;
  onOpenNewRequest: () => void;
}

export function StudentDashboard({
  db,
  user,
  timeframe,
  onNavigate,
  onOpenNewRequest,
}: StudentDashboardProps) {
  const studentId = user.linkedStudentId ?? 'stu-01';
  const student = db.students.find((s) => s.id === studentId) ?? db.students[0];

  const studentAttendance = db.attendance.filter((a) => a.studentId === studentId);
  const overallAttendance = calculateAttendanceSummary(studentAttendance);
  const subjectAttendance = getStudentSubjectAttendance(studentId, db.subjects, db.attendance);
  const belowSubjects = subjectAttendance.filter((s) => s.percentage < db.config.attendanceThreshold);

  const attendanceTrend = getAttendanceTrendByDate(db.attendance, studentId);
  const trendSlice = timeframe === 'weekly' ? attendanceTrend.slice(-7) : attendanceTrend;

  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const todaysClasses = db.timetable.filter((t) => t.day === todayName);
  const displayDay = todaysClasses.length > 0 ? todayName : 'Monday';
  const scheduleSlots =
    todaysClasses.length > 0 ? todaysClasses : db.timetable.filter((t) => t.day === 'Monday');

  const todayDate = new Date().toISOString().split('T')[0];
  const pendingAssignments = db.assignments
    .filter((a) => {
      const st = a.statusByStudent[studentId] ?? 'Pending';
      return st === 'Pending' || st === 'Overdue';
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const overdueAssignments = pendingAssignments.filter((a) => a.dueDate < todayDate);

  const myRequests = db.requests
    .filter((r) => canAccessRequest(user, r))
    .sort((a, b) => b.priorityScore - a.priorityScore);
  const activeRequests = myRequests.filter((r) => r.status !== 'Resolved');

  const upcomingEvents = [...db.events].sort((a, b) => a.date.localeCompare(b.date));
  const studentAnnouncements = db.announcements.filter(
    (a) => a.targetAudience === 'All Campus' || a.targetAudience === 'Students'
  );

  // Welcome panel compact stats
  const welcomeStats: WelcomeStatItem[] = [
    {
      label: 'Attendance',
      value: `${overallAttendance.percentage}%`,
      detail:
        belowSubjects.length > 0
          ? `${belowSubjects.length} subject below ${db.config.attendanceThreshold}%`
          : `All ≥ ${db.config.attendanceThreshold}%`,
      accent: belowSubjects.length > 0 ? 'amber' : 'emerald',
      onClick: () => onNavigate('attendance'),
    },
    {
      label: 'Pending Tasks',
      value: String(pendingAssignments.length),
      detail: overdueAssignments.length > 0 ? `${overdueAssignments.length} overdue` : 'On track',
      accent: overdueAssignments.length > 0 ? 'rose' : 'purple',
      onClick: () => onNavigate('assignments'),
    },
    {
      label: `${todaysClasses.length > 0 ? "Today's" : 'Monday'} Classes`,
      value: String(scheduleSlots.length),
      detail: scheduleSlots[0] ? `Next ${scheduleSlots[0].subjectCode}` : 'No slots',
      accent: 'cyan',
      onClick: () => onNavigate('timetable'),
    },
    {
      label: 'My Requests',
      value: String(activeRequests.length),
      detail: `${myRequests.length} total submitted`,
      accent: 'purple',
      onClick: () => onNavigate('campus-desk'),
    },
  ];

  // Real-time Campus Intelligence Hero insight
  const recoveryTarget = belowSubjects[0]
    ? calculateRequiredConsecutiveClasses(
        belowSubjects[0].attended,
        belowSubjects[0].total,
        db.config.attendanceThreshold / 100
      )
    : null;

  const primaryInsight =
    belowSubjects.length > 0 && recoveryTarget
      ? `Attendance risk detected in ${belowSubjects[0].subject.code} (${belowSubjects[0].percentage}%): attend ${recoveryTarget.requiredClasses} consecutive classes to reach ${db.config.attendanceThreshold}%.`
      : activeRequests.length > 0
      ? `${activeRequests.length} active campus request(s) tracked — highest priority ${activeRequests[0].id} (${activeRequests[0].priorityScore}/100).`
      : `All subjects above ${db.config.attendanceThreshold}% and ${pendingAssignments.length} pending assignments scheduled.`;

  const sparkAttendance = trendSlice.map((p) => ({ v: p.percentage }));

  return (
    <DashboardGrid
      leftPanel={
        <WelcomePanel
          userName={(student?.name ?? user.name).split(' ')[0]}
          roleLabel={`Student Workspace · ${student?.rollNumber ?? 'Enrolled'} · Sem ${student?.semester ?? 1}`}
          stats={welcomeStats}
          primaryActionLabel="Raise Campus Request"
          onPrimaryAction={onOpenNewRequest}
          secondaryActionLabel="Ask Campus AI"
          onSecondaryAction={() => onNavigate('campus-ai')}
        />
      }
      heroPanel={
        <IntelligenceHeroCard
          primaryInsight={primaryInsight}
          secondaryInsights={[
            `${pendingAssignments.length} pending assignments`,
            `${upcomingEvents.length} campus events`,
            `${studentAnnouncements.length} announcements`,
          ]}
          signalCountLabel={`${myRequests.length} my signals`}
          onExplore={() => onNavigate('intelligence')}
        />
      }
      rightPanel={<CalendarWidget db={db} user={user} onNavigate={onNavigate} />}
      metricsRow={
        <>
          <MetricCard
            label="Overall Attendance"
            value={`${overallAttendance.percentage}%`}
            trend={`${overallAttendance.attended}/${overallAttendance.total}`}
            trendTone={belowSubjects.length > 0 ? 'warning' : 'positive'}
            sublabel="sessions attended"
            icon={ClipboardCheck}
            sparkline={sparkAttendance}
            sparkColor="#A78BFA"
            onClick={() => onNavigate('attendance')}
          />
          <MetricCard
            label="Academic CGPA"
            value={(student?.cgpa ?? 0).toFixed(2)}
            trend={`Sem ${student?.semester ?? 1}`}
            trendTone="positive"
            sublabel={`${db.exams.length} upcoming exams`}
            icon={GraduationCap}
            onClick={() => onNavigate('academics')}
          />
          <MetricCard
            label="Active Requests"
            value={String(activeRequests.length)}
            trend={activeRequests[0] ? `Top ${activeRequests[0].priorityScore}` : 'Clear'}
            trendTone={activeRequests.length > 0 ? 'neutral' : 'positive'}
            sublabel={`${myRequests.length} total filed`}
            icon={Inbox}
            onClick={() => onNavigate('campus-desk')}
          />
          <MetricCard
            label="Campus Events"
            value={String(upcomingEvents.length)}
            trend={`${upcomingEvents.filter((e) => e.registeredUserIds.includes(user.id)).length} joined`}
            trendTone="neutral"
            sublabel="workshops & hackathons"
            icon={Calendar}
            onClick={() => onNavigate('campus-connect')}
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
              title="Attendance Trajectory"
              subtitle={`Target threshold: ${db.config.attendanceThreshold}%`}
              actionLabel="Recovery Calculator"
              onAction={() => onNavigate('attendance')}
            >
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendSlice} margin={{ top: 8, right: 8, left: -16, bottom: 2 }}>
                    <defs>
                      <linearGradient id="stuAttFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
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
                    <ReferenceLine y={db.config.attendanceThreshold} stroke="#67E8F9" strokeDasharray="4 4" />
                    <Area
                      type="monotone"
                      dataKey="percentage"
                      name="Attendance %"
                      stroke="#A78BFA"
                      strokeWidth={2}
                      fill="url(#stuAttFill)"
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
              title={`${todaysClasses.length > 0 ? "Today's" : displayDay} Classes`}
              subtitle={`Section ${student?.section ?? 'A'} · ${scheduleSlots.length} sessions`}
              actionLabel="Timetable"
              onAction={() => onNavigate('timetable')}
            >
              <div className="divide-y divide-white/[0.06]">
                {scheduleSlots.map((slot) => (
                  <div key={slot.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F5F3FF] truncate">
                        {slot.subjectCode} · {slot.subjectName}
                      </p>
                      <p className="text-[11px] text-[#A6A1B5] truncate">
                        {slot.room} · {slot.facultyName}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-xs text-[#67E8F9] shrink-0">
                      {slot.startTime}
                    </span>
                  </div>
                ))}
              </div>
            </AnalyticsCard>
          </div>

          <div className="lg:col-span-4">
            <AnalyticsCard
              title="My Campus Requests"
              subtitle="Live Signal-to-Act tracking"
              actionLabel="Campus Desk"
              onAction={() => onNavigate('campus-desk')}
            >
              {myRequests.length === 0 ? (
                <p className="text-xs text-[#A6A1B5] py-4">No requests submitted yet.</p>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {myRequests.slice(0, 3).map((req) => (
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
              )}
            </AnalyticsCard>
          </div>

          <div className="lg:col-span-4">
            <AnalyticsCard
              title="Recent Announcements"
              subtitle="Sample campus notices"
              actionLabel="Campus Connect"
              onAction={() => onNavigate('campus-connect')}
            >
              <div className="divide-y divide-white/[0.06]">
                {studentAnnouncements.slice(0, 3).map((ann) => (
                  <div key={ann.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-2 text-[11px] text-[#A6A1B5]">
                      <Megaphone className="h-3 w-3 text-[#A78BFA]" aria-hidden="true" />
                      <span className={ann.priority === 'Urgent' ? 'text-rose-300 font-medium' : 'text-[#C4B5FD]'}>
                        {ann.priority}
                      </span>
                      <span>·</span>
                      <span>{ann.category}</span>
                    </div>
                    <p className="text-xs font-semibold text-[#F5F3FF] mt-1 truncate">{ann.title}</p>
                    <p className="text-[11px] text-[#A6A1B5] mt-0.5 line-clamp-1">{ann.content}</p>
                  </div>
                ))}
              </div>
              {belowSubjects.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-xs text-amber-300">
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>{belowSubjects[0].subject.code} at {belowSubjects[0].percentage}%</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('attendance')}
                    className="underline hover:text-amber-200"
                  >
                    Plan recovery
                  </button>
                </div>
              )}
            </AnalyticsCard>
          </div>
        </>
      }
    />
  );
}

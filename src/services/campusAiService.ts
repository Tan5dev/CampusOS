import { CampusDatabase, User } from '../types/campus';
import {
  calculateAttendanceSummary,
  calculateRequiredConsecutiveClasses,
  getAllStudentsAttendanceOverview,
  getStudentSubjectAttendance,
} from './academicCalculator';
import { computeIntelligenceAnalytics } from './intelligenceEngine';
import { canAccessRequest } from './permissions';

export interface CampusAiResponse {
  answer: string;
  highlights?: { label: string; value: string }[];
  suggestedFollowUps?: string[];
  dataScopeNote: string;
}

export function getSuggestedPromptsForRole(role: User['role']): string[] {
  if (role === 'student') {
    return [
      'What assignments are due this week?',
      'What is my attendance percentage?',
      'Show my pending campus requests.',
      'What events are coming up?',
    ];
  }
  if (role === 'faculty') {
    return [
      'Which students have attendance below 75%?',
      'Show my upcoming assignments.',
      'Which campus requests are assigned to me?',
      'What classes do I have in the timetable?',
    ];
  }
  return [
    'Which department has the most pending requests?',
    'Show all critical campus issues.',
    'What are the most common campus problems?',
    'Which requests are overdue?',
  ];
}

export function queryCampusAi(query: string, db: CampusDatabase, user: User): CampusAiResponse {
  const q = query.trim().toLowerCase();
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];

  if (!q) {
    return {
      answer: 'Ask me a question about attendance, assignments, campus requests, departments, timetables, or upcoming events.',
      suggestedFollowUps: getSuggestedPromptsForRole(user.role),
      dataScopeNote: `Scoped to ${user.role} workspace (${user.name}).`,
    };
  }

  // 1. STUDENT INTENTS
  if (user.role === 'student') {
    const studentId = user.linkedStudentId ?? 'stu-01';
    const student = db.students.find((s) => s.id === studentId);

    if (q.includes('attendance') || q.includes('absent') || q.includes('present') || q.includes('75%')) {
      const records = db.attendance.filter((a) => a.studentId === studentId);
      const overall = calculateAttendanceSummary(records);
      const bySubject = getStudentSubjectAttendance(studentId, db.subjects, db.attendance);
      const threshold = db.config.attendanceThreshold / 100;
      const belowList = bySubject.filter((s) => s.percentage < db.config.attendanceThreshold);

      const subjectLines = bySubject
        .map((s) => {
          const recov = calculateRequiredConsecutiveClasses(s.attended, s.total, threshold);
          const extra =
            s.percentage < db.config.attendanceThreshold && recov.feasible
              ? ` (need ${recov.requiredClasses} consecutive classes for ${db.config.attendanceThreshold}%)`
              : '';
          return `• ${s.subject.code} ${s.subject.name}: ${s.percentage}% (${s.attended}/${s.total})${extra}`;
        })
        .join('\n');

      return {
        answer: `${student?.name ?? user.name}, your overall attendance across ${bySubject.length} subjects is ${overall.percentage}% (${overall.attended}/${overall.total} sessions).${
          belowList.length > 0
            ? ` You are currently below the ${db.config.attendanceThreshold}% threshold in ${belowList.length} subject(s).`
            : ` All subjects meet the ${db.config.attendanceThreshold}% requirement.`
        }\n\n${subjectLines}`,
        highlights: [
          { label: 'Overall Attendance', value: `${overall.percentage}%` },
          { label: 'Sessions Attended', value: `${overall.attended}/${overall.total}` },
          { label: 'Below Threshold', value: `${belowList.length} subject(s)` },
        ],
        suggestedFollowUps: ['What assignments are due this week?', 'When is my next exam?'],
        dataScopeNote: 'Computed live from your recorded subject attendance.',
      };
    }

    if (q.includes('assignment') || q.includes('due') || q.includes('homework') || q.includes('submission')) {
      const weekEnd = new Date(now.getTime() + 7 * 86400000).toISOString().split('T')[0];
      const studentAssignments = db.assignments.map((a) => ({
        ...a,
        myStatus: a.statusByStudent[studentId] ?? 'Pending',
      }));

      const dueThisWeek = studentAssignments
        .filter((a) => a.dueDate >= todayStr && a.dueDate <= weekEnd && a.myStatus === 'Pending')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

      const overdue = studentAssignments.filter(
        (a) => (a.dueDate < todayStr && a.myStatus === 'Pending') || a.myStatus === 'Overdue'
      );

      if (q.includes('overdue')) {
        return {
          answer:
            overdue.length > 0
              ? `You have ${overdue.length} overdue assignment(s):\n${overdue
                  .map((a) => `• ${a.subjectCode} — ${a.title} (Due ${a.dueDate})`)
                  .join('\n')}`
              : 'You have 0 overdue assignments.',
          highlights: [{ label: 'Overdue', value: String(overdue.length) }],
          dataScopeNote: 'Filtered to your student assignment statuses.',
        };
      }

      return {
        answer:
          dueThisWeek.length > 0
            ? `You have ${dueThisWeek.length} pending assignment(s) due within the next 7 days:\n${dueThisWeek
                .map((a) => `• ${a.subjectCode} — ${a.title} (Due ${a.dueDate} · ${a.maxMarks} marks)`)
                .join('\n')}${
                overdue.length > 0 ? `\n\nNote: You also have ${overdue.length} overdue item(s).` : ''
              }`
            : `No pending assignments due in the next 7 days.${
                overdue.length > 0 ? ` However, ${overdue.length} earlier assignment(s) are overdue.` : ''
              }`,
        highlights: [
          { label: 'Due This Week', value: String(dueThisWeek.length) },
          { label: 'Overdue', value: String(overdue.length) },
        ],
        suggestedFollowUps: ['Show my pending campus requests.', 'What events are coming up?'],
        dataScopeNote: 'Derived from your active Semester 5 assignments.',
      };
    }

    if (q.includes('request') || q.includes('issue') || q.includes('ticket') || q.includes('complaint')) {
      const myRequests = db.requests.filter((r) => canAccessRequest(user, r));
      const pending = myRequests.filter((r) => r.status !== 'Resolved');

      return {
        answer:
          pending.length > 0
            ? `You have ${pending.length} active campus request(s) (${myRequests.length} total submitted):\n${pending
                .map((r) => `• ${r.id}: ${r.title} — Status: ${r.status} · Priority: ${r.priorityScore}/100 (${r.priorityLevel})`)
                .join('\n')}`
            : `All ${myRequests.length} of your submitted campus requests are resolved.`,
        highlights: [
          { label: 'Active Requests', value: String(pending.length) },
          { label: 'Total Submitted', value: String(myRequests.length) },
        ],
        dataScopeNote: 'Scoped strictly to requests submitted by your student account.',
      };
    }

    if (q.includes('exam') || q.includes('timetable') || q.includes('class') || q.includes('schedule')) {
      const upcomingExams = [...db.exams].sort((a, b) => a.date.localeCompare(b.date));
      const dayName = now.toLocaleDateString('en-US', { weekday: 'long' });
      const todaySlots = db.timetable.filter((t) => t.day === dayName);

      if (q.includes('exam')) {
        return {
          answer: `There are ${upcomingExams.length} scheduled examinations:\n${upcomingExams
            .slice(0, 5)
            .map((e) => `• ${e.date} (${e.startTime}–${e.endTime}) · ${e.subjectCode} ${e.subjectName} — ${e.examType} at ${e.venue}`)
            .join('\n')}`,
          highlights: [{ label: 'Scheduled Exams', value: String(upcomingExams.length) }],
          dataScopeNote: 'From current Semester 5 examination schedule.',
        };
      }

      return {
        answer:
          todaySlots.length > 0
            ? `Today (${dayName}) you have ${todaySlots.length} scheduled session(s):\n${todaySlots
                .map((s) => `• ${s.startTime}–${s.endTime}: ${s.subjectCode} ${s.subjectName} (${s.type}) · ${s.room}`)
                .join('\n')}`
            : `No classes scheduled for today (${dayName}). Next scheduled classes resume Monday.`,
        highlights: [{ label: `${dayName} Classes`, value: String(todaySlots.length) }],
        dataScopeNote: 'From your Semester 5 timetable.',
      };
    }
  }

  // 2. FACULTY INTENTS
  if (user.role === 'faculty') {
    const facultyId = user.linkedFacultyId ?? 'fac-01';

    if (q.includes('below') || q.includes('low attendance') || q.includes('75%') || q.includes('at-risk') || q.includes('student')) {
      const overview = getAllStudentsAttendanceOverview(
        db.students,
        db.attendance,
        db.config.attendanceThreshold
      );
      const below = overview.filter((o) => o.belowThreshold).sort((a, b) => a.percentage - b.percentage);

      return {
        answer:
          below.length > 0
            ? `${below.length} out of ${db.students.length} students are currently below the ${db.config.attendanceThreshold}% attendance threshold:\n${below
                .map((b) => `• ${b.student.rollNumber} ${b.student.name}: ${b.percentage}% (${b.attended}/${b.total} sessions)`)
                .join('\n')}`
            : `All ${db.students.length} students currently meet the ${db.config.attendanceThreshold}% attendance threshold.`,
        highlights: [
          { label: 'Below Threshold', value: `${below.length} students` },
          { label: 'Threshold', value: `${db.config.attendanceThreshold}%` },
        ],
        suggestedFollowUps: ['Show my upcoming assignments.', 'Which campus requests are assigned to me?'],
        dataScopeNote: 'Calculated from live student attendance records.',
      };
    }

    if (q.includes('assignment')) {
      const myAssignments = db.assignments
        .filter((a) => a.facultyId === facultyId)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      const upcoming = myAssignments.filter((a) => a.dueDate >= todayStr);

      return {
        answer:
          upcoming.length > 0
            ? `You have ${upcoming.length} upcoming assignment(s) (${myAssignments.length} total published):\n${upcoming
                .map((a) => {
                  const submittedCount = Object.values(a.statusByStudent).filter(
                    (s) => s === 'Submitted' || s === 'Evaluated'
                  ).length;
                  return `• ${a.subjectCode} — ${a.title} (Due ${a.dueDate}) · ${submittedCount}/${db.students.length} submitted`;
                })
                .join('\n')}`
            : `You have ${myAssignments.length} published assignment(s), with 0 upcoming deadlines.`,
        highlights: [
          { label: 'Upcoming', value: String(upcoming.length) },
          { label: 'Total Published', value: String(myAssignments.length) },
        ],
        dataScopeNote: `Scoped to assignments authored by ${user.name}.`,
      };
    }

    if (q.includes('request') || q.includes('issue') || q.includes('assigned')) {
      const accessible = db.requests.filter((r) => canAccessRequest(user, r));
      const open = accessible.filter((r) => r.status !== 'Resolved').sort((a, b) => b.priorityScore - a.priorityScore);

      return {
        answer:
          open.length > 0
            ? `There are ${open.length} active campus request(s) within your faculty/department scope:\n${open
                .map((r) => `• ${r.id}: ${r.title} (${r.status}) — Score ${r.priorityScore}/100 (${r.priorityLevel})`)
                .join('\n')}`
            : 'There are currently 0 open campus requests assigned to your scope.',
        highlights: [
          { label: 'Open in Scope', value: String(open.length) },
          { label: 'Total Accessible', value: String(accessible.length) },
        ],
        dataScopeNote: 'Authorized faculty request scope.',
      };
    }

    if (q.includes('class') || q.includes('timetable') || q.includes('schedule')) {
      const mySlots = db.timetable.filter((t) => t.facultyId === facultyId);
      return {
        answer:
          mySlots.length > 0
            ? `Your weekly teaching schedule includes ${mySlots.length} session(s):\n${mySlots
                .map((s) => `• ${s.day} ${s.startTime}–${s.endTime}: ${s.subjectCode} ${s.subjectName} (${s.type}) at ${s.room}`)
                .join('\n')}`
            : 'No weekly timetable slots assigned.',
        highlights: [{ label: 'Weekly Sessions', value: String(mySlots.length) }],
        dataScopeNote: `Filtered to ${user.name}'s teaching timetable.`,
      };
    }
  }

  // 3. ADMIN / CROSS-ROLE ANALYTICS & EVENTS INTENTS
  if (q.includes('event') || q.includes('hackathon') || q.includes('workshop') || q.includes('club')) {
    const upcomingEvents = [...db.events].sort((a, b) => a.date.localeCompare(b.date));
    return {
      answer: `There are ${upcomingEvents.length} upcoming campus events (demo data):\n${upcomingEvents
        .map((e) => `• ${e.date} (${e.time}) · ${e.title} [${e.category}] — ${e.venue} (${e.registeredCount}/${e.capacity} registered)`)
        .join('\n')}`,
      highlights: [{ label: 'Upcoming Events', value: String(upcomingEvents.length) }],
      dataScopeNote: 'Retrieved from Campus Connect sample events.',
    };
  }

  if (q.includes('announcement') || q.includes('notice')) {
    return {
      answer: `Latest campus announcements (${db.announcements.length} total):\n${db.announcements
        .slice(0, 4)
        .map((a) => `• [${a.priority}] ${a.title} — by ${a.authorName} (${a.targetAudience})`)
        .join('\n')}`,
      highlights: [{ label: 'Announcements', value: String(db.announcements.length) }],
      dataScopeNote: 'Retrieved from Campus Connect announcements.',
    };
  }

  if (user.role === 'admin' || q.includes('department') || q.includes('critical') || q.includes('overdue') || q.includes('common')) {
    if (user.role !== 'admin') {
      return {
        answer:
          'Campus-wide department workload, critical issue triage, and overdue SLA analytics are restricted to the Administration workspace. Switch to the Admin role in the Demo Mode switcher to inspect full campus analytics.',
        dataScopeNote: 'Enforced by centralized role permissions.',
      };
    }

    const analytics = computeIntelligenceAnalytics(db.requests, db.departments, db.config.overdueHoursThreshold);

    if (q.includes('department') || q.includes('workload')) {
      const top = analytics.departmentWorkload[0];
      return {
        answer: `${top.departmentName} currently carries the highest pending workload with ${top.openCount} open request(s) (${top.criticalCount} Critical/High).\n\nFull Department Breakdown:\n${analytics.departmentWorkload
          .map((d) => `• ${d.departmentName}: ${d.openCount} open · ${d.resolvedCount} resolved · Avg Score ${d.avgPriority}/100`)
          .join('\n')}`,
        highlights: [
          { label: 'Highest Load Dept', value: top.departmentName },
          { label: 'Open Requests', value: String(top.openCount) },
        ],
        suggestedFollowUps: ['Show all critical campus issues.', 'Which requests are overdue?'],
        dataScopeNote: 'Aggregated across all 6 campus service departments.',
      };
    }

    if (q.includes('critical')) {
      const critical = db.requests
        .filter((r) => r.status !== 'Resolved' && (r.priorityLevel === 'Critical' || r.priorityScore >= 80))
        .sort((a, b) => b.priorityScore - a.priorityScore);
      const high = db.requests
        .filter((r) => r.status !== 'Resolved' && r.priorityLevel === 'High')
        .sort((a, b) => b.priorityScore - a.priorityScore);

      return {
        answer:
          critical.length > 0
            ? `Active Critical requests (${critical.length}):\n${critical
                .map((r) => `• ${r.id}: ${r.title} at ${r.location} — Score ${r.priorityScore}/100 (${r.status})`)
                .join('\n')}${
                high.length > 0
                  ? `\n\nHigh-priority active requests (${high.length}):\n${high
                      .slice(0, 4)
                      .map((r) => `• ${r.id}: ${r.title} — Score ${r.priorityScore}/100 (${r.status})`)
                      .join('\n')}`
                  : ''
              }`
            : `There are 0 active Critical requests right now, and ${high.length} High-priority request(s).`,
        highlights: [
          { label: 'Critical Active', value: String(critical.length) },
          { label: 'High Priority Active', value: String(high.length) },
        ],
        dataScopeNote: 'Evaluated live via Campus Intelligence Engine.',
      };
    }

    if (q.includes('overdue') || q.includes('sla') || q.includes('delay')) {
      return {
        answer:
          analytics.overdueRequests.length > 0
            ? `${analytics.overdueRequests.length} open request(s) exceed the ${db.config.overdueHoursThreshold}-hour SLA threshold:\n${analytics.overdueRequests
                .map((r) => {
                  const hrs = Math.round((Date.now() - new Date(r.createdAt).getTime()) / 3600000);
                  return `• ${r.id}: ${r.title} — ${hrs}h open · ${r.status} · Score ${r.priorityScore}/100`;
                })
                .join('\n')}`
            : `0 open requests currently exceed the ${db.config.overdueHoursThreshold}-hour SLA threshold.`,
        highlights: [
          { label: 'Overdue Requests', value: String(analytics.overdueRequests.length) },
          { label: 'SLA Threshold', value: `${db.config.overdueHoursThreshold}h` },
        ],
        dataScopeNote: 'Computed from live request creation timestamps.',
      };
    }

    if (q.includes('common') || q.includes('recurring') || q.includes('problem') || q.includes('category')) {
      return {
        answer: `Most reported request categories:\n${analytics.topCategories
          .slice(0, 5)
          .map((c) => `• ${c.category}: ${c.count} total (${c.openCount} open)`)
          .join('\n')}\n\nRecurring location-category clusters:\n${
          analytics.recurringClusters.length > 0
            ? analytics.recurringClusters
                .map((cl) => `• ${cl.label}: ${cl.count} requests (${cl.openCount} active)`)
                .join('\n')
            : '• No multi-ticket location clusters detected.'
        }`,
        highlights: [
          { label: 'Top Category', value: analytics.topCategories[0]?.category ?? 'N/A' },
          { label: 'Recurring Clusters', value: String(analytics.recurringClusters.length) },
        ],
        dataScopeNote: 'Learned from all historical and active campus signals.',
      };
    }
  }

  return {
    answer: `I couldn't match "${query}" to a supported query in your ${user.role} workspace. Try asking one of the role-specific questions below, which query live attendance, assignments, campus requests, departments, and events.`,
    suggestedFollowUps: getSuggestedPromptsForRole(user.role),
    dataScopeNote: `Deterministic query engine · ${user.role} permissions enforced.`,
  };
}

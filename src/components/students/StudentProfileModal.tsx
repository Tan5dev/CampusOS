import React, { useMemo } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Inbox,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { CampusDatabase, Student } from '../../types/campus';
import {
  calculateAttendanceSummary,
  calculateRequiredConsecutiveClasses,
  getStudentSubjectAttendance,
} from '../../services/academicCalculator';
import { PriorityBadge, StatusBadge } from '../ui/StatusIndicators';

interface StudentProfileModalProps {
  student: Student | null;
  db: CampusDatabase;
  onClose: () => void;
  onEdit: (student: Student) => void;
}

export function StudentProfileModal({
  student,
  db,
  onClose,
  onEdit,
}: StudentProfileModalProps) {
  const attendanceData = useMemo(() => {
    if (!student) return null;
    const records = db.attendance.filter((a) => a.studentId === student.id);
    const overall = calculateAttendanceSummary(records);
    const bySubject = getStudentSubjectAttendance(student.id, db.subjects, db.attendance);
    const targetAdvice = calculateRequiredConsecutiveClasses(
      overall.attended,
      overall.total,
      db.config.attendanceThreshold / 100
    );
    return { overall, bySubject, targetAdvice };
  }, [student, db.attendance, db.subjects, db.config.attendanceThreshold]);

  const studentAssignments = useMemo(() => {
    if (!student) return [];
    return db.assignments.map((a) => ({
      ...a,
      studentStatus: a.statusByStudent[student.id] ?? 'Pending',
    }));
  }, [student, db.assignments]);

  const studentRequests = useMemo(() => {
    if (!student) return [];
    return db.requests.filter(
      (r) =>
        r.requesterId === student.id ||
        (student.userId && r.requesterUserId === student.userId)
    );
  }, [student, db.requests]);

  if (!student || !attendanceData) return null;

  const completedAssignments = studentAssignments.filter(
    (a) => a.studentStatus === 'Submitted' || a.studentStatus === 'Evaluated'
  ).length;
  const belowThreshold = attendanceData.overall.percentage < db.config.attendanceThreshold;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Student Profile: ${student.name}`}
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl border border-white/[0.08] bg-[#201E2C] shadow-2xl shadow-black/60 overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] bg-[#181622] px-6 py-5 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8B5CF6]/35 to-[#67E8F9]/20 border border-[#A78BFA]/40 text-base font-bold text-[#F5F3FF]">
              {student.name
                .split(/\s+/)
                .slice(0, 2)
                .map((n) => n[0])
                .join('')
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-[#F5F3FF] truncate">{student.name}</h2>
                <span className="rounded-lg border border-[#A78BFA]/30 bg-[#8B5CF6]/15 px-2 py-0.5 font-mono text-xs text-[#C4B5FD]">
                  {student.studentId || student.rollNumber}
                </span>
                <span
                  className={`rounded-lg px-2 py-0.5 text-xs font-medium border ${
                    (student.enrollmentStatus ?? 'Active') === 'Active'
                      ? 'border-emerald-400/30 bg-emerald-400/15 text-emerald-200'
                      : 'border-amber-400/30 bg-amber-400/15 text-amber-200'
                  }`}
                >
                  {student.enrollmentStatus ?? 'Active'}
                </span>
              </div>
              <p className="text-xs text-[#A6A1B5] mt-1">
                {student.department} · {student.course || 'Undergraduate Program'} · Year{' '}
                {student.academicYear ?? Math.ceil(student.semester / 2)} · Sem {student.semester} ·
                Div {student.division || student.section}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(student)}
              className="rounded-xl border border-white/[0.08] bg-[#292638] px-3 py-1.5 text-xs font-medium text-[#F5F3FF] hover:border-[#A78BFA]/40 transition-colors"
            >
              Edit Profile
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close student profile"
              className="rounded-xl p-1.5 text-[#A6A1B5] hover:bg-[#292638] hover:text-[#F5F3FF]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Top Personal & Academic Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-2xl border border-white/[0.08] bg-[#17161F] p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C4B5FD] flex items-center gap-2">
                <UserIcon className="h-3.5 w-3.5 text-[#A78BFA]" />
                <span>Personal Information</span>
              </h3>
              <dl className="grid grid-cols-2 gap-y-2.5 gap-x-3 text-xs">
                <div>
                  <dt className="text-[#A6A1B5]">Email</dt>
                  <dd className="text-[#F5F3FF] mt-0.5 flex items-center gap-1.5 truncate">
                    <Mail className="h-3 w-3 text-[#A78BFA] shrink-0" />
                    <span className="truncate">{student.email}</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-[#A6A1B5]">Phone</dt>
                  <dd className="text-[#F5F3FF] mt-0.5 flex items-center gap-1.5 font-mono">
                    <Phone className="h-3 w-3 text-[#A78BFA] shrink-0" />
                    <span>{student.phone || 'Not provided'}</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-[#A6A1B5]">Admission Date</dt>
                  <dd className="text-[#F5F3FF] mt-0.5 flex items-center gap-1.5 font-mono">
                    <Calendar className="h-3 w-3 text-[#A78BFA] shrink-0" />
                    <span>{student.admissionDate || 'N/A'}</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-[#A6A1B5]">Residence / Block</dt>
                  <dd className="text-[#F5F3FF] mt-0.5 flex items-center gap-1.5 truncate">
                    <MapPin className="h-3 w-3 text-[#A78BFA] shrink-0" />
                    <span className="truncate">{student.hostelBlock || 'Day Scholar'}</span>
                  </dd>
                </div>
                <div className="col-span-2 pt-1 border-t border-white/[0.06] flex items-center gap-1.5 text-[11px] text-[#A6A1B5]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#67E8F9]" />
                  <span>
                    Auth Account:{' '}
                    <strong className="text-[#F5F3FF]">
                      {student.userId ? 'Linked & Verified' : 'Directory Record Only'}
                    </strong>
                  </span>
                </div>
              </dl>
            </section>

            <section className="rounded-2xl border border-white/[0.08] bg-[#17161F] p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C4B5FD] flex items-center gap-2">
                <Award className="h-3.5 w-3.5 text-[#67E8F9]" />
                <span>Academic Performance</span>
              </h3>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-white/[0.06] bg-[#201E2C] p-3">
                  <p className="text-[11px] text-[#A6A1B5]">CGPA</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-[#F5F3FF] mt-0.5">
                    {student.cgpa.toFixed(2)}
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-[#201E2C] p-3">
                  <p className="text-[11px] text-[#A6A1B5]">Attendance</p>
                  <p
                    className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                      belowThreshold ? 'text-amber-300' : 'text-[#67E8F9]'
                    }`}
                  >
                    {attendanceData.overall.percentage}%
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-[#201E2C] p-3">
                  <p className="text-[11px] text-[#A6A1B5]">Assignments</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-emerald-300 mt-0.5">
                    {completedAssignments}/{studentAssignments.length}
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#A6A1B5] leading-relaxed">
                {attendanceData.targetAdvice.message}
              </p>
            </section>
          </div>

          {/* Subject-wise Attendance */}
          <section className="rounded-2xl border border-white/[0.08] bg-[#17161F] p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C4B5FD] flex items-center gap-2">
              <BookOpen className="h-3.5 w-3.5 text-[#A78BFA]" />
              <span>Subject Attendance Breakdown</span>
            </h3>
            {attendanceData.bySubject.length === 0 ? (
              <p className="text-xs text-[#A6A1B5]">No subjects recorded yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {attendanceData.bySubject.map((item) => (
                  <div
                    key={item.subject.id}
                    className="rounded-xl border border-white/[0.06] bg-[#201E2C] p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#F5F3FF] truncate">
                        {item.subject.code} · {item.subject.name}
                      </span>
                      <span
                        className={`font-mono tabular-nums font-semibold ${
                          item.percentage < db.config.attendanceThreshold
                            ? 'text-amber-300'
                            : 'text-[#67E8F9]'
                        }`}
                      >
                        {item.percentage}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#17161F] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          item.percentage < db.config.attendanceThreshold
                            ? 'bg-amber-400'
                            : 'bg-gradient-to-r from-[#8B5CF6] to-[#67E8F9]'
                        }`}
                        style={{ width: `${Math.min(100, item.percentage)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[#A6A1B5] font-mono tabular-nums">
                      {item.attended}/{item.total} sessions attended
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Assignments & Campus Requests */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-2xl border border-white/[0.08] bg-[#17161F] p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C4B5FD] flex items-center gap-2">
                <ClipboardList className="h-3.5 w-3.5 text-[#A78BFA]" />
                <span>Assignments ({studentAssignments.length})</span>
              </h3>
              {studentAssignments.length === 0 ? (
                <p className="text-xs text-[#A6A1B5]">No assignments published yet.</p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {studentAssignments.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#201E2C] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#F5F3FF] truncate">{a.title}</p>
                        <p className="text-[11px] text-[#A6A1B5]">
                          {a.subjectCode} · Due {a.dueDate}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium shrink-0 ${
                          a.studentStatus === 'Submitted' || a.studentStatus === 'Evaluated'
                            ? 'bg-emerald-400/15 text-emerald-300'
                            : 'bg-amber-400/15 text-amber-200'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {a.studentStatus}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-white/[0.08] bg-[#17161F] p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C4B5FD] flex items-center gap-2">
                <Inbox className="h-3.5 w-3.5 text-[#67E8F9]" />
                <span>Campus Desk Requests ({studentRequests.length})</span>
              </h3>
              {studentRequests.length === 0 ? (
                <p className="text-xs text-[#A6A1B5]">No campus requests submitted by this student.</p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {studentRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-xl border border-white/[0.06] bg-[#201E2C] p-3 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[#A78BFA]">{req.id}</span>
                        <div className="flex items-center gap-1.5">
                          <PriorityBadge level={req.priorityLevel} score={req.priorityScore} />
                          <StatusBadge status={req.status} />
                        </div>
                      </div>
                      <p className="font-medium text-[#F5F3FF] truncate">{req.title}</p>
                      <p className="text-[11px] text-[#A6A1B5]">{req.location}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

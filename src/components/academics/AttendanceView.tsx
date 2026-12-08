import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CalendarCheck,
  Check,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AttendanceStatus, CampusDatabase, User } from '../../types/campus';
import {
  calculateAttendanceSummary,
  calculateRequiredConsecutiveClasses,
  getAllStudentsAttendanceOverview,
  getAttendanceTrendByDate,
  getStudentSubjectAttendance,
} from '../../services/academicCalculator';
import { hasPermission } from '../../services/permissions';

interface AttendanceViewProps {
  db: CampusDatabase;
  user: User;
  onSaveAttendance: (
    subjectId: string,
    date: string,
    entries: { studentId: string; status: AttendanceStatus }[]
  ) => void;
}

export function AttendanceView({ db, user, onSaveAttendance }: AttendanceViewProps) {
  const canMark = hasPermission(user, 'attendance:mark');
  const studentId = user.linkedStudentId ?? 'stu-01';

  const [targetPercent, setTargetPercent] = useState<number>(db.config.attendanceThreshold);
  const [calcSubjectId, setCalcSubjectId] = useState<string>('overall');

  const facultySubjects = useMemo(() => {
    if (user.role === 'faculty' && user.linkedFacultyId) {
      const own = db.subjects.filter((s) => s.facultyId === user.linkedFacultyId);
      return own.length > 0 ? own : db.subjects;
    }
    return db.subjects;
  }, [db.subjects, user]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(facultySubjects[0]?.id ?? 'sub-ds');
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [draftStatus, setDraftStatus] = useState<Record<string, AttendanceStatus>>({});

  const effectiveRosterStatus = useMemo(() => {
    const map: Record<string, AttendanceStatus> = {};
    db.students.forEach((stu) => {
      const existing = db.attendance.find(
        (a) => a.studentId === stu.id && a.subjectId === selectedSubjectId && a.date === selectedDate
      );
      map[stu.id] = draftStatus[stu.id] ?? existing?.status ?? 'Present';
    });
    return map;
  }, [db.students, db.attendance, selectedSubjectId, selectedDate, draftStatus]);

  const handleToggleStudent = (stuId: string, status: AttendanceStatus) => {
    setDraftStatus((prev) => ({ ...prev, [stuId]: status }));
  };

  const handleSaveRegister = () => {
    const entries = db.students.map((stu) => ({
      studentId: stu.id,
      status: effectiveRosterStatus[stu.id] ?? 'Present',
    }));
    onSaveAttendance(selectedSubjectId, selectedDate, entries);
    setDraftStatus({});
  };

  const myRecords = db.attendance.filter((a) => a.studentId === studentId);
  const myOverall = calculateAttendanceSummary(myRecords);
  const myBySubject = getStudentSubjectAttendance(studentId, db.subjects, db.attendance);
  const myTrend = getAttendanceTrendByDate(db.attendance, user.role === 'student' ? studentId : undefined);

  const calcStats = useMemo(() => {
    if (calcSubjectId === 'overall') {
      return { label: 'Overall Attendance', attended: myOverall.attended, total: myOverall.total };
    }
    const found = myBySubject.find((s) => s.subject.id === calcSubjectId);
    return {
      label: found ? `${found.subject.code} ${found.subject.name}` : 'Selected Subject',
      attended: found?.attended ?? 0,
      total: found?.total ?? 0,
    };
  }, [calcSubjectId, myOverall, myBySubject]);

  const targetResult = calculateRequiredConsecutiveClasses(
    calcStats.attended,
    calcStats.total,
    targetPercent / 100
  );

  const allStudentsOverview = getAllStudentsAttendanceOverview(
    db.students,
    db.attendance,
    db.config.attendanceThreshold
  ).sort((a, b) => a.percentage - b.percentage);

  if (user.role === 'student') {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs text-[#A6A1B5]">
            Academic Attendance · Sample Academic Records · Threshold {db.config.attendanceThreshold}%
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F5F3FF]">
            My Attendance &amp; Recovery Planner
          </h1>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 lg:col-span-7">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#F5F3FF] flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
                  <span>Attendance Trend</span>
                </h2>
                <p className="text-xs text-[#A6A1B5] mt-0.5">
                  Overall: <span className="font-mono font-semibold text-[#F5F3FF]">{myOverall.percentage}%</span> ({myOverall.attended}/{myOverall.total} classes)
                </p>
              </div>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={myTrend} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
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
                  <ReferenceLine
                    y={db.config.attendanceThreshold}
                    stroke="#67E8F9"
                    strokeDasharray="4 4"
                    label={{ value: `${db.config.attendanceThreshold}% min`, fill: '#67E8F9', fontSize: 10 }}
                  />
                  <Line type="monotone" dataKey="percentage" name="Daily %" stroke="#A78BFA" strokeWidth={2} dot={{ r: 3, fill: '#A78BFA' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 lg:col-span-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#F5F3FF] flex items-center gap-2">
                <Calculator className="h-4 w-4 text-[#67E8F9]" aria-hidden="true" />
                <span>Attendance Target Calculator</span>
              </h2>
              <p className="text-xs text-[#A6A1B5] mt-0.5">
                Calculates consecutive classes needed to hit your target percentage.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#A6A1B5] mb-1">Scope / Subject</label>
                <select
                  value={calcSubjectId}
                  onChange={(e) => setCalcSubjectId(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                >
                  <option value="overall">Overall Attendance ({myOverall.percentage}%)</option>
                  {myBySubject.map((s) => (
                    <option key={s.subject.id} value={s.subject.id}>
                      {s.subject.code} {s.subject.name} ({s.percentage}%)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <label className="text-[#A6A1B5]">Target Percentage</label>
                  <span className="font-mono font-semibold text-[#C4B5FD]">{targetPercent}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={95}
                  step={1}
                  value={targetPercent}
                  onChange={(e) => setTargetPercent(Number(e.target.value))}
                  className="w-full accent-[#8B5CF6]"
                />
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#17161F] p-4 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-[#A6A1B5]">{calcStats.label}</span>
                <span className="font-mono text-xs text-[#F5F3FF]">
                  {calcStats.attended}/{calcStats.total} attended
                </span>
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#C4B5FD]">
                {targetResult.alreadyMet
                  ? 'Target Met'
                  : targetResult.feasible
                  ? `+${targetResult.requiredClasses} classes`
                  : 'Infeasible'}
              </p>
              <p className="text-xs text-[#A6A1B5]">{targetResult.message}</p>
            </div>
          </section>
        </div>

        <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] overflow-hidden">
          <div className="p-5 border-b border-white/[0.08]">
            <h2 className="text-base font-semibold text-[#F5F3FF]">Subject-Wise Attendance Breakdown</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-[#A6A1B5] bg-[#12121A]/70">
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Faculty</th>
                  <th className="py-3 px-4 text-right">Attended / Total</th>
                  <th className="py-3 px-4 text-right">Percentage</th>
                  <th className="py-3 px-4">Recovery Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {myBySubject.map((item) => {
                  const below = item.percentage < db.config.attendanceThreshold;
                  const recovery = calculateRequiredConsecutiveClasses(
                    item.attended,
                    item.total,
                    db.config.attendanceThreshold / 100
                  );
                  return (
                    <tr key={item.subject.id} className="hover:bg-[#292638]/50">
                      <td className="py-3.5 px-4">
                        <p className="text-sm font-medium text-[#F5F3FF]">
                          {item.subject.code} · {item.subject.name}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#A6A1B5]">{item.subject.facultyName}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#F5F3FF]">
                        {item.attended} / {item.total}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-sm font-semibold">
                        <span className={below ? 'text-amber-300' : 'text-emerald-300'}>
                          {item.percentage}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        {below ? (
                          <span className="text-amber-300 flex items-center gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            <span>Attend {recovery.requiredClasses} consecutive classes</span>
                          </span>
                        ) : (
                          <span className="text-emerald-300">Above {db.config.attendanceThreshold}% threshold</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#A6A1B5]">
          Attendance Management · Sample Academic Records · Threshold {db.config.attendanceThreshold}%
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F5F3FF]">
          {canMark ? 'Class Attendance Register & Analytics' : 'Campus Attendance Overview'}
        </h1>
      </div>

      {canMark && (
        <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 space-y-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-xl">
              <div>
                <label className="block text-xs text-[#A6A1B5] mb-1">Course / Subject</label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => {
                    setSelectedSubjectId(e.target.value);
                    setDraftStatus({});
                  }}
                  className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                >
                  {facultySubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#A6A1B5] mb-1">Session Date</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setDraftStatus({});
                  }}
                  className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm font-mono text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const allPresent: Record<string, AttendanceStatus> = {};
                  db.students.forEach((s) => (allPresent[s.id] = 'Present'));
                  setDraftStatus(allPresent);
                }}
                className="rounded-xl border border-white/[0.1] bg-[#292638] px-3 py-2 text-xs font-medium text-[#F5F3FF] hover:border-[#A78BFA]/40 whitespace-nowrap"
              >
                Mark All Present
              </button>
              <button
                type="button"
                onClick={handleSaveRegister}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-sm font-semibold text-[#12121A] hover:brightness-110 transition-all whitespace-nowrap"
              >
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                <span>Save Attendance</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#12121A]/70 text-xs text-[#A6A1B5]">
                  <th className="py-2.5 px-4">Roll No.</th>
                  <th className="py-2.5 px-4">Student Name</th>
                  <th className="py-2.5 px-4 text-right">Overall %</th>
                  <th className="py-2.5 px-4 text-right">Session Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {db.students.map((stu) => {
                  const status = effectiveRosterStatus[stu.id];
                  const stuSummary = allStudentsOverview.find((x) => x.student.id === stu.id);
                  return (
                    <tr key={stu.id} className="hover:bg-[#292638]/50">
                      <td className="py-2.5 px-4 font-mono text-xs text-[#C4B5FD]">{stu.rollNumber}</td>
                      <td className="py-2.5 px-4 text-sm text-[#F5F3FF]">{stu.name}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                        <span className={stuSummary?.belowThreshold ? 'text-amber-300' : 'text-[#F5F3FF]'}>
                          {stuSummary?.percentage ?? 0}%
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center rounded-xl border border-white/[0.08] bg-[#17161F] p-0.5">
                          <button
                            type="button"
                            onClick={() => handleToggleStudent(stu.id, 'Present')}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                              status === 'Present'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'text-[#A6A1B5] hover:text-[#F5F3FF]'
                            }`}
                          >
                            <Check className="h-3 w-3" />
                            <span>Present</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStudent(stu.id, 'Absent')}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                              status === 'Absent'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'text-[#A6A1B5] hover:text-[#F5F3FF]'
                            }`}
                          >
                            <X className="h-3 w-3" />
                            <span>Absent</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-[#F5F3FF] mb-3">
            Class Attendance Trend
          </h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={myTrend} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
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
                <Line type="monotone" dataKey="percentage" name="Campus Avg %" stroke="#A78BFA" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-[#F5F3FF] mb-3">
            Threshold Compliance ({allStudentsOverview.filter((s) => s.belowThreshold).length} below {db.config.attendanceThreshold}%)
          </h2>
          <div className="max-h-60 overflow-y-auto divide-y divide-white/[0.06]">
            {allStudentsOverview.map((item) => {
              const rec = calculateRequiredConsecutiveClasses(
                item.attended,
                item.total,
                db.config.attendanceThreshold / 100
              );
              return (
                <div key={item.student.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F5F3FF] truncate">
                      {item.student.rollNumber} · {item.student.name}
                    </p>
                    <p className="text-xs text-[#A6A1B5]">
                      {item.belowThreshold ? `Needs +${rec.requiredClasses} classes` : 'Compliant'}
                    </p>
                  </div>
                  <span
                    className={`font-mono tabular-nums text-sm font-semibold ${
                      item.belowThreshold ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {item.percentage}%
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

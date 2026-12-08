import React, { useMemo, useState } from 'react';
import { Building2, Mail, Phone, Search, Users } from 'lucide-react';
import { CampusDatabase, User } from '../../types/campus';
import { computeIntelligenceAnalytics } from '../../services/intelligenceEngine';
import { getAllStudentsAttendanceOverview } from '../../services/academicCalculator';

export function DepartmentsView({
  db,
  onNavigateToDesk,
}: {
  db: CampusDatabase;
  onNavigateToDesk: () => void;
}) {
  const analytics = computeIntelligenceAnalytics(
    db.requests,
    db.departments,
    db.config.overdueHoursThreshold
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#A6A1B5]">
            Administration · {db.departments.length} Operational &amp; Academic Service Units
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#F5F3FF]">
            Campus Departments &amp; Workload
          </h1>
        </div>
        <button
          type="button"
          onClick={onNavigateToDesk}
          className="rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-sm font-semibold text-[#12121A] hover:brightness-110 transition-all self-start whitespace-nowrap shadow-md shadow-[#8B5CF6]/20"
        >
          Open Campus Desk
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {db.departments.map((dept) => {
          const load = analytics.departmentWorkload.find((w) => w.departmentId === dept.id);
          return (
            <div
              key={dept.id}
              className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 space-y-4 hover:border-[#A78BFA]/30 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-[#A78BFA]">{dept.code}</span>
                  <h2 className="text-base font-semibold text-[#F5F3FF] mt-0.5 flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-[#C4B5FD] shrink-0" />
                    <span>{dept.name}</span>
                  </h2>
                </div>
                <span className="font-mono tabular-nums text-xs text-[#A6A1B5]">
                  SLA {dept.slaHours}h
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/[0.08] bg-[#17161F] p-3 text-center">
                <div>
                  <p className="text-[11px] text-[#A6A1B5]">Open</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-[#67E8F9]">
                    {load?.openCount ?? 0}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#A6A1B5]">Resolved</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-emerald-300">
                    {load?.resolvedCount ?? 0}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#A6A1B5]">Avg Score</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-[#F5F3FF]">
                    {load?.avgPriority ?? 0}
                  </p>
                </div>
              </div>

              <div className="space-y-1 text-xs text-[#A6A1B5]">
                <p>
                  Head: <span className="font-medium text-[#F5F3FF]">{dept.headName}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>{dept.contactEmail}</span>
                </p>
                <p className="pt-1 text-[#A6A1B5]/80">
                  Categories: {dept.categoriesHandled.join(', ')}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PeopleView({ db, user }: { db: CampusDatabase; user: User }) {
  const [tab, setTab] = useState<'students' | 'faculty'>('students');
  const [search, setSearch] = useState('');
  const [onlyLowAttendance, setOnlyLowAttendance] = useState(false);

  const studentOverview = useMemo(
    () =>
      getAllStudentsAttendanceOverview(
        db.students,
        db.attendance,
        db.config.attendanceThreshold
      ),
    [db.students, db.attendance, db.config.attendanceThreshold]
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return studentOverview
      .filter((s) => (onlyLowAttendance ? s.belowThreshold : true))
      .filter((s) => {
        if (!q) return true;
        return (
          s.student.name.toLowerCase().includes(q) ||
          s.student.rollNumber.toLowerCase().includes(q) ||
          s.student.email.toLowerCase().includes(q)
        );
      });
  }, [studentOverview, onlyLowAttendance, search]);

  const filteredFaculty = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.faculty.filter((f) => {
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.specialization.toLowerCase().includes(q) ||
        f.employeeId.toLowerCase().includes(q)
      );
    });
  }, [db.faculty, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#A6A1B5]">
            Campus Directory · {db.students.length} Students · {db.faculty.length} Faculty (Demo Dataset)
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#F5F3FF]">
            {user.role === 'faculty' ? 'Student Academic Overview' : 'People Directory'}
          </h1>
        </div>

        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#201E2C] p-1 self-start">
          <button
            type="button"
            onClick={() => setTab('students')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'students'
                ? 'bg-[#8B5CF6] text-[#F5F3FF] font-semibold'
                : 'text-[#A6A1B5] hover:text-[#F5F3FF]'
            }`}
          >
            Students ({db.students.length})
          </button>
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => setTab('faculty')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'faculty'
                  ? 'bg-[#8B5CF6] text-[#F5F3FF] font-semibold'
                  : 'text-[#A6A1B5] hover:text-[#F5F3FF]'
              }`}
            >
              Faculty ({db.faculty.length})
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A6A1B5]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, roll number, or specialization..."
            className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] py-1.5 pl-9 pr-3 text-sm text-[#F5F3FF] placeholder:text-[#A6A1B5]/60 focus:border-[#A78BFA]/60 focus:outline-none"
          />
        </div>
        {tab === 'students' && (
          <button
            type="button"
            onClick={() => setOnlyLowAttendance((v) => !v)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              onlyLowAttendance
                ? 'border-amber-400/40 bg-amber-400/15 text-amber-200'
                : 'border-white/[0.08] bg-[#292638] text-[#A6A1B5] hover:text-[#F5F3FF]'
            }`}
          >
            Below {db.config.attendanceThreshold}% Attendance Only
          </button>
        )}
      </div>

      {tab === 'students' ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#181622] text-xs text-[#A6A1B5]">
                  <th className="py-3 px-4 font-medium">Roll No.</th>
                  <th className="py-3 px-4 font-medium">Student Name</th>
                  <th className="py-3 px-4 font-medium hidden md:table-cell">Residence / Block</th>
                  <th className="py-3 px-4 font-medium text-right">CGPA</th>
                  <th className="py-3 px-4 font-medium text-right">Attendance</th>
                  <th className="py-3 px-4 font-medium">Standing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredStudents.map((item) => (
                  <tr key={item.student.id} className="hover:bg-[#292638]/60 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs text-[#A78BFA]">
                      {item.student.rollNumber}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-sm font-medium text-[#F5F3FF]">{item.student.name}</p>
                      <p className="text-xs text-[#A6A1B5]">{item.student.email}</p>
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell text-xs text-[#A6A1B5]">
                      {item.student.hostelBlock}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#F5F3FF]">
                      {item.student.cgpa.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-sm font-semibold">
                      <span className={item.belowThreshold ? 'text-amber-300' : 'text-[#67E8F9]'}>
                        {item.percentage}%
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {item.belowThreshold ? (
                        <span className="text-amber-300 font-medium">At Risk</span>
                      ) : (
                        <span className="text-emerald-300">Good Standing</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredFaculty.map((fac) => (
            <div
              key={fac.id}
              className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 space-y-2 hover:border-[#A78BFA]/30 transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-[#A6A1B5]">
                <span className="font-mono text-[#A78BFA]">{fac.employeeId}</span>
                <span>{fac.officeLocation}</span>
              </div>
              <h2 className="text-base font-semibold text-[#F5F3FF] flex items-center gap-2">
                <Users className="h-4 w-4 text-[#C4B5FD] shrink-0" />
                <span>{fac.name}</span>
              </h2>
              <p className="text-xs text-[#F5F3FF]/90">
                {fac.designation} · {fac.department}
              </p>
              <p className="text-xs text-[#A6A1B5]">Specialization: {fac.specialization}</p>
              <p className="text-xs text-[#A6A1B5] flex items-center gap-1.5 pt-1">
                <Phone className="h-3.5 w-3.5 text-[#A78BFA]" />
                <span>{fac.email}</span>
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

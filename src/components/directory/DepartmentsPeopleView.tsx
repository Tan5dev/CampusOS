import React, { useMemo, useState } from 'react';
import { Building2, Loader2, Mail, Phone, Plus, Search, ShieldAlert, Users, X } from 'lucide-react';
import { CampusDatabase, User } from '../../types/campus';
import { computeIntelligenceAnalytics } from '../../services/intelligenceEngine';
import { facultyService } from '../../services/facultyService';
import { demoCreateFaculty } from '../../services/demoService';
import { hasPermission } from '../../services/permissions';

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

export function PeopleView({
  db,
  user,
  isDemoMode = false,
  onDemoDbUpdate,
  onRefreshDatabase,
  onNavigateToStudents,
  onToast,
}: {
  db: CampusDatabase;
  user: User;
  isDemoMode?: boolean;
  onDemoDbUpdate?: (nextDb: CampusDatabase) => void;
  onRefreshDatabase: () => Promise<void>;
  onNavigateToStudents: () => void;
  onToast: (title: string, type?: 'success' | 'info' | 'error') => void;
}) {
  const canManageFaculty = hasPermission(user, 'faculty:manage');
  const [search, setSearch] = useState('');
  const [showAddFaculty, setShowAddFaculty] = useState(false);

  const [fullName, setFullName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [email, setEmail] = useState('');
  const [departmentId, setDepartmentId] = useState(db.departments[0]?.id ?? '');
  const [designation, setDesignation] = useState('Assistant Professor');
  const [specialization, setSpecialization] = useState('');
  const [officeLocation, setOfficeLocation] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredFaculty = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.faculty.filter((f) => {
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.specialization.toLowerCase().includes(q) ||
        f.employeeId.toLowerCase().includes(q) ||
        f.email.toLowerCase().includes(q)
      );
    });
  }, [db.faculty, search]);

  if (!hasPermission(user, 'faculty:view_all')) {
    return (
      <div className="rounded-3xl border border-rose-400/30 bg-[#201E2C] p-8 max-w-xl mx-auto text-center space-y-3">
        <ShieldAlert className="h-8 w-8 text-rose-300 mx-auto" />
        <h1 className="text-lg font-bold text-[#F5F3FF]">Administrator Access Required</h1>
        <p className="text-xs text-[#A6A1B5]">
          Only administrators can manage faculty and privileged directory accounts.
        </p>
      </div>
    );
  }

  const handleAddFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        fullName,
        employeeId,
        email,
        departmentId: departmentId || db.departments[0]?.id || '',
        designation,
        specialization,
        officeLocation,
      };
      if (isDemoMode && onDemoDbUpdate) {
        const nextDb = demoCreateFaculty(db, payload, db.departments, user);
        onDemoDbUpdate(nextDb);
      } else {
        await facultyService.createFaculty(payload, db.departments, user);
        await onRefreshDatabase();
      }
      setShowAddFaculty(false);
      setFullName('');
      setEmployeeId('');
      setEmail('');
      setSpecialization('');
      setOfficeLocation('');
      onToast(`Added faculty member ${fullName}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to add faculty member.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#A6A1B5]">
            Faculty Directory · {db.faculty.length} Faculty Records · {db.students.length} Students
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#F5F3FF]">
            Faculty &amp; Staff Directory
          </h1>
        </div>

        <div className="flex items-center gap-2 self-start">
          <button
            type="button"
            onClick={onNavigateToStudents}
            className="rounded-xl border border-white/[0.08] bg-[#201E2C] px-3.5 py-2 text-xs font-medium text-[#F5F3FF] hover:border-[#A78BFA]/40 transition-colors whitespace-nowrap"
          >
            Open Student Management
          </button>
          {canManageFaculty && (
            <button
              type="button"
              onClick={() => setShowAddFaculty(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-xs font-semibold text-[#12121A] hover:brightness-110 transition-all whitespace-nowrap shadow-md shadow-[#8B5CF6]/20"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Faculty</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-4 flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A6A1B5]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search faculty by name, ID, email, or specialization..."
            className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] py-1.5 pl-9 pr-3 text-sm text-[#F5F3FF] placeholder:text-[#A6A1B5]/60 focus:border-[#A78BFA]/60 focus:outline-none"
          />
        </div>
      </div>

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

      {showAddFaculty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl border border-white/[0.08] bg-[#201E2C] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h2 className="text-base font-bold text-[#F5F3FF]">Add Faculty Member</h2>
              <button
                type="button"
                onClick={() => setShowAddFaculty(false)}
                className="rounded-lg p-1 text-[#A6A1B5] hover:text-[#F5F3FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddFaculty} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF]"
                />
                <input
                  type="text"
                  required
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="Employee ID (e.g. FAC-210)"
                  className="rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs font-mono text-[#F5F3FF]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="faculty@campusos.edu.in"
                  className="rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF]"
                />
                <select
                  value={departmentId || db.departments[0]?.id || ''}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF]"
                >
                  {db.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="Designation"
                  className="rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF]"
                />
                <input
                  type="text"
                  required
                  value={officeLocation}
                  onChange={(e) => setOfficeLocation(e.target.value)}
                  placeholder="Office Location"
                  className="rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF]"
                />
              </div>
              <input
                type="text"
                required
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                placeholder="Specialization"
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF]"
              />
              <p className="rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-[11px] text-[#A6A1B5]">
                Once this faculty member signs in with Google, activate their{' '}
                <code className="text-[#C4B5FD]">faculty</code> role in Settings &amp; Roles to
                grant faculty management access.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddFaculty(false)}
                  className="rounded-xl border border-white/[0.08] bg-[#292638] px-4 py-2 text-xs text-[#F5F3FF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-xs font-semibold text-[#12121A]"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Save Faculty</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

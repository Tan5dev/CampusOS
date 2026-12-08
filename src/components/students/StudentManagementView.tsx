import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import {
  CampusDatabase,
  EnrollmentStatus,
  Student,
  StudentFormInput,
  User,
} from '../../types/campus';
import { hasPermission } from '../../services/permissions';
import { calculateAttendanceSummary } from '../../services/academicCalculator';
import { studentService } from '../../services/studentService';
import {
  demoCreateStudent,
  demoDeleteStudent,
  demoSetEnrollmentStatus,
  demoUpdateStudent,
} from '../../services/demoService';
import { AddEditStudentModal } from './AddEditStudentModal';
import { StudentProfileModal } from './StudentProfileModal';
import { ConfirmModal } from '../ui/ConfirmModal';

interface StudentManagementViewProps {
  db: CampusDatabase;
  user: User;
  isDemoMode?: boolean;
  onDemoDbUpdate?: (nextDb: CampusDatabase) => void;
  onRefreshDatabase: () => Promise<void>;
  onToast: (title: string, type?: 'success' | 'info' | 'error') => void;
}

type SortKey = 'student_id' | 'full_name' | 'attendance' | 'admission_date';

export function StudentManagementView({
  db,
  user,
  isDemoMode = false,
  onDemoDbUpdate,
  onRefreshDatabase,
  onToast,
}: StudentManagementViewProps) {
  const canViewAll = hasPermission(user, 'students:view_all');
  const canCreate = hasPermission(user, 'students:create');
  const canEdit = hasPermission(user, 'students:edit');
  const canDelete = hasPermission(user, 'students:delete');

  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('ALL');
  const [yearFilter, setYearFilter] = useState<string>('ALL');
  const [semesterFilter, setSemesterFilter] = useState<string>('ALL');
  const [divisionFilter, setDivisionFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<EnrollmentStatus | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('student_id');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [serverRows, setServerRows] = useState<Student[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loadingTable, setLoadingTable] = useState(false);

  const [profileStudent, setProfileStudent] = useState<Student | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);

  const attendancePctByStudent = useMemo(() => {
    const map = new Map<string, number>();
    db.students.forEach((stu) => {
      const recs = db.attendance.filter((a) => a.studentId === stu.id);
      map.set(stu.id, calculateAttendanceSummary(recs).percentage);
    });
    return map;
  }, [db.students, db.attendance]);

  const loadDirectoryPage = useCallback(async () => {
    if (!canViewAll) return;
    setLoadingTable(true);
    try {
      if (sortBy === 'attendance' || isDemoMode) {
        const filtered = db.students.filter((s) => {
          const q = search.trim().toLowerCase();
          if (
            q &&
            !s.name.toLowerCase().includes(q) &&
            !(s.studentId ?? s.rollNumber).toLowerCase().includes(q) &&
            !s.email.toLowerCase().includes(q)
          ) {
            return false;
          }
          if (departmentFilter !== 'ALL' && s.departmentId !== departmentFilter) return false;
          if (yearFilter !== 'ALL' && String(s.academicYear ?? 1) !== yearFilter) return false;
          if (semesterFilter !== 'ALL' && String(s.semester) !== semesterFilter) return false;
          if (divisionFilter !== 'ALL' && (s.division ?? s.section) !== divisionFilter) return false;
          if (statusFilter !== 'ALL' && (s.enrollmentStatus ?? 'Active') !== statusFilter) return false;
          return true;
        });

        const sorted = [...filtered].sort((a, b) => {
          const dir = sortDir === 'asc' ? 1 : -1;
          if (sortBy === 'attendance') {
            const pa = attendancePctByStudent.get(a.id) ?? 100;
            const pb = attendancePctByStudent.get(b.id) ?? 100;
            return (pa - pb) * dir;
          }
          if (sortBy === 'full_name') {
            return a.name.localeCompare(b.name) * dir;
          }
          if (sortBy === 'admission_date') {
            return (a.admissionDate ?? '').localeCompare(b.admissionDate ?? '') * dir;
          }
          return (a.studentId ?? a.rollNumber).localeCompare(b.studentId ?? b.rollNumber) * dir;
        });
        const start = (page - 1) * pageSize;
        setTotalCount(sorted.length);
        setServerRows(sorted.slice(start, start + pageSize));
      } else {
        const res = await studentService.queryStudents(
          {
            search,
            departmentId: departmentFilter,
            academicYear: yearFilter === 'ALL' ? 'ALL' : Number(yearFilter),
            semester: semesterFilter === 'ALL' ? 'ALL' : Number(semesterFilter),
            division: divisionFilter,
            enrollmentStatus: statusFilter,
            sortBy,
            sortDir,
            page,
            pageSize,
          },
          db.departments,
          user
        );
        setServerRows(res.students);
        setTotalCount(res.totalCount);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load student directory.', 'error');
    } finally {
      setLoadingTable(false);
    }
  }, [
    canViewAll,
    isDemoMode,
    sortBy,
    sortDir,
    search,
    departmentFilter,
    yearFilter,
    semesterFilter,
    divisionFilter,
    statusFilter,
    page,
    pageSize,
    db.departments,
    db.students,
    attendancePctByStudent,
    user,
    onToast,
  ]);

  useEffect(() => {
    loadDirectoryPage();
  }, [loadDirectoryPage]);

  useEffect(() => {
    setPage(1);
  }, [search, departmentFilter, yearFilter, semesterFilter, divisionFilter, statusFilter, pageSize]);

  if (!canViewAll) {
    return (
      <div className="rounded-3xl border border-rose-400/30 bg-[#201E2C] p-8 max-w-xl mx-auto text-center space-y-3">
        <ShieldAlert className="h-8 w-8 text-rose-300 mx-auto" />
        <h1 className="text-lg font-bold text-[#F5F3FF]">Restricted Module</h1>
        <p className="text-xs text-[#A6A1B5]">
          Student Management is restricted to Faculty and Administrators. Students can view their
          own profile, attendance, and assignments from their personal workspace.
        </p>
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const divisions = Array.from(
    new Set(db.students.map((s) => (s.division || s.section || 'A').toUpperCase()))
  ).sort();

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('asc');
    }
  };

  const handleCreateStudent = async (input: StudentFormInput) => {
    if (isDemoMode && onDemoDbUpdate) {
      const { student, nextDb } = demoCreateStudent(db, input, db.departments, user);
      onDemoDbUpdate(nextDb);
      onToast(`Added student ${student.name} (${student.studentId})`);
      return;
    }
    const res = await studentService.createStudent(input, db.departments, user);
    await onRefreshDatabase();
    await loadDirectoryPage();
    onToast(`Added student ${res.student.name} (${res.student.studentId})`);
  };

  const handleEditStudent = async (id: string, updates: Partial<StudentFormInput>) => {
    if (isDemoMode && onDemoDbUpdate) {
      const { student: updated, nextDb } = demoUpdateStudent(db, id, updates, db.departments, user);
      onDemoDbUpdate(nextDb);
      if (profileStudent?.id === id) {
        setProfileStudent(updated);
      }
      onToast(`Updated student ${updated.name}`);
      return;
    }
    const updated = await studentService.updateStudent(id, updates, db.departments, user);
    await onRefreshDatabase();
    await loadDirectoryPage();
    if (profileStudent?.id === id) {
      setProfileStudent(updated);
    }
    onToast(`Updated student ${updated.name}`);
  };

  const handleToggleDeactivate = async (stu: Student) => {
    const currentStatus = stu.enrollmentStatus ?? 'Active';
    const nextStatus: EnrollmentStatus = currentStatus === 'Inactive' ? 'Active' : 'Inactive';
    try {
      if (isDemoMode && onDemoDbUpdate) {
        const nextDb = demoSetEnrollmentStatus(db, stu.id, nextStatus, db.departments, user);
        onDemoDbUpdate(nextDb);
      } else {
        await studentService.setEnrollmentStatus(stu.id, nextStatus, db.departments, user);
        await onRefreshDatabase();
        await loadDirectoryPage();
      }
      onToast(
        `${stu.name} marked ${nextStatus}`,
        nextStatus === 'Inactive' ? 'info' : 'success'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update status.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const removedName = deleteTarget.name;
      if (isDemoMode && onDemoDbUpdate) {
        const nextDb = demoDeleteStudent(db, deleteTarget.id, user);
        setDeleteTarget(null);
        if (profileStudent?.id === deleteTarget.id) setProfileStudent(null);
        onDemoDbUpdate(nextDb);
      } else {
        await studentService.deleteStudent(deleteTarget.id, user);
        setDeleteTarget(null);
        if (profileStudent?.id === deleteTarget.id) setProfileStudent(null);
        await onRefreshDatabase();
        await loadDirectoryPage();
      }
      onToast(`Deleted student record: ${removedName}`, 'info');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete student.', 'error');
    }
  };

  const activeStudentsCount = db.students.filter(
    (s) => (s.enrollmentStatus ?? 'Active') === 'Active'
  ).length;
  const belowThresholdCount = db.students.filter(
    (s) => (attendancePctByStudent.get(s.id) ?? 100) < db.config.attendanceThreshold
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#A6A1B5]">
            {isDemoMode ? 'Demo Sandbox Directory' : 'Cloud Firestore Student Directory'} · {db.students.length} Total · {activeStudentsCount} Active ·{' '}
            {belowThresholdCount} Below {db.config.attendanceThreshold}% Attendance
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#F5F3FF]">
            Student Management
          </h1>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setModalMode('create');
              setEditingStudent(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2.5 text-xs font-semibold text-[#12121A] hover:brightness-110 transition-all self-start whitespace-nowrap shadow-md shadow-[#8B5CF6]/20"
          >
            <Plus className="h-4 w-4" />
            <span>Add New Student</span>
          </button>
        )}
      </div>

      {/* Search, Filters & Sorting */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A6A1B5]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by student name, student ID, or email..."
              className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] py-2 pl-9 pr-3 text-xs text-[#F5F3FF] placeholder:text-[#A6A1B5]/60 focus:border-[#A78BFA]/60 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter by department"
              className="rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
            >
              <option value="ALL">All Departments</option>
              {db.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} · {d.name}
                </option>
              ))}
            </select>

            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              aria-label="Filter by academic year"
              className="rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
            >
              <option value="ALL">All Years</option>
              {[1, 2, 3, 4].map((yr) => (
                <option key={yr} value={String(yr)}>
                  Year {yr}
                </option>
              ))}
            </select>

            <select
              value={semesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
              aria-label="Filter by semester"
              className="rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
            >
              <option value="ALL">All Semesters</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                <option key={sem} value={String(sem)}>
                  Sem {sem}
                </option>
              ))}
            </select>

            <select
              value={divisionFilter}
              onChange={(e) => setDivisionFilter(e.target.value)}
              aria-label="Filter by division"
              className="rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
            >
              <option value="ALL">All Divisions</option>
              {divisions.map((div) => (
                <option key={div} value={div}>
                  Div {div}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as EnrollmentStatus | 'ALL')}
              aria-label="Filter by enrollment status"
              className="rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
              <option value="Graduated">Graduated</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#181622] text-xs text-[#A6A1B5]">
                <th className="py-3 px-4 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('student_id')}
                    className="inline-flex items-center gap-1 hover:text-[#F5F3FF]"
                  >
                    <span>Student ID</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-4 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('full_name')}
                    className="inline-flex items-center gap-1 hover:text-[#F5F3FF]"
                  >
                    <span>Student Name</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-4 font-medium hidden lg:table-cell">Email</th>
                <th className="py-3 px-4 font-medium">Department</th>
                <th className="py-3 px-4 font-medium hidden xl:table-cell">Course</th>
                <th className="py-3 px-4 font-medium text-center">Yr / Sem / Div</th>
                <th className="py-3 px-4 font-medium text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('attendance')}
                    className="inline-flex items-center gap-1 hover:text-[#F5F3FF]"
                  >
                    <span>Attendance</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-4 font-medium hidden md:table-cell">
                  <button
                    type="button"
                    onClick={() => toggleSort('admission_date')}
                    className="inline-flex items-center gap-1 hover:text-[#F5F3FF]"
                  >
                    <span>Admitted</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/[0.06]">
              {loadingTable && serverRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-xs text-[#A6A1B5]">
                    Loading student records from Cloud Firestore...
                  </td>
                </tr>
              ) : serverRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center">
                    <Users className="h-7 w-7 text-[#A6A1B5]/50 mx-auto mb-2" />
                    <p className="text-sm font-medium text-[#F5F3FF]">No matching student records</p>
                    <p className="text-xs text-[#A6A1B5] mt-1">
                      Adjust search filters or add a new student record.
                    </p>
                  </td>
                </tr>
              ) : (
                serverRows.map((stu) => {
                  const pct = attendancePctByStudent.get(stu.id) ?? 100;
                  const lowAtt = pct < db.config.attendanceThreshold;
                  const status = stu.enrollmentStatus ?? 'Active';

                  return (
                    <tr key={stu.id} className="hover:bg-[#292638]/60 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-[#A78BFA] whitespace-nowrap">
                        {stu.studentId || stu.rollNumber}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setProfileStudent(stu)}
                          className="text-left group"
                        >
                          <p className="text-sm font-medium text-[#F5F3FF] group-hover:text-[#C4B5FD] transition-colors">
                            {stu.name}
                          </p>
                          <p className="text-[11px] text-[#A6A1B5] lg:hidden">{stu.email}</p>
                        </button>
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell text-xs text-[#A6A1B5]">
                        {stu.email}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#F5F3FF]">{stu.department}</td>
                      <td className="py-3 px-4 hidden xl:table-cell text-xs text-[#A6A1B5] max-w-[180px] truncate">
                        {stu.course || 'B.Tech'}
                      </td>
                      <td className="py-3 px-4 text-center font-mono text-xs text-[#F5F3FF] whitespace-nowrap">
                        Y{stu.academicYear ?? Math.ceil(stu.semester / 2)} · S{stu.semester} ·{' '}
                        {stu.division || stu.section}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold">
                        <span className={lowAtt ? 'text-amber-300' : 'text-[#67E8F9]'}>{pct}%</span>
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell font-mono text-xs text-[#A6A1B5] whitespace-nowrap">
                        {stu.admissionDate || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-medium border ${
                            status === 'Active'
                              ? 'border-emerald-400/30 bg-emerald-400/15 text-emerald-200'
                              : status === 'Inactive'
                              ? 'border-rose-400/30 bg-rose-400/15 text-rose-200'
                              : 'border-amber-400/30 bg-amber-400/15 text-amber-200'
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setProfileStudent(stu)}
                            title="View Student Profile"
                            aria-label={`View profile for ${stu.name}`}
                            className="rounded-lg p-1.5 text-[#A6A1B5] hover:bg-[#17161F] hover:text-[#67E8F9] transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setModalMode('edit');
                                setEditingStudent(stu);
                                setModalOpen(true);
                              }}
                              title="Edit Student"
                              aria-label={`Edit ${stu.name}`}
                              className="rounded-lg p-1.5 text-[#A6A1B5] hover:bg-[#17161F] hover:text-[#C4B5FD] transition-colors"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleToggleDeactivate(stu)}
                              title={status === 'Inactive' ? 'Reactivate Student' : 'Deactivate Student'}
                              aria-label={
                                status === 'Inactive' ? `Reactivate ${stu.name}` : `Deactivate ${stu.name}`
                              }
                              className="rounded-lg p-1.5 text-[#A6A1B5] hover:bg-[#17161F] hover:text-amber-300 transition-colors"
                            >
                              {status === 'Inactive' ? (
                                <UserCheck className="h-3.5 w-3.5" />
                              ) : (
                                <UserMinus className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(stu)}
                              title="Delete Student Record"
                              aria-label={`Delete ${stu.name}`}
                              className="rounded-lg p-1.5 text-[#A6A1B5] hover:bg-[#17161F] hover:text-rose-300 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-white/[0.08] bg-[#181622] px-4 py-3 text-xs text-[#A6A1B5]">
          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums">
              Showing {totalCount === 0 ? 0 : (page - 1) * pageSize + 1}–
              {Math.min(page * pageSize, totalCount)} of {totalCount} students
            </span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              aria-label="Records per page"
              className="rounded-lg border border-white/[0.08] bg-[#201E2C] px-2 py-1 text-xs text-[#F5F3FF]"
            >
              {[10, 20, 50].map((size) => (
                <option key={size} value={size}>
                  {size} / page
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#201E2C] px-2.5 py-1 text-xs text-[#F5F3FF] disabled:opacity-40 hover:border-[#A78BFA]/40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>
            <span className="font-mono tabular-nums px-2">
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#201E2C] px-2.5 py-1 text-xs text-[#F5F3FF] disabled:opacity-40 hover:border-[#A78BFA]/40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      <AddEditStudentModal
        open={modalOpen}
        mode={modalMode}
        initialStudent={editingStudent}
        departments={db.departments}
        existingStudents={db.students}
        isDemoMode={isDemoMode}
        onClose={() => setModalOpen(false)}
        onSubmitCreate={handleCreateStudent}
        onSubmitEdit={handleEditStudent}
      />

      <StudentProfileModal
        student={profileStudent}
        db={db}
        onClose={() => setProfileStudent(null)}
        onEdit={(stu) => {
          setProfileStudent(null);
          setModalMode('edit');
          setEditingStudent(stu);
          setModalOpen(true);
        }}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete Student Record: ${deleteTarget?.name ?? ''}?`}
        description={`This audited operation will permanently remove ${deleteTarget?.name ?? 'this student'} (${deleteTarget?.studentId ?? ''}) from Cloud Firestore.`}
        confirmLabel="Delete Student Record"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

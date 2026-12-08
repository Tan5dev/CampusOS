import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2, ShieldPlus, X } from 'lucide-react';
import { Department, EnrollmentStatus, Student, StudentFormInput } from '../../types/campus';
import { studentService } from '../../services/studentService';

interface AddEditStudentModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialStudent?: Student | null;
  departments: Department[];
  existingStudents?: Student[];
  isDemoMode?: boolean;
  onClose: () => void;
  onSubmitCreate: (input: StudentFormInput) => Promise<void>;
  onSubmitEdit: (id: string, updates: Partial<StudentFormInput>) => Promise<void>;
}

export function AddEditStudentModal({
  open,
  mode,
  initialStudent,
  departments,
  existingStudents = [],
  isDemoMode = false,
  onClose,
  onSubmitCreate,
  onSubmitEdit,
}: AddEditStudentModalProps) {
  const [fullName, setFullName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [course, setCourse] = useState('B.Tech Computer Science & Engineering');
  const [academicYear, setAcademicYear] = useState('3');
  const [semester, setSemester] = useState('5');
  const [division, setDivision] = useState('A');
  const [rollNumber, setRollNumber] = useState('');
  const [admissionDate, setAdmissionDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [hostelBlock, setHostelBlock] = useState('Day Scholar');
  const [cgpa, setCgpa] = useState('0');
  const [enrollmentStatus, setEnrollmentStatus] = useState<EnrollmentStatus>('Active');
  const [provisionAccount, setProvisionAccount] = useState(false);
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (mode === 'edit' && initialStudent) {
      setFullName(initialStudent.name);
      setStudentId(initialStudent.studentId || initialStudent.rollNumber);
      setEmail(initialStudent.email);
      setPhone(initialStudent.phone);
      setDepartmentId(initialStudent.departmentId || departments[0]?.id || '');
      setCourse(initialStudent.course || 'B.Tech Computer Science & Engineering');
      setAcademicYear(String(initialStudent.academicYear ?? 3));
      setSemester(String(initialStudent.semester ?? 5));
      setDivision(initialStudent.division || initialStudent.section || 'A');
      setRollNumber(initialStudent.rollNumber);
      setAdmissionDate(initialStudent.admissionDate || new Date().toISOString().split('T')[0]);
      setHostelBlock(initialStudent.hostelBlock || 'Day Scholar');
      setCgpa(String(initialStudent.cgpa ?? 0));
      setEnrollmentStatus(initialStudent.enrollmentStatus ?? 'Active');
      setProvisionAccount(false);
      setTemporaryPassword('');
    } else {
      setFullName('');
      setStudentId('');
      setEmail('');
      setPhone('');
      setDepartmentId(departments[0]?.id || '');
      setCourse('B.Tech Computer Science & Engineering');
      setAcademicYear('1');
      setSemester('1');
      setDivision('A');
      setRollNumber('');
      setAdmissionDate(new Date().toISOString().split('T')[0]);
      setHostelBlock('Day Scholar');
      setCgpa('0');
      setEnrollmentStatus('Active');
      setProvisionAccount(false);
      setTemporaryPassword('');
    }
  }, [open, mode, initialStudent, departments]);

  if (!open) return null;

  const validate = (): string | null => {
    if (fullName.trim().length < 2) return 'Full name is required.';
    if (studentId.trim().length < 3) return 'Unique Student ID is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email address.';
    if (phone.trim().length < 7) return 'Enter a valid phone number.';
    if (!departmentId) return 'Select a department.';
    if (course.trim().length < 2) return 'Course name is required.';
    const yr = Number(academicYear);
    const sem = Number(semester);
    if (!Number.isInteger(yr) || yr < 1 || yr > 6) return 'Academic year must be between 1 and 6.';
    if (!Number.isInteger(sem) || sem < 1 || sem > 12) return 'Semester must be between 1 and 12.';
    if (!division.trim()) return 'Division is required.';
    if (!rollNumber.trim()) return 'Roll number is required.';
    if (!admissionDate) return 'Admission date is required.';
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validate();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      if (mode === 'create') {
        let dupMsg: string | null = null;
        if (isDemoMode) {
          const normId = studentId.trim().toLowerCase();
          const normEmail = email.trim().toLowerCase();
          if (existingStudents.some((s) => (s.studentId || s.rollNumber).toLowerCase() === normId)) {
            dupMsg = `Student ID "${studentId.trim()}" already exists.`;
          } else if (existingStudents.some((s) => s.email.toLowerCase() === normEmail)) {
            dupMsg = `Email "${normEmail}" is already assigned to another student.`;
          }
        } else {
          dupMsg = await studentService.checkDuplicateStudent(studentId, email);
        }
        if (dupMsg) {
          setFormError(dupMsg);
          setSubmitting(false);
          return;
        }
        await onSubmitCreate({
          fullName: fullName.trim(),
          studentId: studentId.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          departmentId,
          course: course.trim(),
          academicYear: Number(academicYear),
          semester: Number(semester),
          division: division.trim().toUpperCase(),
          rollNumber: rollNumber.trim(),
          admissionDate,
          hostelBlock: hostelBlock.trim() || undefined,
          provisionAccount,
          temporaryPassword: temporaryPassword || undefined,
        });
      } else if (initialStudent) {
        await onSubmitEdit(initialStudent.id, {
          fullName: fullName.trim(),
          studentId: studentId.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          departmentId,
          course: course.trim(),
          academicYear: Number(academicYear),
          semester: Number(semester),
          division: division.trim().toUpperCase(),
          rollNumber: rollNumber.trim(),
          admissionDate,
          hostelBlock: hostelBlock.trim() || undefined,
          cgpa: Math.min(10, Math.max(0, Number(cgpa) || 0)),
          enrollmentStatus,
        });
      }
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save student record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'create' ? 'Add New Student' : 'Edit Student Record'}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl border border-white/[0.08] bg-[#201E2C] shadow-2xl shadow-black/60 overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#181622] px-6 py-4 shrink-0">
          <div>
            <h2 className="text-base font-bold text-[#F5F3FF]">
              {mode === 'create' ? 'Add New Student' : `Edit Student · ${initialStudent?.name}`}
            </h2>
            <p className="text-xs text-[#A6A1B5] mt-0.5">
              {mode === 'create'
                ? 'Validated Cloud Firestore record creation with duplicate ID and email checks.'
                : 'Update academic enrollment details in Cloud Firestore.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close student modal"
            className="rounded-xl p-1.5 text-[#A6A1B5] hover:bg-[#292638] hover:text-[#F5F3FF]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-400/35 bg-rose-400/10 px-3.5 py-2.5 text-xs text-rose-200 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#C4B5FD] mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Aarav Sharma"
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#C4B5FD] mb-1">Student ID *</label>
              <input
                type="text"
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                placeholder="e.g., EN2026CS042"
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs font-mono text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C4B5FD] mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@campusos.edu.in"
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#C4B5FD] mb-1">Phone Number *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98201 44101"
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs font-mono text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C4B5FD] mb-1">Department *</label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              >
                {departments.length === 0 && <option value="">No departments configured</option>}
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#C4B5FD] mb-1">Course *</label>
              <input
                type="text"
                required
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                placeholder="B.Tech Computer Science"
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#C4B5FD] mb-1">Academic Year *</label>
              <select
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              >
                {[1, 2, 3, 4].map((yr) => (
                  <option key={yr} value={yr}>
                    Year {yr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#C4B5FD] mb-1">Semester *</label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                  <option key={sem} value={sem}>
                    Sem {sem}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#C4B5FD] mb-1">Division *</label>
              <input
                type="text"
                required
                maxLength={4}
                value={division}
                onChange={(e) => setDivision(e.target.value)}
                placeholder="A"
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs uppercase text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#C4B5FD] mb-1">Roll Number *</label>
              <input
                type="text"
                required
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="24CS042"
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs font-mono text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#C4B5FD] mb-1">Admission Date *</label>
              <input
                type="date"
                required
                value={admissionDate}
                onChange={(e) => setAdmissionDate(e.target.value)}
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs font-mono text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#C4B5FD] mb-1">Residence / Block</label>
              <input
                type="text"
                value={hostelBlock}
                onChange={(e) => setHostelBlock(e.target.value)}
                placeholder="Day Scholar"
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              />
            </div>
            {mode === 'edit' && (
              <div>
                <label className="block text-xs font-medium text-[#C4B5FD] mb-1">Status</label>
                <select
                  value={enrollmentStatus}
                  onChange={(e) => setEnrollmentStatus(e.target.value as EnrollmentStatus)}
                  className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                >
                  <option value="Active">Active</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Graduated">Graduated</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            )}
          </div>

          {mode === 'edit' && (
            <div className="sm:w-1/3">
              <label className="block text-xs font-medium text-[#C4B5FD] mb-1">CGPA (0 - 10)</label>
              <input
                type="number"
                step="0.01"
                min={0}
                max={10}
                value={cgpa}
                onChange={(e) => setCgpa(e.target.value)}
                className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs font-mono text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              />
            </div>
          )}

          {mode === 'create' && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#17161F] p-4 flex items-start gap-2.5">
              <ShieldPlus className="h-4 w-4 text-[#A78BFA] shrink-0 mt-0.5" />
              <div className="text-[11px] text-[#A6A1B5] leading-relaxed">
                <span className="font-semibold text-[#F5F3FF] block">
                  Automatic Google Sign-In Account Linking
                </span>
                When this student signs in to CampusOS with Google using their registered email
                address above, Cloud Firestore security rules automatically link their account to
                this student profile with strict self-only access.
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/[0.08] bg-[#292638] px-4 py-2 text-xs font-medium text-[#F5F3FF] hover:bg-[#343047]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || departments.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-5 py-2 text-xs font-semibold text-[#12121A] hover:brightness-110 disabled:opacity-60 transition-all shadow-md shadow-[#8B5CF6]/20"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{mode === 'create' ? 'Create Student' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

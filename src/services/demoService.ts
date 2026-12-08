import {
  ActivityLog,
  CampusDatabase,
  Department,
  EnrollmentStatus,
  Faculty,
  Student,
  StudentFormInput,
  User,
  UserProfileRecord,
  UserRole,
} from '../types/campus';
import {
  CreateFacultyInput,
} from './facultyService';
import { storageAdapter } from './dataService';
import { createSeedDatabase } from '../data/seedData';

const DEMO_SESSION_KEY = 'campusos_demo_user_id';

export interface DemoCredential {
  id: string;
  role: UserRole;
  label: string;
  name: string;
  email: string;
  passcode: string;
  designation: string;
  highlights: string;
}

export const DEMO_CREDENTIALS: DemoCredential[] = [
  {
    id: 'usr-student-1',
    role: 'student',
    label: 'Student Demo',
    name: 'Aarav Sharma',
    email: 'aarav.sharma@campusos.edu.in',
    passcode: 'campus-student-2026',
    designation: 'B.Tech CSE · Sem 5 (24CS001)',
    highlights: 'Personal attendance analytics, assignment tracker, timetable, and Campus Desk requests.',
  },
  {
    id: 'usr-faculty-1',
    role: 'faculty',
    label: 'Faculty Demo',
    name: 'Dr. Kavita Nair',
    email: 'kavita.nair@campusos.edu.in',
    passcode: 'campus-faculty-2026',
    designation: 'Associate Professor · CSE',
    highlights: 'Mark class attendance, publish assignments, manage student records, and resolve lab/dept tickets.',
  },
  {
    id: 'usr-admin-1',
    role: 'admin',
    label: 'Admin Demo',
    name: 'Prof. Rajesh Kulkarni',
    email: 'dean.operations@campusos.edu.in',
    passcode: 'campus-admin-2026',
    designation: 'Dean of Campus Operations',
    highlights: 'Full Campus Intelligence Engine, SLA analytics, student/faculty directory, and system rules.',
  },
];

export function getSavedDemoUserId(): string | null {
  try {
    return window.sessionStorage.getItem(DEMO_SESSION_KEY);
  } catch {
    return null;
  }
}

export function setSavedDemoUserId(userId: string | null): void {
  try {
    if (userId) {
      window.sessionStorage.setItem(DEMO_SESSION_KEY, userId);
    } else {
      window.sessionStorage.removeItem(DEMO_SESSION_KEY);
    }
  } catch {
    // Ignore storage restrictions
  }
}

function buildDemoUserProfiles(users: User[]): UserProfileRecord[] {
  const now = new Date().toISOString();
  return users.map((u) => ({
    id: u.id,
    email: u.email,
    fullName: u.name,
    role: u.role,
    departmentId: u.departmentId || null,
    designation: u.designation,
    avatarInitials: u.avatarInitials,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  }));
}

export function authenticateDemoCredentials(email: string, passcode: string): DemoCredential {
  const normEmail = email.trim().toLowerCase();
  const normCode = passcode.trim();
  const match = DEMO_CREDENTIALS.find(
    (c) => c.email.toLowerCase() === normEmail && c.passcode === normCode
  );
  if (!match) {
    throw new Error('Invalid demo email or demo passcode. Pick one of the sample demo credentials below.');
  }
  return match;
}

export function loadDemoWorkspace(userId?: string): { user: User; db: CampusDatabase } {
  const loaded = storageAdapter.load();
  const seedUsers = createSeedDatabase().users;
  const users = loaded.users && loaded.users.length >= 3 ? loaded.users : seedUsers;
  const target =
    users.find((u) => u.id === userId) ??
    users.find((u) => u.id === 'usr-admin-1') ??
    users[0];

  const enrichedDb: CampusDatabase = {
    ...loaded,
    users,
    userProfiles: buildDemoUserProfiles(users),
    students: loaded.students.map((s) => ({
      ...s,
      studentId: s.studentId || s.rollNumber,
      departmentId: s.departmentId || 'dept-acad',
      academicYear: s.academicYear ?? 3,
      division: s.division || s.section || 'A',
      enrollmentStatus: s.enrollmentStatus ?? 'Active',
      course: s.course || 'B.Tech Computer Science & Engineering',
      admissionDate: s.admissionDate || '2024-08-01',
    })),
  };

  setSavedDemoUserId(target.id);
  storageAdapter.save(enrichedDb);
  return { user: target, db: enrichedDb };
}

export function resetDemoWorkspace(currentUserId: string): { user: User; db: CampusDatabase } {
  const fresh = storageAdapter.reset();
  const user = fresh.users.find((u) => u.id === currentUserId) ?? fresh.users[0];
  const enrichedDb: CampusDatabase = {
    ...fresh,
    userProfiles: buildDemoUserProfiles(fresh.users),
  };
  storageAdapter.save(enrichedDb);
  return { user, db: enrichedDb };
}

export function demoCreateStudent(
  db: CampusDatabase,
  input: StudentFormInput,
  departments: Department[],
  actor: User
): { student: Student; nextDb: CampusDatabase } {
  const dupId = db.students.some(
    (s) => (s.studentId || s.rollNumber).toLowerCase() === input.studentId.trim().toLowerCase()
  );
  if (dupId) {
    throw new Error(`Student ID "${input.studentId.trim()}" already exists.`);
  }
  const dupEmail = db.students.some(
    (s) => s.email.toLowerCase() === input.email.trim().toLowerCase()
  );
  if (dupEmail) {
    throw new Error(`Email "${input.email.trim().toLowerCase()}" is already assigned to another student.`);
  }

  const dept = departments.find((d) => d.id === input.departmentId);
  const now = new Date().toISOString();
  const newStudent: Student = {
    id: `stu-${Date.now()}`,
    userId: null,
    studentId: input.studentId.trim(),
    rollNumber: input.rollNumber.trim(),
    name: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    departmentId: input.departmentId,
    department: dept?.name ?? 'Academic Administration',
    course: input.course.trim(),
    academicYear: input.academicYear,
    semester: input.semester,
    division: input.division.trim().toUpperCase(),
    section: input.division.trim().toUpperCase(),
    cgpa: input.cgpa ?? 0,
    admissionDate: input.admissionDate,
    dateOfBirth: input.dateOfBirth ?? null,
    hostelBlock: input.hostelBlock,
    enrollmentStatus: input.enrollmentStatus ?? 'Active',
    createdAt: now,
    updatedAt: now,
  };

  const log: ActivityLog = {
    id: `act-${Date.now()}`,
    timestamp: now,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'Created Student Record (Demo)',
    module: 'Academics',
    details: `Added ${newStudent.name} (${newStudent.studentId}) to ${newStudent.department}.`,
  };

  const nextDb: CampusDatabase = {
    ...db,
    students: [newStudent, ...db.students],
    activityLogs: [log, ...db.activityLogs],
  };
  storageAdapter.save(nextDb);
  return { student: newStudent, nextDb };
}

export function demoUpdateStudent(
  db: CampusDatabase,
  id: string,
  updates: Partial<StudentFormInput>,
  departments: Department[],
  actor: User
): { student: Student; nextDb: CampusDatabase } {
  const now = new Date().toISOString();
  let updatedStudent: Student | null = null;

  const nextStudents = db.students.map((s) => {
    if (s.id !== id) return s;
    const deptId = updates.departmentId ?? s.departmentId ?? 'dept-acad';
    const deptName = departments.find((d) => d.id === deptId)?.name ?? s.department;
    const division = updates.division ? updates.division.trim().toUpperCase() : s.division || s.section;
    updatedStudent = {
      ...s,
      name: updates.fullName !== undefined ? updates.fullName.trim() : s.name,
      studentId: updates.studentId !== undefined ? updates.studentId.trim() : s.studentId || s.rollNumber,
      rollNumber: updates.rollNumber !== undefined ? updates.rollNumber.trim() : s.rollNumber,
      email: updates.email !== undefined ? updates.email.trim().toLowerCase() : s.email,
      phone: updates.phone !== undefined ? updates.phone.trim() : s.phone,
      departmentId: deptId,
      department: deptName,
      course: updates.course !== undefined ? updates.course.trim() : s.course,
      academicYear: updates.academicYear ?? s.academicYear,
      semester: updates.semester ?? s.semester,
      division,
      section: division,
      cgpa: updates.cgpa ?? s.cgpa,
      admissionDate: updates.admissionDate ?? s.admissionDate,
      dateOfBirth: updates.dateOfBirth !== undefined ? updates.dateOfBirth : s.dateOfBirth,
      hostelBlock: updates.hostelBlock !== undefined ? updates.hostelBlock : s.hostelBlock,
      enrollmentStatus: updates.enrollmentStatus ?? s.enrollmentStatus ?? 'Active',
      updatedAt: now,
    };
    return updatedStudent;
  });

  if (!updatedStudent) {
    throw new Error('Student record not found.');
  }

  const log: ActivityLog = {
    id: `act-${Date.now()}`,
    timestamp: now,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'Updated Student Record (Demo)',
    module: 'Academics',
    details: `Updated student record ${id}.`,
  };

  const nextDb: CampusDatabase = {
    ...db,
    students: nextStudents,
    activityLogs: [log, ...db.activityLogs],
  };
  storageAdapter.save(nextDb);
  return { student: updatedStudent, nextDb };
}

export function demoDeleteStudent(
  db: CampusDatabase,
  id: string,
  actor: User
): CampusDatabase {
  const now = new Date().toISOString();
  const target = db.students.find((s) => s.id === id);
  const log: ActivityLog = {
    id: `act-${Date.now()}`,
    timestamp: now,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'Deleted Student Record (Demo)',
    module: 'System',
    details: `Removed demo student record ${target?.name ?? id}.`,
  };
  const nextDb: CampusDatabase = {
    ...db,
    students: db.students.filter((s) => s.id !== id),
    activityLogs: [log, ...db.activityLogs],
  };
  storageAdapter.save(nextDb);
  return nextDb;
}

export function demoCreateFaculty(
  db: CampusDatabase,
  input: CreateFacultyInput,
  departments: Department[],
  actor: User
): CampusDatabase {
  const dept = departments.find((d) => d.id === input.departmentId);
  const now = new Date().toISOString();
  const newFaculty: Faculty = {
    id: `fac-${Date.now()}`,
    userId: null,
    employeeId: input.employeeId.trim(),
    name: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    departmentId: input.departmentId,
    department: dept?.name ?? 'Academic Administration',
    designation: input.designation.trim(),
    specialization: input.specialization.trim(),
    officeLocation: input.officeLocation.trim(),
    assignedServiceDepartmentId: input.departmentId,
    status: 'Active',
  };

  const log: ActivityLog = {
    id: `act-${Date.now()}`,
    timestamp: now,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'Added Faculty Member (Demo)',
    module: 'System',
    details: `Added ${newFaculty.name} (${newFaculty.employeeId}) to ${newFaculty.department}.`,
  };

  const nextDb: CampusDatabase = {
    ...db,
    faculty: [...db.faculty, newFaculty],
    activityLogs: [log, ...db.activityLogs],
  };
  storageAdapter.save(nextDb);
  return nextDb;
}

export function demoSetEnrollmentStatus(
  db: CampusDatabase,
  id: string,
  enrollmentStatus: EnrollmentStatus,
  departments: Department[],
  actor: User
): CampusDatabase {
  return demoUpdateStudent(db, id, { enrollmentStatus }, departments, actor).nextDb;
}

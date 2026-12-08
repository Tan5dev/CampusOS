import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  clampStr,
  db,
  handleFirestoreError,
  OperationType,
  safeDocId,
  timestampToIso,
} from '../lib/firebase';
import {
  Department,
  EnrollmentStatus,
  Student,
  StudentFormInput,
  User,
} from '../types/campus';

export function mapStudentDoc(
  id: string,
  row: Record<string, unknown>,
  departmentsById?: Map<string, Department>
): Student {
  const deptId = row.departmentId ? String(row.departmentId) : '';
  const deptName =
    departmentsById?.get(deptId)?.name ?? String(row.departmentName ?? 'Department');
  const division = String(row.division ?? 'A');
  const studentId = String(row.studentId ?? row.rollNumber ?? id);

  return {
    id,
    userId: row.userId ? String(row.userId) : null,
    studentId,
    rollNumber: String(row.rollNumber ?? studentId),
    name: String(row.fullName ?? ''),
    email: String(row.email ?? ''),
    departmentId: deptId,
    department: deptName,
    course: String(row.course ?? 'B.Tech'),
    academicYear: Number(row.academicYear ?? 1),
    semester: Number(row.semester ?? 1),
    division,
    section: division,
    cgpa: Number(row.cgpa ?? 0),
    phone: String(row.phone ?? ''),
    dateOfBirth: row.dateOfBirth ? String(row.dateOfBirth) : null,
    admissionDate: row.admissionDate ? String(row.admissionDate) : '',
    enrollmentStatus: String(row.enrollmentStatus ?? 'Active') as EnrollmentStatus,
    hostelBlock: row.hostelBlock ? String(row.hostelBlock) : undefined,
    createdAt: row.createdAt ? timestampToIso(row.createdAt) : undefined,
    updatedAt: row.updatedAt ? timestampToIso(row.updatedAt) : undefined,
  };
}

export interface StudentQueryParams {
  search?: string;
  departmentId?: string;
  academicYear?: number | 'ALL';
  semester?: number | 'ALL';
  division?: string;
  enrollmentStatus?: EnrollmentStatus | 'ALL';
  sortBy?: 'full_name' | 'student_id' | 'admission_date';
  sortDir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface PaginatedStudentsResult {
  students: Student[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export const studentService = {
  async listStudentsForUser(currentUser: User, departments: Department[]): Promise<Student[]> {
    const deptMap = new Map(departments.map((d) => [d.id, d]));
    const path = 'students';

    if (currentUser.role === 'student') {
      try {
        const qByUid = query(
          collection(db, path),
          where('userId', '==', currentUser.id),
          limit(5)
        );
        const snapUid = await getDocs(qByUid);
        if (!snapUid.empty) {
          return snapUid.docs.map((d) =>
            mapStudentDoc(d.id, d.data() as Record<string, unknown>, deptMap)
          );
        }

        const qByEmail = query(
          collection(db, path),
          where('email', '==', currentUser.email.trim().toLowerCase()),
          limit(5)
        );
        const snapEmail = await getDocs(qByEmail);
        return snapEmail.docs.map((d) =>
          mapStudentDoc(d.id, d.data() as Record<string, unknown>, deptMap)
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    }

    try {
      const q = query(collection(db, path), orderBy('studentId', 'asc'), limit(200));
      const snap = await getDocs(q);
      return snap.docs.map((d) =>
        mapStudentDoc(d.id, d.data() as Record<string, unknown>, deptMap)
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  async queryStudents(
    params: StudentQueryParams,
    departments: Department[],
    currentUser: User
  ): Promise<PaginatedStudentsResult> {
    const all = await this.listStudentsForUser(currentUser, departments);

    const q = params.search?.trim().toLowerCase() ?? '';
    const filtered = all.filter((s) => {
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !(s.studentId ?? s.rollNumber).toLowerCase().includes(q) &&
        !s.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (params.departmentId && params.departmentId !== 'ALL' && s.departmentId !== params.departmentId) {
        return false;
      }
      if (
        params.academicYear &&
        params.academicYear !== 'ALL' &&
        (s.academicYear ?? 1) !== params.academicYear
      ) {
        return false;
      }
      if (params.semester && params.semester !== 'ALL' && s.semester !== params.semester) {
        return false;
      }
      if (
        params.division &&
        params.division !== 'ALL' &&
        (s.division ?? s.section) !== params.division
      ) {
        return false;
      }
      if (
        params.enrollmentStatus &&
        params.enrollmentStatus !== 'ALL' &&
        (s.enrollmentStatus ?? 'Active') !== params.enrollmentStatus
      ) {
        return false;
      }
      return true;
    });

    const sortDir = params.sortDir === 'desc' ? -1 : 1;
    const sorted = [...filtered].sort((a, b) => {
      if (params.sortBy === 'full_name') {
        return a.name.localeCompare(b.name) * sortDir;
      }
      if (params.sortBy === 'admission_date') {
        return (a.admissionDate ?? '').localeCompare(b.admissionDate ?? '') * sortDir;
      }
      return (a.studentId ?? a.rollNumber).localeCompare(b.studentId ?? b.rollNumber) * sortDir;
    });

    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.max(1, params.pageSize ?? 10);
    const start = (page - 1) * pageSize;

    return {
      students: sorted.slice(start, start + pageSize),
      totalCount: sorted.length,
      page,
      pageSize,
    };
  },

  async checkDuplicateStudent(studentId: string, email: string): Promise<string | null> {
    const normalizedId = studentId.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const path = 'students';

    try {
      const [idSnap, emailSnap] = await Promise.all([
        getDocs(query(collection(db, path), where('studentId', '==', normalizedId), limit(1))),
        getDocs(query(collection(db, path), where('email', '==', normalizedEmail), limit(1))),
      ]);

      if (!idSnap.empty) {
        return `Student ID "${normalizedId}" already exists.`;
      }
      if (!emailSnap.empty) {
        return `Email "${normalizedEmail}" is already assigned to another student.`;
      }
      return null;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  async createStudent(
    input: StudentFormInput,
    departments: Department[],
    actor: User
  ): Promise<{ student: Student }> {
    const deptMap = new Map(departments.map((d) => [d.id, d]));
    const dept = deptMap.get(input.departmentId);
    if (!dept) {
      throw new Error('Select a valid department before creating a student record.');
    }

    const docId = safeDocId('stu', input.studentId);
    const path = `students/${docId}`;

    const payload = {
      userId: null,
      studentId: clampStr(input.studentId, 40),
      rollNumber: clampStr(input.rollNumber, 40),
      fullName: clampStr(input.fullName, 120),
      email: clampStr(input.email.toLowerCase(), 160),
      phone: clampStr(input.phone, 32),
      departmentId: clampStr(input.departmentId, 64),
      departmentName: clampStr(dept.name, 120),
      course: clampStr(input.course, 120),
      academicYear: Math.min(6, Math.max(1, Number(input.academicYear) || 1)),
      semester: Math.min(12, Math.max(1, Number(input.semester) || 1)),
      division: clampStr(input.division.toUpperCase(), 8),
      cgpa: Math.min(10, Math.max(0, Number(input.cgpa ?? 0) || 0)),
      admissionDate: clampStr(input.admissionDate, 32),
      dateOfBirth: input.dateOfBirth ? clampStr(input.dateOfBirth, 32) : null,
      hostelBlock: input.hostelBlock ? clampStr(input.hostelBlock, 120) : null,
      enrollmentStatus: input.enrollmentStatus ?? 'Active',
      createdByUserId: actor.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'students', docId), payload);
      const snap = await getDoc(doc(db, 'students', docId));

      await addDoc(collection(db, 'activity_logs'), {
        actorUserId: actor.id,
        actorName: clampStr(actor.name, 120),
        actorRole: actor.role,
        action: 'Created Student Record',
        module: 'Academics',
        details: clampStr(
          `Added ${payload.fullName} (${payload.studentId}) to ${dept.name}.`,
          600
        ),
        timestamp: serverTimestamp(),
      });

      return {
        student: mapStudentDoc(
          snap.id,
          (snap.data() as Record<string, unknown>) ?? payload,
          deptMap
        ),
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async updateStudent(
    id: string,
    updates: Partial<StudentFormInput>,
    departments: Department[],
    actor: User
  ): Promise<Student> {
    const deptMap = new Map(departments.map((d) => [d.id, d]));
    const path = `students/${id}`;
    const ref = doc(db, 'students', id);

    const dbUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.fullName !== undefined) dbUpdates.fullName = clampStr(updates.fullName, 120);
    if (updates.studentId !== undefined) dbUpdates.studentId = clampStr(updates.studentId, 40);
    if (updates.email !== undefined) dbUpdates.email = clampStr(updates.email.toLowerCase(), 160);
    if (updates.phone !== undefined) dbUpdates.phone = clampStr(updates.phone, 32);
    if (updates.departmentId !== undefined) {
      dbUpdates.departmentId = clampStr(updates.departmentId, 64);
      const dept = deptMap.get(updates.departmentId);
      if (dept) dbUpdates.departmentName = clampStr(dept.name, 120);
    }
    if (updates.course !== undefined) dbUpdates.course = clampStr(updates.course, 120);
    if (updates.academicYear !== undefined) {
      dbUpdates.academicYear = Math.min(6, Math.max(1, Number(updates.academicYear) || 1));
    }
    if (updates.semester !== undefined) {
      dbUpdates.semester = Math.min(12, Math.max(1, Number(updates.semester) || 1));
    }
    if (updates.division !== undefined) {
      dbUpdates.division = clampStr(updates.division.toUpperCase(), 8);
    }
    if (updates.rollNumber !== undefined) dbUpdates.rollNumber = clampStr(updates.rollNumber, 40);
    if (updates.admissionDate !== undefined) {
      dbUpdates.admissionDate = clampStr(updates.admissionDate, 32);
    }
    if (updates.dateOfBirth !== undefined) {
      dbUpdates.dateOfBirth = updates.dateOfBirth ? clampStr(updates.dateOfBirth, 32) : null;
    }
    if (updates.hostelBlock !== undefined) {
      dbUpdates.hostelBlock = updates.hostelBlock ? clampStr(updates.hostelBlock, 120) : null;
    }
    if (updates.cgpa !== undefined) {
      dbUpdates.cgpa = Math.min(10, Math.max(0, Number(updates.cgpa) || 0));
    }
    if (updates.enrollmentStatus !== undefined) {
      dbUpdates.enrollmentStatus = updates.enrollmentStatus;
    }

    try {
      await updateDoc(ref, dbUpdates);
      const snap = await getDoc(ref);

      await addDoc(collection(db, 'activity_logs'), {
        actorUserId: actor.id,
        actorName: clampStr(actor.name, 120),
        actorRole: actor.role,
        action: 'Updated Student Record',
        module: 'Academics',
        details: clampStr(`Updated student record ${id}.`, 600),
        timestamp: serverTimestamp(),
      });

      return mapStudentDoc(
        snap.id,
        (snap.data() as Record<string, unknown>) ?? {},
        deptMap
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async setEnrollmentStatus(
    id: string,
    enrollmentStatus: EnrollmentStatus,
    departments: Department[],
    actor: User
  ): Promise<Student> {
    return this.updateStudent(id, { enrollmentStatus }, departments, actor);
  },

  async deleteStudent(id: string, actor: User): Promise<void> {
    const path = `students/${id}`;
    try {
      await deleteDoc(doc(db, 'students', id));
      await addDoc(collection(db, 'activity_logs'), {
        actorUserId: actor.id,
        actorName: clampStr(actor.name, 120),
        actorRole: actor.role,
        action: 'Deleted Student Record',
        module: 'System',
        details: clampStr(`Permanently removed student document ${id}.`, 600),
        timestamp: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },
};

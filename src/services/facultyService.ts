import {
  addDoc,
  collection,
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
} from '../lib/firebase';
import { Department, Faculty, User } from '../types/campus';

export function mapFacultyDoc(
  id: string,
  row: Record<string, unknown>,
  departmentsById?: Map<string, Department>
): Faculty {
  const deptId = row.departmentId ? String(row.departmentId) : '';
  return {
    id,
    userId: row.userId ? String(row.userId) : null,
    employeeId: String(row.employeeId ?? ''),
    name: String(row.fullName ?? ''),
    email: String(row.email ?? ''),
    phone: row.phone ? String(row.phone) : undefined,
    departmentId: deptId,
    department:
      departmentsById?.get(deptId)?.name ?? String(row.departmentName ?? 'Department'),
    designation: String(row.designation ?? ''),
    specialization: String(row.specialization ?? ''),
    officeLocation: String(row.officeLocation ?? ''),
    assignedServiceDepartmentId: row.assignedServiceDepartmentId
      ? String(row.assignedServiceDepartmentId)
      : undefined,
    status: (row.status as Faculty['status']) ?? 'Active',
  };
}

export interface CreateFacultyInput {
  fullName: string;
  employeeId: string;
  email: string;
  departmentId: string;
  designation: string;
  specialization: string;
  officeLocation: string;
}

export const facultyService = {
  async listFacultyForUser(currentUser: User, departments: Department[]): Promise<Faculty[]> {
    if (currentUser.role === 'student') {
      return [];
    }

    const deptMap = new Map(departments.map((d) => [d.id, d]));
    const path = 'faculty';

    if (currentUser.role === 'faculty') {
      try {
        const qByUid = query(
          collection(db, path),
          where('userId', '==', currentUser.id),
          limit(5)
        );
        const snap = await getDocs(qByUid);
        if (!snap.empty) {
          return snap.docs.map((d) =>
            mapFacultyDoc(d.id, d.data() as Record<string, unknown>, deptMap)
          );
        }

        const qByEmail = query(
          collection(db, path),
          where('email', '==', currentUser.email.trim().toLowerCase()),
          limit(5)
        );
        const emailSnap = await getDocs(qByEmail);
        return emailSnap.docs.map((d) =>
          mapFacultyDoc(d.id, d.data() as Record<string, unknown>, deptMap)
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    }

    try {
      const q = query(collection(db, path), orderBy('employeeId', 'asc'), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) =>
        mapFacultyDoc(d.id, d.data() as Record<string, unknown>, deptMap)
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  async createFaculty(
    input: CreateFacultyInput,
    departments: Department[],
    actor: User
  ): Promise<Faculty> {
    const deptMap = new Map(departments.map((d) => [d.id, d]));
    const dept = deptMap.get(input.departmentId);
    if (!dept) {
      throw new Error('Select a valid department first.');
    }

    const docId = safeDocId('fac', input.employeeId);
    const path = `faculty/${docId}`;

    const payload = {
      userId: null,
      employeeId: clampStr(input.employeeId, 40),
      fullName: clampStr(input.fullName, 120),
      email: clampStr(input.email.toLowerCase(), 160),
      phone: null,
      departmentId: clampStr(input.departmentId, 64),
      departmentName: clampStr(dept.name, 120),
      designation: clampStr(input.designation, 120),
      specialization: clampStr(input.specialization, 200),
      officeLocation: clampStr(input.officeLocation, 160),
      assignedServiceDepartmentId: clampStr(input.departmentId, 64),
      status: 'Active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'faculty', docId), payload);
      const snap = await getDoc(doc(db, 'faculty', docId));

      await addDoc(collection(db, 'activity_logs'), {
        actorUserId: actor.id,
        actorName: clampStr(actor.name, 120),
        actorRole: actor.role,
        action: 'Added Faculty Member',
        module: 'System',
        details: clampStr(
          `Added ${payload.fullName} (${payload.employeeId}) to ${dept.name}.`,
          600
        ),
        timestamp: serverTimestamp(),
      });

      return mapFacultyDoc(
        snap.id,
        (snap.data() as Record<string, unknown>) ?? payload,
        deptMap
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async updateFacultyStatus(
    facultyId: string,
    status: 'Active' | 'On Leave' | 'Inactive',
    departments: Department[]
  ): Promise<Faculty> {
    const deptMap = new Map(departments.map((d) => [d.id, d]));
    const path = `faculty/${facultyId}`;
    const ref = doc(db, 'faculty', facultyId);

    try {
      await updateDoc(ref, { status, updatedAt: serverTimestamp() });
      const snap = await getDoc(ref);
      return mapFacultyDoc(
        snap.id,
        (snap.data() as Record<string, unknown>) ?? {},
        deptMap
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },
};

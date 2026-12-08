import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  clampStr,
  db,
  handleFirestoreError,
  OperationType,
  safeDocId,
} from '../lib/firebase';
import { AttendanceRecord, AttendanceStatus, Student, User } from '../types/campus';

function mapAttendanceDoc(id: string, row: Record<string, unknown>): AttendanceRecord {
  return {
    id,
    studentId: String(row.studentId ?? ''),
    subjectId: String(row.subjectId ?? ''),
    date: String(row.date ?? ''),
    status: (String(row.status ?? 'Present') as AttendanceStatus) || 'Present',
    markedByFacultyId: row.markedByFacultyId ? String(row.markedByFacultyId) : '',
  };
}

export const attendanceService = {
  async listAttendanceForUser(currentUser: User): Promise<AttendanceRecord[]> {
    const path = 'attendance_records';

    if (currentUser.role === 'student') {
      try {
        if (currentUser.linkedStudentId) {
          const q = query(
            collection(db, path),
            where('studentId', '==', currentUser.linkedStudentId),
            limit(300)
          );
          const snap = await getDocs(q);
          return snap.docs.map((d) =>
            mapAttendanceDoc(d.id, d.data() as Record<string, unknown>)
          );
        }

        const qUid = query(
          collection(db, path),
          where('studentUserId', '==', currentUser.id),
          limit(300)
        );
        const snap = await getDocs(qUid);
        return snap.docs.map((d) =>
          mapAttendanceDoc(d.id, d.data() as Record<string, unknown>)
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    }

    try {
      const q = query(collection(db, path), orderBy('date', 'desc'), limit(500));
      const snap = await getDocs(q);
      return snap.docs.map((d) =>
        mapAttendanceDoc(d.id, d.data() as Record<string, unknown>)
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  async saveBatch(
    subjectId: string,
    date: string,
    entries: { studentId: string; status: AttendanceStatus }[],
    actor: User,
    subjectCode: string,
    students: Student[]
  ): Promise<void> {
    const path = 'attendance_records';
    const studentById = new Map(students.map((s) => [s.id, s]));

    try {
      const existingSnap = await getDocs(
        query(
          collection(db, path),
          where('subjectId', '==', subjectId),
          where('date', '==', date),
          limit(200)
        )
      );
      const existingIds = new Set(existingSnap.docs.map((d) => d.id));

      const batch = writeBatch(db);
      entries.forEach((entry) => {
        const docId = safeDocId('att', `${subjectId}_${entry.studentId}_${date}`);
        const ref = doc(db, path, docId);
        const stu = studentById.get(entry.studentId);

        if (existingIds.has(docId)) {
          batch.update(ref, {
            status: entry.status,
            studentUserId: stu?.userId ?? null,
            markedByFacultyId: actor.linkedFacultyId ?? null,
            markedByUserId: actor.id,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            studentId: clampStr(entry.studentId, 64),
            studentUserId: stu?.userId ?? null,
            subjectId: clampStr(subjectId, 64),
            date: clampStr(date, 32),
            status: entry.status,
            markedByFacultyId: actor.linkedFacultyId ?? null,
            markedByUserId: actor.id,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });

      await batch.commit();

      const presentCount = entries.filter((e) => e.status === 'Present').length;
      await addDoc(collection(db, 'activity_logs'), {
        actorUserId: actor.id,
        actorName: clampStr(actor.name, 120),
        actorRole: actor.role,
        action: 'Recorded Class Attendance',
        module: 'Academics',
        details: clampStr(
          `${subjectCode} on ${date}: ${presentCount}/${entries.length} students marked Present.`,
          600
        ),
        timestamp: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },
};

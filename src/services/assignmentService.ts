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
import { Assignment, AssignmentStatus, Subject, User } from '../types/campus';

export const assignmentService = {
  async listAssignmentsForUser(currentUser: User, subjects: Subject[]): Promise<Assignment[]> {
    const subjMap = new Map(subjects.map((s) => [s.id, s]));

    let asgSnap;
    try {
      asgSnap = await getDocs(
        query(collection(db, 'assignments'), orderBy('dueDate', 'asc'), limit(100))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'assignments');
    }

    let subDocs: Array<Record<string, unknown>> = [];
    try {
      if (currentUser.role === 'student') {
        if (currentUser.linkedStudentId) {
          const subSnap = await getDocs(
            query(
              collection(db, 'assignment_submissions'),
              where('studentId', '==', currentUser.linkedStudentId),
              limit(200)
            )
          );
          subDocs = subSnap.docs.map((d) => d.data() as Record<string, unknown>);
        } else {
          const subSnap = await getDocs(
            query(
              collection(db, 'assignment_submissions'),
              where('studentUserId', '==', currentUser.id),
              limit(200)
            )
          );
          subDocs = subSnap.docs.map((d) => d.data() as Record<string, unknown>);
        }
      } else {
        const subSnap = await getDocs(query(collection(db, 'assignment_submissions'), limit(500)));
        subDocs = subSnap.docs.map((d) => d.data() as Record<string, unknown>);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'assignment_submissions');
    }

    const submissionsByAsg = new Map<string, Record<string, AssignmentStatus>>();
    subDocs.forEach((s) => {
      const asgId = String(s.assignmentId ?? '');
      const stuId = String(s.studentId ?? '');
      const st = String(s.status ?? 'Pending') as AssignmentStatus;
      if (!asgId || !stuId) return;
      const current = submissionsByAsg.get(asgId) ?? {};
      current[stuId] = st;
      submissionsByAsg.set(asgId, current);
    });

    return asgSnap.docs.map((d) => {
      const row = d.data() as Record<string, unknown>;
      const subject = subjMap.get(String(row.subjectId ?? ''));
      return {
        id: d.id,
        title: String(row.title ?? ''),
        description: String(row.description ?? ''),
        subjectId: String(row.subjectId ?? ''),
        subjectCode: subject?.code ?? 'COURSE',
        subjectName: subject?.name ?? 'Subject',
        facultyId: row.facultyId ? String(row.facultyId) : '',
        facultyName: String(row.facultyName ?? subject?.facultyName ?? 'Faculty'),
        dueDate: String(row.dueDate ?? ''),
        maxMarks: Number(row.maxMarks ?? 20),
        statusByStudent: submissionsByAsg.get(d.id) ?? {},
        publishedAt: String(row.publishedAt ?? ''),
      };
    });
  },

  async createAssignment(
    payload: {
      title: string;
      description: string;
      subjectId: string;
      dueDate: string;
      maxMarks: number;
    },
    subject: Subject,
    actor: User
  ): Promise<void> {
    const docId = safeDocId('asg', `${subject.code}_${Date.now()}`);
    const path = `assignments/${docId}`;

    try {
      await setDoc(doc(db, 'assignments', docId), {
        title: clampStr(payload.title, 200),
        description: clampStr(payload.description, 2000),
        subjectId: clampStr(payload.subjectId, 64),
        facultyId: actor.linkedFacultyId ?? null,
        facultyName: clampStr(actor.name, 120),
        createdByUserId: actor.id,
        dueDate: clampStr(payload.dueDate, 32),
        maxMarks: Math.min(500, Math.max(1, Number(payload.maxMarks) || 20)),
        publishedAt: new Date().toISOString().split('T')[0],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await Promise.all([
        addDoc(collection(db, 'notifications'), {
          title: clampStr(`New Assignment: ${subject.code}`, 200),
          message: clampStr(
            `${actor.name} published "${payload.title.trim()}" (Due ${payload.dueDate}).`,
            600
          ),
          type: 'assignment',
          targetRoles: ['student'],
          targetUserId: null,
          createdByUserId: actor.id,
          linkView: 'assignments',
          relatedEntityId: docId,
          createdAt: serverTimestamp(),
        }),
        addDoc(collection(db, 'activity_logs'), {
          actorUserId: actor.id,
          actorName: clampStr(actor.name, 120),
          actorRole: actor.role,
          action: 'Published Assignment',
          module: 'Academics',
          details: clampStr(
            `${subject.code}: "${payload.title.trim()}" due ${payload.dueDate}.`,
            600
          ),
          timestamp: serverTimestamp(),
        }),
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async updateStudentStatus(
    assignmentId: string,
    assignmentTitle: string,
    studentId: string,
    nextStatus: AssignmentStatus,
    actor: User,
    studentUserId?: string | null
  ): Promise<void> {
    const subId = safeDocId('sub', `${assignmentId}_${studentId}`);
    const path = `assignment_submissions/${subId}`;
    const ref = doc(db, 'assignment_submissions', subId);

    try {
      const snap = await getDoc(ref);
      const effectiveStudentUid =
        studentUserId !== undefined
          ? studentUserId
          : actor.role === 'student'
          ? actor.id
          : null;

      if (snap.exists()) {
        await updateDoc(ref, {
          status: nextStatus,
          studentUserId: effectiveStudentUid,
          updatedByUserId: actor.id,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          assignmentId: clampStr(assignmentId, 64),
          studentId: clampStr(studentId, 64),
          studentUserId: effectiveStudentUid,
          status: nextStatus,
          updatedByUserId: actor.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await addDoc(collection(db, 'activity_logs'), {
        actorUserId: actor.id,
        actorName: clampStr(actor.name, 120),
        actorRole: actor.role,
        action: `Assignment Marked ${nextStatus}`,
        module: 'Academics',
        details: clampStr(`"${assignmentTitle}" marked ${nextStatus}.`, 600),
        timestamp: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },
};

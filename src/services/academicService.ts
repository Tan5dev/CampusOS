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
  writeBatch,
} from 'firebase/firestore';
import {
  clampStr,
  db,
  handleFirestoreError,
  OperationType,
  safeDocId,
  timestampToIso,
} from '../lib/firebase';
import { createSeedDatabase, DEFAULT_DEPARTMENT_RULES } from '../data/seedData';
import {
  ActivityLog,
  Announcement,
  CampusConfig,
  CampusDatabase,
  CampusEvent,
  CampusRequest,
  Department,
  DepartmentRoutingRule,
  ExamSchedule,
  Notification,
  OperationalDisruptionLevel,
  PriorityLevel,
  RequestActivityEntry,
  RequestCategory,
  RequestStatus,
  SafetyImpactLevel,
  Subject,
  TimetableSlot,
  User,
  UserProfileRecord,
  UserRole,
} from '../types/campus';
import { evaluateRequestIntelligence, refreshRequestsLiveScores } from './intelligenceEngine';
import { studentService } from './studentService';
import { facultyService } from './facultyService';
import { attendanceService } from './attendanceService';
import { assignmentService } from './assignmentService';
import { userProfileService } from './userProfileService';

function mapDepartment(id: string, row: Record<string, unknown>): Department {
  return {
    id,
    code: String(row.code ?? ''),
    name: String(row.name ?? ''),
    headName: String(row.headName ?? ''),
    contactEmail: String(row.contactEmail ?? ''),
    slaHours: Number(row.slaHours ?? 24),
    categoriesHandled: Array.isArray(row.categoriesHandled)
      ? (row.categoriesHandled as RequestCategory[])
      : [],
  };
}

function mapSubject(id: string, row: Record<string, unknown>): Subject {
  return {
    id,
    code: String(row.code ?? ''),
    name: String(row.name ?? ''),
    credits: Number(row.credits ?? 3),
    semester: Number(row.semester ?? 5),
    departmentId: row.departmentId ? String(row.departmentId) : undefined,
    facultyId: row.facultyId ? String(row.facultyId) : '',
    facultyName: String(row.facultyName ?? 'Faculty'),
    room: String(row.room ?? 'TBA'),
  };
}

function mapCampusRequest(id: string, row: Record<string, unknown>): CampusRequest {
  return {
    id: String(row.requestCode ?? id),
    requestCode: String(row.requestCode ?? id),
    title: String(row.title ?? ''),
    description: String(row.description ?? ''),
    category: String(row.category ?? 'Other') as RequestCategory,
    location: String(row.location ?? ''),
    requesterId: String(row.requesterId ?? row.requesterUserId ?? ''),
    requesterUserId: row.requesterUserId ? String(row.requesterUserId) : undefined,
    requesterName: String(row.requesterName ?? ''),
    requesterRole: String(row.requesterRole ?? 'student') as UserRole,
    peopleAffected: Number(row.peopleAffected ?? 1),
    safetyImpact: String(row.safetyImpact ?? 'None') as SafetyImpactLevel,
    operationalDisruption: String(
      row.operationalDisruption ?? 'Minimal'
    ) as OperationalDisruptionLevel,
    priorityScore: Number(row.priorityScore ?? 0),
    priorityLevel: String(row.priorityLevel ?? 'Medium') as PriorityLevel,
    recommendedDepartmentId: row.recommendedDepartmentId
      ? String(row.recommendedDepartmentId)
      : '',
    assignedDepartmentId: row.assignedDepartmentId ? String(row.assignedDepartmentId) : '',
    assignedToName: String(row.assignedToName ?? ''),
    assignedFacultyId: row.assignedFacultyId ? String(row.assignedFacultyId) : undefined,
    status: String(row.status ?? 'Reported') as RequestStatus,
    createdAt: timestampToIso(row.createdAt),
    updatedAt: timestampToIso(row.updatedAt),
    resolvedAt: row.resolvedAt ? String(row.resolvedAt) : undefined,
    resolutionNotes: row.resolutionNotes ? String(row.resolutionNotes) : undefined,
    activityHistory: Array.isArray(row.activityHistory)
      ? (row.activityHistory as RequestActivityEntry[])
      : [],
  };
}

async function fetchScopedRequests(currentUser: User): Promise<CampusRequest[]> {
  const path = 'campus_requests';
  try {
    if (currentUser.role === 'admin') {
      const snap = await getDocs(
        query(collection(db, path), orderBy('createdAt', 'desc'), limit(200))
      );
      return snap.docs.map((d) =>
        mapCampusRequest(d.id, d.data() as Record<string, unknown>)
      );
    }

    if (currentUser.role === 'student') {
      const snap = await getDocs(
        query(
          collection(db, path),
          where('requesterUserId', '==', currentUser.id),
          limit(100)
        )
      );
      return snap.docs
        .map((d) => mapCampusRequest(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    // Faculty: union of own, department, lab-support, and assigned requests
    const queries = [
      getDocs(
        query(
          collection(db, path),
          where('requesterUserId', '==', currentUser.id),
          limit(60)
        )
      ),
      getDocs(
        query(
          collection(db, path),
          where('assignedDepartmentId', '==', 'dept-lab'),
          limit(60)
        )
      ),
    ];

    if (currentUser.departmentId) {
      queries.push(
        getDocs(
          query(
            collection(db, path),
            where('assignedDepartmentId', '==', currentUser.departmentId),
            limit(80)
          )
        )
      );
    }

    if (currentUser.linkedFacultyId) {
      queries.push(
        getDocs(
          query(
            collection(db, path),
            where('assignedFacultyId', '==', currentUser.linkedFacultyId),
            limit(60)
          )
        )
      );
    }

    const snaps = await Promise.all(queries);
    const merged = new Map<string, CampusRequest>();
    snaps.forEach((s) => {
      s.docs.forEach((d) => {
        const mapped = mapCampusRequest(d.id, d.data() as Record<string, unknown>);
        merged.set(mapped.id, mapped);
      });
    });

    return Array.from(merged.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export const academicService = {
  async loadDatabaseForUser(currentUser: User): Promise<CampusDatabase> {
    let deptSnap, subjSnap, ttSnap, examSnap, annSnap, evtSnap, evtActionSnap, notifSnap, readSnap, logSnap, cfgSnap;

    try {
      const annQuery =
        currentUser.role === 'admin'
          ? query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(60))
          : query(
              collection(db, 'announcements'),
              where('targetAudience', 'in', [
                'All Campus',
                currentUser.role === 'student' ? 'Students' : 'Faculty',
              ]),
              limit(60)
            );

      const notifQuery =
        currentUser.role === 'admin'
          ? query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(60))
          : query(
              collection(db, 'notifications'),
              where('targetRoles', 'array-contains', currentUser.role),
              limit(60)
            );

      const logQuery =
        currentUser.role === 'admin'
          ? query(collection(db, 'activity_logs'), orderBy('timestamp', 'desc'), limit(80))
          : query(
              collection(db, 'activity_logs'),
              where('actorUserId', '==', currentUser.id),
              limit(40)
            );

      [
        deptSnap,
        subjSnap,
        ttSnap,
        examSnap,
        annSnap,
        evtSnap,
        evtActionSnap,
        notifSnap,
        readSnap,
        logSnap,
        cfgSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'departments'), orderBy('name', 'asc'), limit(50))),
        getDocs(query(collection(db, 'subjects'), orderBy('code', 'asc'), limit(100))),
        getDocs(query(collection(db, 'timetable_slots'), limit(150))),
        getDocs(query(collection(db, 'exam_schedules'), orderBy('date', 'asc'), limit(100))),
        getDocs(annQuery),
        getDocs(query(collection(db, 'campus_events'), orderBy('date', 'asc'), limit(60))),
        getDocs(
          query(collection(db, 'user_profiles', currentUser.id, 'event_actions'), limit(60))
        ),
        getDocs(notifQuery),
        getDocs(
          query(
            collection(db, 'user_profiles', currentUser.id, 'notification_reads'),
            limit(100)
          )
        ),
        getDocs(logQuery),
        getDoc(doc(db, 'campus_config', 'global')),
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'campus_database_load');
    }

    const departments = deptSnap.docs.map((d) =>
      mapDepartment(d.id, d.data() as Record<string, unknown>)
    );
    const subjects = subjSnap.docs.map((d) =>
      mapSubject(d.id, d.data() as Record<string, unknown>)
    );
    const subjMap = new Map(subjects.map((s) => [s.id, s]));

    const [students, faculty, attendance, assignments, rawRequests] = await Promise.all([
      studentService.listStudentsForUser(currentUser, departments),
      facultyService.listFacultyForUser(currentUser, departments),
      attendanceService.listAttendanceForUser(currentUser),
      assignmentService.listAssignmentsForUser(currentUser, subjects),
      fetchScopedRequests(currentUser),
    ]);

    const facMap = new Map(faculty.map((f) => [f.id, f]));

    const timetable: TimetableSlot[] = ttSnap.docs.map((d) => {
      const row = d.data() as Record<string, unknown>;
      const s = subjMap.get(String(row.subjectId ?? ''));
      const f = row.facultyId ? facMap.get(String(row.facultyId)) : undefined;
      return {
        id: d.id,
        day: row.day as TimetableSlot['day'],
        startTime: String(row.startTime ?? '09:00'),
        endTime: String(row.endTime ?? '10:00'),
        subjectId: String(row.subjectId ?? ''),
        subjectCode: s?.code ?? 'SUB',
        subjectName: s?.name ?? 'Subject',
        facultyId: row.facultyId ? String(row.facultyId) : '',
        facultyName: f?.name ?? s?.facultyName ?? 'Faculty',
        room: String(row.room ?? s?.room ?? 'TBA'),
        type: (row.slotType as TimetableSlot['type']) ?? 'Lecture',
      };
    });

    const exams: ExamSchedule[] = examSnap.docs.map((d) => {
      const row = d.data() as Record<string, unknown>;
      const s = subjMap.get(String(row.subjectId ?? ''));
      return {
        id: d.id,
        subjectId: String(row.subjectId ?? ''),
        subjectCode: s?.code ?? 'SUB',
        subjectName: s?.name ?? 'Subject',
        examType: row.examType as ExamSchedule['examType'],
        date: String(row.date ?? ''),
        startTime: String(row.startTime ?? ''),
        endTime: String(row.endTime ?? ''),
        venue: String(row.venue ?? ''),
        syllabusUnits: String(row.syllabusUnits ?? ''),
      };
    });

    const cfgData = cfgSnap.exists() ? (cfgSnap.data() as Record<string, unknown>) : null;
    const rulesFromDb =
      cfgData &&
      Array.isArray(cfgData.departmentRules) &&
      cfgData.departmentRules.length > 0
        ? (cfgData.departmentRules as DepartmentRoutingRule[])
        : departments.map((d) => {
            const fallback = DEFAULT_DEPARTMENT_RULES.find((r) => r.departmentName === d.name);
            return {
              id: `rule-${d.code.toLowerCase()}`,
              departmentId: d.id,
              departmentName: d.name,
              categories: d.categoriesHandled.length
                ? d.categoriesHandled
                : fallback?.categories ?? [],
              keywords: fallback?.keywords ?? [],
            };
          });

    const config: CampusConfig = {
      attendanceThreshold: Number(cfgData?.attendanceThreshold ?? 75),
      overdueHoursThreshold: Number(cfgData?.overdueHoursThreshold ?? 48),
      departmentRules: rulesFromDb,
    };

    const requests = refreshRequestsLiveScores(rawRequests, config.departmentRules);

    const announcements: Announcement[] = annSnap.docs
      .map((d) => {
        const r = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          title: String(r.title ?? ''),
          content: String(r.content ?? ''),
          category: r.category as Announcement['category'],
          priority: r.priority as Announcement['priority'],
          authorName: String(r.authorName ?? ''),
          authorRole: r.authorRole as UserRole,
          createdAt: timestampToIso(r.createdAt),
          targetAudience: r.targetAudience as Announcement['targetAudience'],
          isDemoData: false,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const eventActionsMap = new Map<string, { bookmarked: boolean; registered: boolean }>();
    evtActionSnap.docs.forEach((d) => {
      const r = d.data() as Record<string, unknown>;
      eventActionsMap.set(d.id, {
        bookmarked: Boolean(r.bookmarked),
        registered: Boolean(r.registered),
      });
    });

    const events: CampusEvent[] = evtSnap.docs.map((d) => {
      const r = d.data() as Record<string, unknown>;
      const action = eventActionsMap.get(d.id);
      return {
        id: d.id,
        title: String(r.title ?? ''),
        description: String(r.description ?? ''),
        category: r.category as CampusEvent['category'],
        organizer: String(r.organizer ?? ''),
        date: String(r.date ?? ''),
        time: String(r.time ?? ''),
        venue: String(r.venue ?? ''),
        capacity: Number(r.capacity ?? 100),
        registeredCount: Number(r.registeredCount ?? 0),
        bookmarkedByUserIds: action?.bookmarked ? [currentUser.id] : [],
        registeredUserIds: action?.registered ? [currentUser.id] : [],
        isDemoData: false,
      };
    });

    const readIds = new Set(readSnap.docs.map((d) => d.id));
    const notifications: Notification[] = notifSnap.docs
      .map((d) => {
        const r = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          title: String(r.title ?? ''),
          message: String(r.message ?? ''),
          type: r.type as Notification['type'],
          targetRoles: Array.isArray(r.targetRoles)
            ? (r.targetRoles as UserRole[])
            : (['student', 'faculty', 'admin'] as UserRole[]),
          targetUserId: r.targetUserId ? String(r.targetUserId) : undefined,
          read: readIds.has(d.id),
          createdAt: timestampToIso(r.createdAt),
          linkView: r.linkView ? String(r.linkView) : undefined,
          relatedEntityId: r.relatedEntityId ? String(r.relatedEntityId) : undefined,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const activityLogs: ActivityLog[] = logSnap.docs
      .map((d) => {
        const r = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          timestamp: timestampToIso(r.timestamp),
          actorName: String(r.actorName ?? ''),
          actorRole: r.actorRole as UserRole,
          action: String(r.action ?? ''),
          module: r.module as ActivityLog['module'],
          details: String(r.details ?? ''),
        };
      })
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    let userProfiles: UserProfileRecord[] | undefined;
    if (currentUser.role === 'admin') {
      userProfiles = await userProfileService.listAllProfiles().catch(() => undefined);
    }

    return {
      schemaVersion: 3,
      lastUpdated: new Date().toISOString(),
      users: [currentUser],
      userProfiles,
      students,
      faculty,
      departments,
      requests,
      subjects,
      timetable,
      attendance,
      assignments,
      exams,
      announcements,
      events,
      notifications,
      activityLogs,
      config,
    };
  },

  async createCampusRequest(
    campusDb: CampusDatabase,
    payload: {
      title: string;
      description: string;
      category: RequestCategory;
      location: string;
      peopleAffected: number;
      safetyImpact: SafetyImpactLevel;
      operationalDisruption: OperationalDisruptionLevel;
    },
    actor: User
  ): Promise<string> {
    const now = new Date().toISOString();
    const year = new Date().getFullYear();
    const suffix = Math.floor(1000 + Math.random() * 9000);
    const requestCode = `REQ-${year}-${suffix}`;
    const docId = safeDocId('req', requestCode);

    const intel = evaluateRequestIntelligence(
      {
        title: payload.title,
        description: payload.description,
        category: payload.category,
        peopleAffected: payload.peopleAffected,
        safetyImpact: payload.safetyImpact,
        operationalDisruption: payload.operationalDisruption,
        createdAt: now,
        status: 'Reported',
      },
      campusDb.config.departmentRules
    );

    const recDept =
      campusDb.departments.find((d) => d.id === intel.recommendedDepartmentId) ??
      campusDb.departments[0];

    const history: RequestActivityEntry[] = [
      {
        id: `hist-${Date.now()}`,
        timestamp: now,
        actorName: clampStr(actor.name, 120),
        actorRole: actor.role,
        action: 'Request Reported',
        note: `Signal evaluated: ${intel.priorityScore}/100 (${intel.priorityLevel}). Recommended ${
          recDept?.name ?? 'Operations'
        }.`,
      },
    ];

    try {
      await setDoc(doc(db, 'campus_requests', docId), {
        requestCode,
        title: clampStr(payload.title, 200),
        description: clampStr(payload.description, 2000),
        category: clampStr(payload.category, 64),
        location: clampStr(payload.location, 160),
        requesterUserId: actor.id,
        requesterId: actor.linkedStudentId ?? actor.linkedFacultyId ?? actor.id,
        requesterName: clampStr(actor.name, 120),
        requesterRole: actor.role,
        peopleAffected: Math.min(10000, Math.max(1, Number(payload.peopleAffected) || 1)),
        safetyImpact: payload.safetyImpact,
        operationalDisruption: payload.operationalDisruption,
        priorityScore: intel.priorityScore,
        priorityLevel: intel.priorityLevel,
        recommendedDepartmentId: recDept?.id ?? null,
        assignedDepartmentId: recDept?.id ?? null,
        assignedToName: clampStr(recDept?.headName ?? 'Department Lead', 120),
        assignedFacultyId: null,
        status: 'Reported',
        resolvedAt: null,
        resolutionNotes: null,
        activityHistory: history,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await Promise.all([
        addDoc(collection(db, 'notifications'), {
          title: clampStr(`${intel.priorityLevel} Request Reported (${requestCode})`, 200),
          message: clampStr(
            `${actor.name} reported "${payload.title.trim()}" at ${payload.location.trim()}.`,
            600
          ),
          type: 'request',
          targetRoles: ['admin', 'faculty'],
          targetUserId: null,
          createdByUserId: actor.id,
          linkView: 'campus-desk',
          relatedEntityId: requestCode,
          createdAt: serverTimestamp(),
        }),
        addDoc(collection(db, 'activity_logs'), {
          actorUserId: actor.id,
          actorName: clampStr(actor.name, 120),
          actorRole: actor.role,
          action: 'Submitted Campus Request',
          module: 'Campus Desk',
          details: clampStr(
            `${requestCode}: "${payload.title.trim()}" · Score ${intel.priorityScore}/100.`,
            600
          ),
          timestamp: serverTimestamp(),
        }),
      ]);

      return requestCode;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `campus_requests/${docId}`);
    }
  },

  async updateCampusRequestWorkflow(
    campusDb: CampusDatabase,
    requestCode: string,
    updates: {
      status?: RequestStatus;
      assignedDepartmentId?: string;
      assignedToName?: string;
      resolutionNotes?: string;
    },
    actor: User
  ): Promise<void> {
    const existing = campusDb.requests.find(
      (r) => r.id === requestCode || r.requestCode === requestCode
    );
    if (!existing) throw new Error('Request not found.');

    const path = 'campus_requests';
    let docId = '';
    try {
      const snap = await getDocs(
        query(
          collection(db, path),
          where('requestCode', '==', existing.requestCode ?? requestCode),
          limit(1)
        )
      );
      if (snap.empty) {
        throw new Error('Request document not found in Firestore.');
      }
      docId = snap.docs[0].id;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `${path}/${requestCode}`);
    }

    const now = new Date().toISOString();
    const nextStatus = updates.status ?? existing.status;
    const nextDeptId = updates.assignedDepartmentId ?? existing.assignedDepartmentId;
    const deptObj = campusDb.departments.find((d) => d.id === nextDeptId);
    const nextAssignee =
      updates.assignedToName ??
      (updates.assignedDepartmentId && deptObj ? deptObj.headName : existing.assignedToName);

    const historyEntries = [...existing.activityHistory].slice(-27);
    if (
      updates.assignedDepartmentId &&
      updates.assignedDepartmentId !== existing.assignedDepartmentId
    ) {
      historyEntries.push({
        id: `hist-${Date.now()}-dept`,
        timestamp: now,
        actorName: actor.name,
        actorRole: actor.role,
        action: `Assigned to ${deptObj?.name ?? nextDeptId}`,
        note: `Owner set to ${nextAssignee}`,
      });
    }
    if (updates.status && updates.status !== existing.status) {
      historyEntries.push({
        id: `hist-${Date.now()}-st`,
        timestamp: now,
        actorName: actor.name,
        actorRole: actor.role,
        action: `Status updated to ${updates.status}`,
        note: updates.resolutionNotes?.trim() || undefined,
      });
    } else if (
      updates.resolutionNotes &&
      updates.resolutionNotes !== existing.resolutionNotes
    ) {
      historyEntries.push({
        id: `hist-${Date.now()}-note`,
        timestamp: now,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'Updated Resolution Notes',
        note: updates.resolutionNotes.trim(),
      });
    }

    const updatePayload: Record<string, unknown> = {
      status: nextStatus,
      resolutionNotes:
        updates.resolutionNotes !== undefined
          ? clampStr(updates.resolutionNotes, 1000) || null
          : existing.resolutionNotes ?? null,
      resolvedAt: nextStatus === 'Resolved' ? existing.resolvedAt ?? now : null,
      activityHistory: historyEntries,
      updatedAt: serverTimestamp(),
    };

    if (actor.role === 'admin') {
      updatePayload.assignedDepartmentId = nextDeptId || null;
      updatePayload.assignedToName = clampStr(nextAssignee, 120);
    }

    try {
      await updateDoc(doc(db, path, docId), updatePayload);
      await addDoc(collection(db, 'activity_logs'), {
        actorUserId: actor.id,
        actorName: clampStr(actor.name, 120),
        actorRole: actor.role,
        action: updates.status
          ? `Updated Request Status (${updates.status})`
          : 'Updated Request Assignment',
        module: 'Campus Desk',
        details: clampStr(`${requestCode}: "${existing.title}"`, 600),
        timestamp: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${path}/${docId}`);
    }
  },

  async publishAnnouncement(
    payload: Omit<
      Announcement,
      'id' | 'createdAt' | 'authorName' | 'authorRole' | 'isDemoData'
    >,
    actor: User
  ): Promise<void> {
    const docId = safeDocId('ann', `${Date.now()}`);
    try {
      await setDoc(doc(db, 'announcements', docId), {
        title: clampStr(payload.title, 200),
        content: clampStr(payload.content, 3000),
        category: clampStr(payload.category, 40),
        priority: payload.priority,
        authorUserId: actor.id,
        authorName: clampStr(actor.name, 120),
        authorRole: actor.role,
        targetAudience: payload.targetAudience,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const targetRoles: UserRole[] =
        payload.targetAudience === 'Students'
          ? ['student', 'admin']
          : payload.targetAudience === 'Faculty'
          ? ['faculty', 'admin']
          : ['student', 'faculty', 'admin'];

      await Promise.all([
        addDoc(collection(db, 'notifications'), {
          title: clampStr(`Announcement: ${payload.title.trim()}`, 200),
          message: clampStr(payload.content.trim().slice(0, 140), 600),
          type: 'announcement',
          targetRoles,
          targetUserId: null,
          createdByUserId: actor.id,
          linkView: 'campus-connect',
          relatedEntityId: docId,
          createdAt: serverTimestamp(),
        }),
        addDoc(collection(db, 'activity_logs'), {
          actorUserId: actor.id,
          actorName: clampStr(actor.name, 120),
          actorRole: actor.role,
          action: 'Published Announcement',
          module: 'Campus Connect',
          details: clampStr(`"${payload.title.trim()}" (${payload.priority}).`, 600),
          timestamp: serverTimestamp(),
        }),
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `announcements/${docId}`);
    }
  },

  async createCampusEvent(
    payload: Omit<
      CampusEvent,
      'id' | 'registeredCount' | 'bookmarkedByUserIds' | 'registeredUserIds' | 'isDemoData'
    >,
    actor: User
  ): Promise<void> {
    const docId = safeDocId('evt', `${Date.now()}`);
    try {
      await setDoc(doc(db, 'campus_events', docId), {
        title: clampStr(payload.title, 200),
        description: clampStr(payload.description, 2000),
        category: clampStr(payload.category, 48),
        organizer: clampStr(payload.organizer, 120),
        date: clampStr(payload.date, 32),
        time: clampStr(payload.time, 48),
        venue: clampStr(payload.venue, 160),
        capacity: Math.min(10000, Math.max(1, Number(payload.capacity) || 100)),
        registeredCount: 0,
        createdByUserId: actor.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await Promise.all([
        addDoc(collection(db, 'notifications'), {
          title: clampStr(`New Campus Event: ${payload.title.trim()}`, 200),
          message: clampStr(
            `${payload.category} on ${payload.date} at ${payload.venue}.`,
            600
          ),
          type: 'announcement',
          targetRoles: ['student', 'faculty', 'admin'],
          targetUserId: null,
          createdByUserId: actor.id,
          linkView: 'campus-connect',
          relatedEntityId: docId,
          createdAt: serverTimestamp(),
        }),
        addDoc(collection(db, 'activity_logs'), {
          actorUserId: actor.id,
          actorName: clampStr(actor.name, 120),
          actorRole: actor.role,
          action: 'Created Campus Event',
          module: 'Campus Connect',
          details: clampStr(
            `"${payload.title.trim()}" scheduled for ${payload.date}.`,
            600
          ),
          timestamp: serverTimestamp(),
        }),
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `campus_events/${docId}`);
    }
  },

  async toggleEventBookmark(event: CampusEvent, userId: string): Promise<void> {
    const actionRef = doc(db, 'user_profiles', userId, 'event_actions', event.id);
    const isBookmarked = event.bookmarkedByUserIds.includes(userId);
    const isRegistered = event.registeredUserIds.includes(userId);
    try {
      await setDoc(actionRef, {
        eventId: event.id,
        userId,
        bookmarked: !isBookmarked,
        registered: isRegistered,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `user_profiles/${userId}/event_actions/${event.id}`
      );
    }
  },

  async toggleEventRegistration(event: CampusEvent, user: User): Promise<void> {
    const isRegistered = event.registeredUserIds.includes(user.id);
    const isBookmarked = event.bookmarkedByUserIds.includes(user.id);
    const nextRegistered = !isRegistered;
    const nextCount = nextRegistered
      ? Math.min(event.capacity, event.registeredCount + 1)
      : Math.max(0, event.registeredCount - 1);

    if (nextRegistered && event.registeredCount >= event.capacity) {
      throw new Error('This campus event has reached full capacity.');
    }

    const batch = writeBatch(db);
    const actionRef = doc(db, 'user_profiles', user.id, 'event_actions', event.id);
    const eventRef = doc(db, 'campus_events', event.id);

    batch.set(actionRef, {
      eventId: event.id,
      userId: user.id,
      bookmarked: isBookmarked,
      registered: nextRegistered,
      updatedAt: serverTimestamp(),
    });
    batch.update(eventRef, {
      registeredCount: nextCount,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `campus_events/${event.id}`);
    }
  },

  async markNotificationRead(notificationId: string, userId: string): Promise<void> {
    const path = `user_profiles/${userId}/notification_reads/${notificationId}`;
    try {
      await setDoc(doc(db, 'user_profiles', userId, 'notification_reads', notificationId), {
        notificationId,
        userId,
        readAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async markAllNotificationsRead(notifications: Notification[], userId: string): Promise<void> {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length === 0) return;

    const batch = writeBatch(db);
    unreadIds.slice(0, 100).forEach((id) => {
      batch.set(doc(db, 'user_profiles', userId, 'notification_reads', id), {
        notificationId: id,
        userId,
        readAt: serverTimestamp(),
      });
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `user_profiles/${userId}/notification_reads`
      );
    }
  },

  async saveCampusConfig(config: CampusConfig, actor: User): Promise<void> {
    const path = 'campus_config/global';
    const ref = doc(db, 'campus_config', 'global');
    try {
      const existingSnap = await getDoc(ref);
      const payload = {
        attendanceThreshold: Math.min(95, Math.max(50, Number(config.attendanceThreshold) || 75)),
        overdueHoursThreshold: Math.min(240, Math.max(4, Number(config.overdueHoursThreshold) || 48)),
        departmentRules: config.departmentRules.slice(0, 20),
        updatedByUserId: actor.id,
        updatedAt: serverTimestamp(),
      };

      if (existingSnap.exists()) {
        await updateDoc(ref, payload);
      } else {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }

      await addDoc(collection(db, 'activity_logs'), {
        actorUserId: actor.id,
        actorName: clampStr(actor.name, 120),
        actorRole: actor.role,
        action: 'Updated Intelligence & Threshold Settings',
        module: 'System',
        details: clampStr(
          `Attendance threshold: ${payload.attendanceThreshold}%, SLA threshold: ${payload.overdueHoursThreshold}h.`,
          600
        ),
        timestamp: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  /**
   * Admin-only guarded demo migration: transfers existing CampusOS demo datasets
   * safely into Firestore without duplicating records.
   */
  async migrateDemoDataToFirestore(actor: User): Promise<void> {
    if (actor.role !== 'admin') {
      throw new Error('Only administrators can initialize CampusOS datasets in Firestore.');
    }

    try {
      const existingDepts = await getDocs(query(collection(db, 'departments'), limit(1)));
      if (!existingDepts.empty) {
        throw new Error('CampusOS departments already exist in Cloud Firestore.');
      }

      const seed = createSeedDatabase();

      // Batch 0: Departments and global config (must commit cleanly before dependent records)
      const batch0 = writeBatch(db);

      seed.departments.forEach((d) => {
        batch0.set(doc(db, 'departments', d.id), {
          code: clampStr(d.code, 16),
          name: clampStr(d.name, 120),
          headName: clampStr(d.headName, 120),
          contactEmail: clampStr(d.contactEmail, 160),
          slaHours: d.slaHours,
          categoriesHandled: d.categoriesHandled.slice(0, 10),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      batch0.set(doc(db, 'campus_config', 'global'), {
        attendanceThreshold: seed.config.attendanceThreshold,
        overdueHoursThreshold: seed.config.overdueHoursThreshold,
        departmentRules: seed.config.departmentRules.slice(0, 20),
        updatedByUserId: actor.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch0.commit();

      // Batch 1: Subjects and Faculty
      const batch1 = writeBatch(db);

      seed.faculty.forEach((f) => {
        batch1.set(doc(db, 'faculty', f.id), {
          userId: null,
          employeeId: clampStr(f.employeeId, 40),
          fullName: clampStr(f.name, 120),
          email: clampStr(f.email.toLowerCase(), 160),
          phone: null,
          departmentId: 'dept-acad',
          departmentName: clampStr(f.department, 120),
          designation: clampStr(f.designation, 120),
          specialization: clampStr(f.specialization, 200),
          officeLocation: clampStr(f.officeLocation, 160),
          assignedServiceDepartmentId: f.assignedServiceDepartmentId ?? 'dept-acad',
          status: 'Active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      seed.subjects.forEach((s) => {
        batch1.set(doc(db, 'subjects', s.id), {
          code: clampStr(s.code, 24),
          name: clampStr(s.name, 160),
          credits: s.credits,
          semester: s.semester,
          departmentId: 'dept-acad',
          facultyId: s.facultyId,
          facultyName: clampStr(s.facultyName, 120),
          room: clampStr(s.room, 80),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await batch1.commit();

      // Batch 2: Students, Timetable, Exams, Assignments, Announcements, Events, Requests
      const batch2 = writeBatch(db);

      seed.students.forEach((s) => {
        batch2.set(doc(db, 'students', s.id), {
          userId: null,
          studentId: clampStr(s.rollNumber, 40),
          rollNumber: clampStr(s.rollNumber, 40),
          fullName: clampStr(s.name, 120),
          email: clampStr(s.email.toLowerCase(), 160),
          phone: clampStr(s.phone, 32),
          departmentId: 'dept-acad',
          departmentName: clampStr(s.department, 120),
          course: 'B.Tech Computer Science & Engineering',
          academicYear: 3,
          semester: s.semester,
          division: clampStr(s.section, 8),
          cgpa: s.cgpa,
          admissionDate: '2024-08-01',
          dateOfBirth: null,
          hostelBlock: s.hostelBlock ? clampStr(s.hostelBlock, 120) : null,
          enrollmentStatus: 'Active',
          createdByUserId: actor.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      seed.timetable.forEach((t) => {
        batch2.set(doc(db, 'timetable_slots', t.id), {
          day: t.day,
          startTime: t.startTime,
          endTime: t.endTime,
          subjectId: t.subjectId,
          facultyId: t.facultyId,
          room: clampStr(t.room, 80),
          slotType: t.type,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      seed.exams.forEach((ex) => {
        batch2.set(doc(db, 'exam_schedules', ex.id), {
          subjectId: ex.subjectId,
          examType: ex.examType,
          date: ex.date,
          startTime: ex.startTime,
          endTime: ex.endTime,
          venue: clampStr(ex.venue, 120),
          syllabusUnits: clampStr(ex.syllabusUnits, 400),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      seed.assignments.forEach((a) => {
        batch2.set(doc(db, 'assignments', a.id), {
          title: clampStr(a.title, 200),
          description: clampStr(a.description, 2000),
          subjectId: a.subjectId,
          facultyId: a.facultyId,
          facultyName: clampStr(a.facultyName, 120),
          createdByUserId: actor.id,
          dueDate: a.dueDate,
          maxMarks: a.maxMarks,
          publishedAt: a.publishedAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      seed.announcements.forEach((ann) => {
        batch2.set(doc(db, 'announcements', ann.id), {
          title: clampStr(ann.title, 200),
          content: clampStr(ann.content, 3000),
          category: clampStr(ann.category, 40),
          priority: ann.priority,
          authorUserId: actor.id,
          authorName: clampStr(ann.authorName, 120),
          authorRole: actor.role,
          targetAudience: ann.targetAudience,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      seed.events.forEach((ev) => {
        batch2.set(doc(db, 'campus_events', ev.id), {
          title: clampStr(ev.title, 200),
          description: clampStr(ev.description, 2000),
          category: clampStr(ev.category, 48),
          organizer: clampStr(ev.organizer, 120),
          date: ev.date,
          time: clampStr(ev.time, 48),
          venue: clampStr(ev.venue, 160),
          capacity: ev.capacity,
          registeredCount: 0,
          createdByUserId: actor.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      seed.requests.forEach((r) => {
        batch2.set(doc(db, 'campus_requests', safeDocId('req', r.id)), {
          requestCode: r.id,
          title: clampStr(r.title, 200),
          description: clampStr(r.description, 2000),
          category: clampStr(r.category, 64),
          location: clampStr(r.location, 160),
          requesterUserId: actor.id,
          requesterId: r.requesterId,
          requesterName: clampStr(r.requesterName, 120),
          requesterRole: r.requesterRole,
          peopleAffected: r.peopleAffected,
          safetyImpact: r.safetyImpact,
          operationalDisruption: r.operationalDisruption,
          priorityScore: r.priorityScore,
          priorityLevel: r.priorityLevel,
          recommendedDepartmentId: r.recommendedDepartmentId || null,
          assignedDepartmentId: r.assignedDepartmentId || null,
          assignedToName: clampStr(r.assignedToName, 120),
          assignedFacultyId: r.assignedFacultyId ?? null,
          status: r.status,
          resolvedAt: r.resolvedAt ?? null,
          resolutionNotes: r.resolutionNotes ? clampStr(r.resolutionNotes, 1000) : null,
          activityHistory: r.activityHistory.slice(0, 30),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await batch2.commit();

      // Batch 3: Sample Attendance & Assignment Submissions (quota-conscious slice across all 20 students)
      const batch3 = writeBatch(db);
      const recentDates = Array.from(new Set(seed.attendance.map((a) => a.date)))
        .sort()
        .slice(-4);
      const recentAttendance = seed.attendance.filter((a) => recentDates.includes(a.date));

      recentAttendance.slice(0, 240).forEach((att) => {
        batch3.set(doc(db, 'attendance_records', safeDocId('att', att.id)), {
          studentId: att.studentId,
          studentUserId: null,
          subjectId: att.subjectId,
          date: att.date,
          status: att.status,
          markedByFacultyId: att.markedByFacultyId,
          markedByUserId: actor.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const submissionEntries: Array<{ asgId: string; stuId: string; st: string }> = [];
      seed.assignments.slice(0, 6).forEach((asg) => {
        Object.entries(asg.statusByStudent).forEach(([stuId, st]) => {
          submissionEntries.push({ asgId: asg.id, stuId, st });
        });
      });

      submissionEntries.slice(0, 120).forEach(({ asgId, stuId, st }) => {
        const subId = safeDocId('sub', `${asgId}_${stuId}`);
        batch3.set(doc(db, 'assignment_submissions', subId), {
          assignmentId: asgId,
          studentId: stuId,
          studentUserId: null,
          status: st,
          updatedByUserId: actor.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      batch3.set(doc(collection(db, 'activity_logs')), {
        actorUserId: actor.id,
        actorName: clampStr(actor.name, 120),
        actorRole: actor.role,
        action: 'Migrated CampusOS Demo Dataset to Firestore',
        module: 'System',
        details: clampStr(
          `Seeded ${seed.departments.length} departments, ${seed.students.length} students, ${seed.faculty.length} faculty, ${seed.subjects.length} subjects, and ${seed.requests.length} requests.`,
          600
        ),
        timestamp: serverTimestamp(),
      });

      await batch3.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'demo_migration');
    }
  },
};

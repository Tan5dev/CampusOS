import { createSeedDatabase, CURRENT_SCHEMA_VERSION } from '../data/seedData';
import {
  ActivityLog,
  Announcement,
  Assignment,
  AssignmentStatus,
  AttendanceRecord,
  AttendanceStatus,
  CampusConfig,
  CampusDatabase,
  CampusEvent,
  CampusRequest,
  Notification,
  OperationalDisruptionLevel,
  RequestCategory,
  RequestStatus,
  SafetyImpactLevel,
  User,
} from '../types/campus';
import { evaluateRequestIntelligence, refreshRequestsLiveScores } from './intelligenceEngine';

const STORAGE_KEY = 'campusos_db_v1';
const ACTIVE_USER_KEY = 'campusos_active_role_v1';

/**
 * Storage Adapter interface so LocalStorage can be cleanly swapped with a
 * Supabase client adapter later without changing UI components.
 */
export interface CampusStorageAdapter {
  load(): CampusDatabase;
  save(db: CampusDatabase): void;
  reset(): CampusDatabase;
  exportJSON(): string;
  importJSON(json: string): CampusDatabase;
}

class LocalStorageCampusAdapter implements CampusStorageAdapter {
  load(): CampusDatabase {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = createSeedDatabase();
        this.save(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw) as CampusDatabase;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.requests) || !parsed.config) {
        const seeded = createSeedDatabase();
        this.save(seeded);
        return seeded;
      }
      // Recalculate live waiting-time priority scores on load
      parsed.requests = refreshRequestsLiveScores(parsed.requests, parsed.config.departmentRules);
      return parsed;
    } catch {
      const seeded = createSeedDatabase();
      this.save(seeded);
      return seeded;
    }
  }

  save(db: CampusDatabase): void {
    const updated: CampusDatabase = {
      ...db,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      lastUpdated: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }

  reset(): CampusDatabase {
    const seeded = createSeedDatabase();
    this.save(seeded);
    return seeded;
  }

  exportJSON(): string {
    const current = this.load();
    return JSON.stringify(current, null, 2);
  }

  importJSON(json: string): CampusDatabase {
    const parsed = JSON.parse(json) as Partial<CampusDatabase>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.students) ||
      !Array.isArray(parsed.requests) ||
      !Array.isArray(parsed.departments) ||
      !parsed.config
    ) {
      throw new Error('Invalid CampusOS JSON backup structure. Required collections are missing.');
    }
    const migrated: CampusDatabase = {
      ...createSeedDatabase(),
      ...parsed,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      lastUpdated: new Date().toISOString(),
    };
    migrated.requests = refreshRequestsLiveScores(migrated.requests, migrated.config.departmentRules);
    this.save(migrated);
    return migrated;
  }
}

export const storageAdapter: CampusStorageAdapter = new LocalStorageCampusAdapter();

export function loadActiveUserId(users: User[]): string {
  const saved = localStorage.getItem(ACTIVE_USER_KEY);
  if (saved && users.some((u) => u.id === saved)) {
    return saved;
  }
  return users[0]?.id ?? 'usr-student-1';
}

export function saveActiveUserId(userId: string): void {
  localStorage.setItem(ACTIVE_USER_KEY, userId);
}

export function generateRequestId(existingRequests: CampusRequest[]): string {
  const year = new Date().getFullYear();
  let maxSeq = 1000;
  existingRequests.forEach((r) => {
    const match = r.id.match(/REQ-\d{4}-(\d+)/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxSeq) maxSeq = num;
    }
  });
  return `REQ-${year}-${maxSeq + 1}`;
}

export interface CreateRequestPayload {
  title: string;
  description: string;
  category: RequestCategory;
  location: string;
  peopleAffected: number;
  safetyImpact: SafetyImpactLevel;
  operationalDisruption: OperationalDisruptionLevel;
}

export function createCampusRequest(
  db: CampusDatabase,
  payload: CreateRequestPayload,
  actor: User
): CampusDatabase {
  const now = new Date().toISOString();
  const id = generateRequestId(db.requests);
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
    db.config.departmentRules
  );

  const recDept = db.departments.find((d) => d.id === intel.recommendedDepartmentId) ?? db.departments[0];
  const requesterId = actor.linkedStudentId ?? actor.linkedFacultyId ?? actor.id;

  const newRequest: CampusRequest = {
    id,
    title: payload.title.trim(),
    description: payload.description.trim(),
    category: payload.category,
    location: payload.location.trim(),
    requesterId,
    requesterName: actor.name,
    requesterRole: actor.role,
    peopleAffected: payload.peopleAffected,
    safetyImpact: payload.safetyImpact,
    operationalDisruption: payload.operationalDisruption,
    priorityScore: intel.priorityScore,
    priorityLevel: intel.priorityLevel,
    recommendedDepartmentId: recDept.id,
    assignedDepartmentId: recDept.id,
    assignedToName: recDept.headName,
    status: 'Reported',
    createdAt: now,
    updatedAt: now,
    activityHistory: [
      {
        id: `hist-${Date.now()}`,
        timestamp: now,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'Request Reported',
        note: `Signal evaluated: ${intel.priorityScore}/100 (${intel.priorityLevel}). Recommended ${recDept.name}.`,
      },
    ],
  };

  const notif: Notification = {
    id: `notif-${Date.now()}`,
    title: `${intel.priorityLevel} Request Reported (${id})`,
    message: `${actor.name} reported "${newRequest.title}" at ${newRequest.location}. Recommended: ${recDept.name}.`,
    type: 'request',
    targetRoles: ['admin', 'faculty'],
    read: false,
    createdAt: now,
    linkView: 'campus-desk',
    relatedEntityId: id,
  };

  const log: ActivityLog = {
    id: `act-${Date.now()}`,
    timestamp: now,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'Submitted Campus Request',
    module: 'Campus Desk',
    details: `${id}: "${newRequest.title}" · Score ${intel.priorityScore}/100 (${intel.priorityLevel}).`,
  };

  const nextDb: CampusDatabase = {
    ...db,
    requests: [newRequest, ...db.requests],
    notifications: [notif, ...db.notifications],
    activityLogs: [log, ...db.activityLogs],
  };
  storageAdapter.save(nextDb);
  return nextDb;
}

export function updateCampusRequestWorkflow(
  db: CampusDatabase,
  requestId: string,
  updates: {
    status?: RequestStatus;
    assignedDepartmentId?: string;
    assignedToName?: string;
    resolutionNotes?: string;
  },
  actor: User
): CampusDatabase {
  const now = new Date().toISOString();
  let updatedTitle = '';
  let statusChangedTo: RequestStatus | undefined;

  const nextRequests = db.requests.map((req) => {
    if (req.id !== requestId) return req;
    updatedTitle = req.title;
    const nextStatus = updates.status ?? req.status;
    const nextDeptId = updates.assignedDepartmentId ?? req.assignedDepartmentId;
    const deptObj = db.departments.find((d) => d.id === nextDeptId);
    const nextAssignee = updates.assignedToName ?? (updates.assignedDepartmentId && deptObj ? deptObj.headName : req.assignedToName);

    const historyEntries = [...req.activityHistory];

    if (updates.assignedDepartmentId && updates.assignedDepartmentId !== req.assignedDepartmentId) {
      historyEntries.push({
        id: `hist-${Date.now()}-dept`,
        timestamp: now,
        actorName: actor.name,
        actorRole: actor.role,
        action: `Assigned to ${deptObj?.name ?? nextDeptId}`,
        note: `Owner set to ${nextAssignee}`,
      });
    }

    if (updates.status && updates.status !== req.status) {
      statusChangedTo = updates.status;
      historyEntries.push({
        id: `hist-${Date.now()}-st`,
        timestamp: now,
        actorName: actor.name,
        actorRole: actor.role,
        action: `Status updated to ${updates.status}`,
        note: updates.resolutionNotes?.trim() || undefined,
      });
    } else if (updates.resolutionNotes && updates.resolutionNotes !== req.resolutionNotes) {
      historyEntries.push({
        id: `hist-${Date.now()}-note`,
        timestamp: now,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'Updated Resolution Notes',
        note: updates.resolutionNotes.trim(),
      });
    }

    return {
      ...req,
      status: nextStatus,
      assignedDepartmentId: nextDeptId,
      assignedToName: nextAssignee,
      resolutionNotes: updates.resolutionNotes !== undefined ? updates.resolutionNotes : req.resolutionNotes,
      updatedAt: now,
      resolvedAt: nextStatus === 'Resolved' ? req.resolvedAt ?? now : undefined,
      activityHistory: historyEntries,
    };
  });

  const nextNotifications = [...db.notifications];
  if (statusChangedTo) {
    nextNotifications.unshift({
      id: `notif-${Date.now()}`,
      title: `Request ${requestId} is now ${statusChangedTo}`,
      message: `"${updatedTitle}" was updated to ${statusChangedTo} by ${actor.name}.`,
      type: 'request',
      targetRoles: ['student', 'faculty', 'admin'],
      read: false,
      createdAt: now,
      linkView: 'campus-desk',
      relatedEntityId: requestId,
    });
  }

  const log: ActivityLog = {
    id: `act-${Date.now()}`,
    timestamp: now,
    actorName: actor.name,
    actorRole: actor.role,
    action: statusChangedTo ? `Updated Request Status (${statusChangedTo})` : 'Updated Request Assignment',
    module: 'Campus Desk',
    details: `${requestId}: "${updatedTitle}"`,
  };

  const nextDb: CampusDatabase = {
    ...db,
    requests: refreshRequestsLiveScores(nextRequests, db.config.departmentRules),
    notifications: nextNotifications,
    activityLogs: [log, ...db.activityLogs],
  };
  storageAdapter.save(nextDb);
  return nextDb;
}

export function saveAttendanceBatch(
  db: CampusDatabase,
  subjectId: string,
  date: string,
  entries: { studentId: string; status: AttendanceStatus }[],
  actor: User
): CampusDatabase {
  const now = new Date().toISOString();
  const facultyId = actor.linkedFacultyId ?? 'fac-01';
  const entryMap = new Map(entries.map((e) => [e.studentId, e.status]));

  const remaining = db.attendance.filter(
    (rec) => !(rec.subjectId === subjectId && rec.date === date && entryMap.has(rec.studentId))
  );

  const added: AttendanceRecord[] = entries.map((e) => ({
    id: `att-${subjectId}-${e.studentId}-${date}`,
    studentId: e.studentId,
    subjectId,
    date,
    status: e.status,
    markedByFacultyId: facultyId,
  }));

  const subj = db.subjects.find((s) => s.id === subjectId);
  const presentCount = entries.filter((e) => e.status === 'Present').length;

  const log: ActivityLog = {
    id: `act-${Date.now()}`,
    timestamp: now,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'Recorded Class Attendance',
    module: 'Academics',
    details: `${subj?.code ?? subjectId} on ${date}: ${presentCount}/${entries.length} students marked Present.`,
  };

  const nextDb: CampusDatabase = {
    ...db,
    attendance: [...remaining, ...added],
    activityLogs: [log, ...db.activityLogs],
  };
  storageAdapter.save(nextDb);
  return nextDb;
}

export function createAssignment(
  db: CampusDatabase,
  payload: {
    title: string;
    description: string;
    subjectId: string;
    dueDate: string;
    maxMarks: number;
  },
  actor: User
): CampusDatabase {
  const now = new Date().toISOString();
  const subject = db.subjects.find((s) => s.id === payload.subjectId) ?? db.subjects[0];
  const statusByStudent: Record<string, AssignmentStatus> = {};
  db.students.forEach((s) => {
    statusByStudent[s.id] = 'Pending';
  });

  const newAssignment: Assignment = {
    id: `asg-${Date.now()}`,
    title: payload.title.trim(),
    description: payload.description.trim(),
    subjectId: subject.id,
    subjectCode: subject.code,
    subjectName: subject.name,
    facultyId: actor.linkedFacultyId ?? subject.facultyId,
    facultyName: actor.name,
    dueDate: payload.dueDate,
    maxMarks: payload.maxMarks,
    statusByStudent,
    publishedAt: now.split('T')[0],
  };

  const notif: Notification = {
    id: `notif-${Date.now()}`,
    title: `New Assignment: ${subject.code}`,
    message: `${actor.name} published "${newAssignment.title}" (Due ${payload.dueDate}).`,
    type: 'assignment',
    targetRoles: ['student'],
    read: false,
    createdAt: now,
    linkView: 'assignments',
    relatedEntityId: newAssignment.id,
  };

  const log: ActivityLog = {
    id: `act-${Date.now()}`,
    timestamp: now,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'Published Assignment',
    module: 'Academics',
    details: `${subject.code}: "${newAssignment.title}" due ${payload.dueDate}.`,
  };

  const nextDb: CampusDatabase = {
    ...db,
    assignments: [newAssignment, ...db.assignments],
    notifications: [notif, ...db.notifications],
    activityLogs: [log, ...db.activityLogs],
  };
  storageAdapter.save(nextDb);
  return nextDb;
}

export function toggleStudentAssignmentStatus(
  db: CampusDatabase,
  assignmentId: string,
  studentId: string,
  nextStatus: AssignmentStatus,
  actor: User
): CampusDatabase {
  const now = new Date().toISOString();
  let title = '';
  const nextAssignments = db.assignments.map((a) => {
    if (a.id !== assignmentId) return a;
    title = a.title;
    return {
      ...a,
      statusByStudent: {
        ...a.statusByStudent,
        [studentId]: nextStatus,
      },
    };
  });

  const log: ActivityLog = {
    id: `act-${Date.now()}`,
    timestamp: now,
    actorName: actor.name,
    actorRole: actor.role,
    action: `Assignment Marked ${nextStatus}`,
    module: 'Academics',
    details: `"${title}" marked ${nextStatus}.`,
  };

  const nextDb: CampusDatabase = {
    ...db,
    assignments: nextAssignments,
    activityLogs: [log, ...db.activityLogs],
  };
  storageAdapter.save(nextDb);
  return nextDb;
}

export function publishAnnouncement(
  db: CampusDatabase,
  payload: Omit<Announcement, 'id' | 'createdAt' | 'authorName' | 'authorRole' | 'isDemoData'>,
  actor: User
): CampusDatabase {
  const now = new Date().toISOString();
  const item: Announcement = {
    ...payload,
    id: `ann-${Date.now()}`,
    authorName: actor.name,
    authorRole: actor.role,
    createdAt: now,
    isDemoData: false,
  };

  const notif: Notification = {
    id: `notif-${Date.now()}`,
    title: `Announcement: ${item.title}`,
    message: item.content.slice(0, 140) + (item.content.length > 140 ? '…' : ''),
    type: 'announcement',
    targetRoles:
      item.targetAudience === 'Students'
        ? ['student', 'admin']
        : item.targetAudience === 'Faculty'
        ? ['faculty', 'admin']
        : ['student', 'faculty', 'admin'],
    read: false,
    createdAt: now,
    linkView: 'campus-connect',
    relatedEntityId: item.id,
  };

  const log: ActivityLog = {
    id: `act-${Date.now()}`,
    timestamp: now,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'Published Announcement',
    module: 'Campus Connect',
    details: `"${item.title}" (${item.priority}) for ${item.targetAudience}.`,
  };

  const nextDb: CampusDatabase = {
    ...db,
    announcements: [item, ...db.announcements],
    notifications: [notif, ...db.notifications],
    activityLogs: [log, ...db.activityLogs],
  };
  storageAdapter.save(nextDb);
  return nextDb;
}

export function createCampusEvent(
  db: CampusDatabase,
  payload: Omit<CampusEvent, 'id' | 'registeredCount' | 'bookmarkedByUserIds' | 'registeredUserIds' | 'isDemoData'>,
  actor: User
): CampusDatabase {
  const now = new Date().toISOString();
  const evt: CampusEvent = {
    ...payload,
    id: `evt-${Date.now()}`,
    registeredCount: 0,
    bookmarkedByUserIds: [],
    registeredUserIds: [],
    isDemoData: false,
  };

  const notif: Notification = {
    id: `notif-${Date.now()}`,
    title: `New Campus Event: ${evt.title}`,
    message: `${evt.category} on ${evt.date} at ${evt.venue} organized by ${evt.organizer}.`,
    type: 'announcement',
    targetRoles: ['student', 'faculty', 'admin'],
    read: false,
    createdAt: now,
    linkView: 'campus-connect',
    relatedEntityId: evt.id,
  };

  const log: ActivityLog = {
    id: `act-${Date.now()}`,
    timestamp: now,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'Created Campus Event',
    module: 'Campus Connect',
    details: `"${evt.title}" (${evt.category}) scheduled for ${evt.date}.`,
  };

  const nextDb: CampusDatabase = {
    ...db,
    events: [evt, ...db.events],
    notifications: [notif, ...db.notifications],
    activityLogs: [log, ...db.activityLogs],
  };
  storageAdapter.save(nextDb);
  return nextDb;
}

export function toggleEventBookmark(db: CampusDatabase, eventId: string, userId: string): CampusDatabase {
  const nextEvents = db.events.map((ev) => {
    if (ev.id !== eventId) return ev;
    const exists = ev.bookmarkedByUserIds.includes(userId);
    return {
      ...ev,
      bookmarkedByUserIds: exists
        ? ev.bookmarkedByUserIds.filter((id) => id !== userId)
        : [...ev.bookmarkedByUserIds, userId],
    };
  });
  const nextDb = { ...db, events: nextEvents };
  storageAdapter.save(nextDb);
  return nextDb;
}

export function toggleEventRegistration(
  db: CampusDatabase,
  eventId: string,
  user: User
): CampusDatabase {
  const now = new Date().toISOString();
  let eventTitle = '';
  let registered = false;

  const nextEvents = db.events.map((ev) => {
    if (ev.id !== eventId) return ev;
    eventTitle = ev.title;
    const exists = ev.registeredUserIds.includes(user.id);
    registered = !exists;
    return {
      ...ev,
      registeredUserIds: exists
        ? ev.registeredUserIds.filter((id) => id !== user.id)
        : [...ev.registeredUserIds, user.id],
      registeredCount: exists ? Math.max(0, ev.registeredCount - 1) : ev.registeredCount + 1,
    };
  });

  const log: ActivityLog = {
    id: `act-${Date.now()}`,
    timestamp: now,
    actorName: user.name,
    actorRole: user.role,
    action: registered ? 'Registered for Event' : 'Withdrew Event Interest',
    module: 'Campus Connect',
    details: `${eventTitle}`,
  };

  const nextDb: CampusDatabase = {
    ...db,
    events: nextEvents,
    activityLogs: [log, ...db.activityLogs],
  };
  storageAdapter.save(nextDb);
  return nextDb;
}

export function markNotificationRead(db: CampusDatabase, notificationId: string): CampusDatabase {
  const nextDb: CampusDatabase = {
    ...db,
    notifications: db.notifications.map((n) => (n.id === notificationId ? { ...n, read: true } : n)),
  };
  storageAdapter.save(nextDb);
  return nextDb;
}

export function markAllNotificationsRead(db: CampusDatabase, role: User['role']): CampusDatabase {
  const nextDb: CampusDatabase = {
    ...db,
    notifications: db.notifications.map((n) => (n.targetRoles.includes(role) ? { ...n, read: true } : n)),
  };
  storageAdapter.save(nextDb);
  return nextDb;
}

export function updateCampusConfig(db: CampusDatabase, config: CampusConfig, actor: User): CampusDatabase {
  const now = new Date().toISOString();
  const nextRequests = refreshRequestsLiveScores(db.requests, config.departmentRules);
  const log: ActivityLog = {
    id: `act-${Date.now()}`,
    timestamp: now,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'Updated Intelligence & Threshold Settings',
    module: 'System',
    details: `Attendance threshold: ${config.attendanceThreshold}%, SLA threshold: ${config.overdueHoursThreshold}h.`,
  };
  const nextDb: CampusDatabase = {
    ...db,
    config,
    requests: nextRequests,
    activityLogs: [log, ...db.activityLogs],
  };
  storageAdapter.save(nextDb);
  return nextDb;
}

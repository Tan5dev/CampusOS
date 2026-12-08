import { CampusRequest, User, UserRole } from '../types/campus';

export type PermissionAction =
  | 'request:create'
  | 'request:view_all'
  | 'request:assign_department'
  | 'request:update_status'
  | 'request:add_resolution_notes'
  | 'attendance:mark'
  | 'attendance:view_all_students'
  | 'assignment:create'
  | 'assignment:update_own_status'
  | 'announcement:publish'
  | 'event:create'
  | 'event:bookmark_or_register'
  | 'analytics:view_campus'
  | 'settings:manage';

const ROLE_CAPABILITIES: Record<UserRole, Set<PermissionAction>> = {
  student: new Set([
    'request:create',
    'assignment:update_own_status',
    'event:bookmark_or_register',
  ]),
  faculty: new Set([
    'request:create',
    'request:update_status',
    'request:add_resolution_notes',
    'attendance:mark',
    'attendance:view_all_students',
    'assignment:create',
    'announcement:publish',
    'event:bookmark_or_register',
  ]),
  admin: new Set([
    'request:create',
    'request:view_all',
    'request:assign_department',
    'request:update_status',
    'request:add_resolution_notes',
    'attendance:view_all_students',
    'announcement:publish',
    'event:create',
    'event:bookmark_or_register',
    'analytics:view_campus',
    'settings:manage',
  ]),
};

export function hasPermission(user: User, action: PermissionAction): boolean {
  return ROLE_CAPABILITIES[user.role]?.has(action) ?? false;
}

export function canAccessRequest(user: User, request: CampusRequest): boolean {
  if (user.role === 'admin') return true;
  if (user.role === 'student') {
    return request.requesterId === user.linkedStudentId || request.requesterId === user.id;
  }
  if (user.role === 'faculty') {
    return (
      request.requesterId === user.linkedFacultyId ||
      request.requesterId === user.id ||
      request.assignedFacultyId === user.linkedFacultyId ||
      request.assignedDepartmentId === user.departmentId ||
      request.assignedDepartmentId === 'dept-lab'
    );
  }
  return false;
}

export function canManageRequestStatus(user: User, request: CampusRequest): boolean {
  if (user.role === 'admin') return true;
  if (user.role === 'faculty') {
    return (
      request.assignedFacultyId === user.linkedFacultyId ||
      request.assignedDepartmentId === user.departmentId ||
      request.assignedDepartmentId === 'dept-lab'
    );
  }
  return false;
}

export type NavGroupKey = 'GENERAL' | 'ACADEMICS' | 'INTELLIGENCE' | 'MANAGEMENT';

export interface NavItemConfig {
  id: string;
  label: string;
  group: NavGroupKey;
}

export function getGroupedNavItems(role: UserRole): NavItemConfig[] {
  if (role === 'student') {
    return [
      { id: 'dashboard', label: 'Dashboard', group: 'GENERAL' },
      { id: 'notifications', label: 'Campus Monitoring', group: 'GENERAL' },
      { id: 'campus-desk', label: 'Campus Desk', group: 'GENERAL' },
      { id: 'campus-connect', label: 'Campus Connect', group: 'GENERAL' },

      { id: 'academics', label: 'My Academics', group: 'ACADEMICS' },
      { id: 'attendance', label: 'Attendance', group: 'ACADEMICS' },
      { id: 'assignments', label: 'Assignments', group: 'ACADEMICS' },
      { id: 'timetable', label: 'Timetable', group: 'ACADEMICS' },

      { id: 'intelligence', label: 'Campus Intelligence', group: 'INTELLIGENCE' },
      { id: 'campus-ai', label: 'Campus AI', group: 'INTELLIGENCE' },
    ];
  }

  if (role === 'faculty') {
    return [
      { id: 'dashboard', label: 'Dashboard', group: 'GENERAL' },
      { id: 'notifications', label: 'Campus Monitoring', group: 'GENERAL' },
      { id: 'campus-desk', label: 'Campus Desk', group: 'GENERAL' },
      { id: 'campus-connect', label: 'Campus Connect', group: 'GENERAL' },

      { id: 'academics', label: 'My Classes', group: 'ACADEMICS' },
      { id: 'attendance', label: 'Attendance', group: 'ACADEMICS' },
      { id: 'assignments', label: 'Assignments', group: 'ACADEMICS' },
      { id: 'timetable', label: 'Timetable', group: 'ACADEMICS' },

      { id: 'intelligence', label: 'Campus Intelligence', group: 'INTELLIGENCE' },
      { id: 'campus-ai', label: 'Campus AI', group: 'INTELLIGENCE' },

      { id: 'people', label: 'People', group: 'MANAGEMENT' },
    ];
  }

  return [
    { id: 'dashboard', label: 'Dashboard', group: 'GENERAL' },
    { id: 'notifications', label: 'Campus Monitoring', group: 'GENERAL' },
    { id: 'campus-desk', label: 'Campus Desk', group: 'GENERAL' },
    { id: 'campus-connect', label: 'Campus Connect', group: 'GENERAL' },

    { id: 'academics', label: 'My Academics', group: 'ACADEMICS' },
    { id: 'attendance', label: 'Attendance', group: 'ACADEMICS' },
    { id: 'assignments', label: 'Assignments', group: 'ACADEMICS' },
    { id: 'timetable', label: 'Timetable', group: 'ACADEMICS' },

    { id: 'intelligence', label: 'Campus Intelligence', group: 'INTELLIGENCE' },
    { id: 'campus-ai', label: 'Campus AI', group: 'INTELLIGENCE' },

    { id: 'departments', label: 'Departments', group: 'MANAGEMENT' },
    { id: 'people', label: 'People', group: 'MANAGEMENT' },
    { id: 'analytics', label: 'Analytics', group: 'MANAGEMENT' },
    { id: 'settings', label: 'Settings', group: 'MANAGEMENT' },
  ];
}

export function getAllowedNavItems(role: UserRole): { id: string; label: string }[] {
  return getGroupedNavItems(role).map(({ id, label }) => ({ id, label }));
}

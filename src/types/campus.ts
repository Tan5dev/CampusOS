export type UserRole = 'student' | 'faculty' | 'admin';

export type EnrollmentStatus = 'Active' | 'On Leave' | 'Graduated' | 'Inactive';

export interface UserProfileRecord {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  departmentId: string | null;
  designation: string;
  avatarInitials: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  departmentId: string;
  designation: string;
  avatarInitials: string;
  isActive?: boolean;
  linkedStudentId?: string;
  linkedFacultyId?: string;
}

export interface Student {
  id: string;
  userId?: string | null;
  studentId?: string;
  rollNumber: string;
  name: string;
  email: string;
  departmentId?: string;
  department: string;
  course?: string;
  academicYear?: number;
  semester: number;
  division?: string;
  section: string;
  cgpa: number;
  phone: string;
  dateOfBirth?: string | null;
  admissionDate?: string;
  enrollmentStatus?: EnrollmentStatus;
  profileImageUrl?: string | null;
  hostelBlock?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface StudentFormInput {
  fullName: string;
  studentId: string;
  email: string;
  phone: string;
  departmentId: string;
  course: string;
  academicYear: number;
  semester: number;
  division: string;
  rollNumber: string;
  admissionDate: string;
  dateOfBirth?: string;
  hostelBlock?: string;
  cgpa?: number;
  enrollmentStatus?: EnrollmentStatus;
  provisionAccount?: boolean;
  temporaryPassword?: string;
}

export interface Faculty {
  id: string;
  userId?: string | null;
  employeeId: string;
  name: string;
  email: string;
  phone?: string;
  departmentId?: string;
  department: string;
  designation: string;
  specialization: string;
  officeLocation: string;
  assignedServiceDepartmentId?: string;
  status?: 'Active' | 'On Leave' | 'Inactive';
}

export interface Department {
  id: string;
  name: string;
  code: string;
  headName: string;
  contactEmail: string;
  slaHours: number;
  categoriesHandled: RequestCategory[];
}

export type RequestCategory =
  | 'Infrastructure'
  | 'Internet and IT'
  | 'Laboratory Equipment'
  | 'Academic Assistance'
  | 'Administrative Support'
  | 'Sanitation'
  | 'Electrical'
  | 'Student Services'
  | 'Other';

export type RequestStatus = 'Reported' | 'Assigned' | 'In Progress' | 'Resolved';

export type SafetyImpactLevel = 'None' | 'Low' | 'Moderate' | 'High' | 'Critical';

export type OperationalDisruptionLevel = 'Minimal' | 'Moderate' | 'Significant' | 'Severe';

export type PriorityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export interface RequestActivityEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  note?: string;
}

export interface CampusRequest {
  id: string;
  requestCode?: string;
  title: string;
  description: string;
  category: RequestCategory;
  location: string;
  requesterId: string;
  requesterUserId?: string;
  requesterName: string;
  requesterRole: UserRole;
  peopleAffected: number;
  safetyImpact: SafetyImpactLevel;
  operationalDisruption: OperationalDisruptionLevel;
  priorityScore: number;
  priorityLevel: PriorityLevel;
  recommendedDepartmentId: string;
  assignedDepartmentId: string;
  assignedToName: string;
  assignedFacultyId?: string;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  resolutionNotes?: string;
  activityHistory: RequestActivityEntry[];
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  credits: number;
  semester: number;
  departmentId?: string;
  facultyId: string;
  facultyName: string;
  room: string;
}

export interface TimetableSlot {
  id: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  startTime: string;
  endTime: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  facultyId: string;
  facultyName: string;
  room: string;
  type: 'Lecture' | 'Lab' | 'Tutorial';
}

export type AttendanceStatus = 'Present' | 'Absent';

export interface AttendanceRecord {
  id: string;
  studentId: string;
  subjectId: string;
  date: string;
  status: AttendanceStatus;
  markedByFacultyId: string;
}

export type AssignmentStatus = 'Pending' | 'Submitted' | 'Evaluated' | 'Overdue';

export interface Assignment {
  id: string;
  title: string;
  description: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  facultyId: string;
  facultyName: string;
  dueDate: string;
  maxMarks: number;
  statusByStudent: Record<string, AssignmentStatus>;
  publishedAt: string;
}

export interface ExamSchedule {
  id: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  examType: 'Mid-Semester' | 'End-Semester' | 'Practical Viva';
  date: string;
  startTime: string;
  endTime: string;
  venue: string;
  syllabusUnits: string;
}

export type AnnouncementPriority = 'General' | 'Important' | 'Urgent';

export interface Announcement {
  id: string;
  title: string;
  content: string;
  category: 'Academic' | 'Administration' | 'Campus Operations' | 'Placements' | 'Examination';
  priority: AnnouncementPriority;
  authorName: string;
  authorRole: UserRole;
  createdAt: string;
  targetAudience: 'All Campus' | 'Students' | 'Faculty';
  isDemoData: boolean;
}

export type EventCategory =
  | 'Workshop'
  | 'Hackathon'
  | 'Technical Competition'
  | 'Student Club'
  | 'Campus Activity';

export interface CampusEvent {
  id: string;
  title: string;
  description: string;
  category: EventCategory;
  organizer: string;
  date: string;
  time: string;
  venue: string;
  capacity: number;
  registeredCount: number;
  bookmarkedByUserIds: string[];
  registeredUserIds: string[];
  isDemoData: boolean;
}

export type NotificationType = 'request' | 'assignment' | 'announcement' | 'attendance' | 'system';

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  targetRoles: UserRole[];
  targetUserId?: string;
  read: boolean;
  createdAt: string;
  linkView?: string;
  relatedEntityId?: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  module: 'Campus Desk' | 'Academics' | 'Campus Connect' | 'Intelligence Engine' | 'System';
  details: string;
}

export interface DepartmentRoutingRule {
  id: string;
  departmentId: string;
  departmentName: string;
  categories: RequestCategory[];
  keywords: string[];
}

export interface CampusConfig {
  attendanceThreshold: number;
  overdueHoursThreshold: number;
  departmentRules: DepartmentRoutingRule[];
}

export interface CampusDatabase {
  schemaVersion: number;
  lastUpdated: string;
  users: User[];
  userProfiles?: UserProfileRecord[];
  students: Student[];
  faculty: Faculty[];
  departments: Department[];
  requests: CampusRequest[];
  subjects: Subject[];
  timetable: TimetableSlot[];
  attendance: AttendanceRecord[];
  assignments: Assignment[];
  exams: ExamSchedule[];
  announcements: Announcement[];
  events: CampusEvent[];
  notifications: Notification[];
  activityLogs: ActivityLog[];
  config: CampusConfig;
}

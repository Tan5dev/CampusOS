/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  Announcement,
  AssignmentStatus,
  AttendanceStatus,
  CampusConfig,
  CampusDatabase,
  CampusEvent,
  RequestStatus,
  User,
  UserRole,
} from './types/campus';
import { isFirebaseConfigured } from './lib/firebase';
import { authService } from './services/authService';
import { userProfileService } from './services/userProfileService';
import { academicService } from './services/academicService';
import { attendanceService } from './services/attendanceService';
import { assignmentService } from './services/assignmentService';
import * as demoDataService from './services/dataService';
import {
  DEMO_CREDENTIALS,
  getSavedDemoUserId,
  loadDemoWorkspace,
  resetDemoWorkspace,
  setSavedDemoUserId,
} from './services/demoService';
import { canAccessView } from './services/permissions';
import { LoginView } from './components/auth/LoginView';
import { AppShell } from './components/layout/AppShell';
import { TimeframeView } from './components/layout/Header';
import { StudentDashboard } from './components/dashboards/StudentDashboard';
import { FacultyDashboard } from './components/dashboards/FacultyDashboard';
import { AdminDashboard } from './components/dashboards/AdminDashboard';
import { CampusDeskView } from './components/desk/CampusDeskView';
import { IntelligenceAnalyticsView } from './components/analytics/IntelligenceAnalyticsView';
import { CampusIntelligenceView } from './components/analytics/CampusIntelligenceView';
import { AcademicsView } from './components/academics/AcademicsView';
import { AttendanceView } from './components/academics/AttendanceView';
import { AssignmentsView } from './components/academics/AssignmentsView';
import { CampusConnectView } from './components/connect/CampusConnectView';
import { CampusAiView } from './components/ai/CampusAiView';
import { DepartmentsView, PeopleView } from './components/directory/DepartmentsPeopleView';
import { NotificationsView } from './components/notifications/NotificationsView';
import { SettingsView } from './components/settings/SettingsView';
import { StudentManagementView } from './components/students/StudentManagementView';
import { ToastContainer, ToastMessage } from './components/ui/ToastContainer';
import type { User as FirebaseUser } from 'firebase/auth';

export default function App() {
  const [authBootstrapping, setAuthBootstrapping] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);

  const [activeUser, setActiveUser] = useState<User | null>(null);
  const [db, setDb] = useState<CampusDatabase | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const [activeView, setActiveView] = useState<string>('dashboard');
  const [selectedCampusZone, setSelectedCampusZone] = useState<string>('All Campus Zones');
  const [timeframe, setTimeframe] = useState<TimeframeView>('weekly');
  const [selectedRequestId, setSelectedRequestId] = useState<string | undefined>(undefined);
  const [createRequestSignal, setCreateRequestSignal] = useState<number>(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const explicitSignOutRef = useRef(false);
  const hadActiveUserRef = useRef(false);
  const hydratingRef = useRef<{ uid: string; promise: Promise<void> } | null>(null);

  const pushToast = useCallback(
    (title: string, type: ToastMessage['type'] = 'success') => {
      const id = `toast-${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev, { id, title, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const hydrateAuthenticatedWorkspace = useCallback((firebaseUser: FirebaseUser) => {
    if (hydratingRef.current && hydratingRef.current.uid === firebaseUser.uid) {
      return hydratingRef.current.promise;
    }

    const promise = (async () => {
      setAuthError(null);
      setSavedDemoUserId(null);
      const trustedUser = await userProfileService.fetchOrInitializeCurrentUser(firebaseUser);
      const loadedDb = await academicService.loadDatabaseForUser(trustedUser);
      hadActiveUserRef.current = true;
      setSessionExpiredNotice(false);
      setIsDemoMode(false);
      setActiveUser(trustedUser);
      setDb(loadedDb);
    })().finally(() => {
      if (hydratingRef.current?.uid === firebaseUser.uid) {
        hydratingRef.current = null;
      }
    });

    hydratingRef.current = { uid: firebaseUser.uid, promise };
    return promise;
  }, []);

  const refreshDatabase = useCallback(async () => {
    if (!activeUser) return;
    if (isDemoMode) {
      const refreshed = loadDemoWorkspace(activeUser.id);
      setDb(refreshed.db);
      return;
    }
    const nextDb = await academicService.loadDatabaseForUser(activeUser);
    setDb(nextDb);
  }, [activeUser, isDemoMode]);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      const savedDemoId = getSavedDemoUserId();
      if (savedDemoId) {
        const { user: demoUser, db: demoDb } = loadDemoWorkspace(savedDemoId);
        setIsDemoMode(true);
        setActiveUser(demoUser);
        setDb(demoDb);
      }
      setAuthBootstrapping(false);
      return;
    }

    let mounted = true;

    const sub = authService.onAuthStateChange(async (firebaseUser) => {
      if (!mounted) return;

      if (!firebaseUser) {
        const savedDemoId = getSavedDemoUserId();
        if (savedDemoId) {
          const { user: demoUser, db: demoDb } = loadDemoWorkspace(savedDemoId);
          setIsDemoMode(true);
          setActiveUser(demoUser);
          setDb(demoDb);
          setAuthBootstrapping(false);
          return;
        }
        setIsDemoMode(false);
        setActiveUser(null);
        setDb(null);
        setActiveView('dashboard');
        setSelectedRequestId(undefined);
        if (hadActiveUserRef.current && !explicitSignOutRef.current) {
          setSessionExpiredNotice(true);
        }
        hadActiveUserRef.current = false;
        explicitSignOutRef.current = false;
        setAuthBootstrapping(false);
        return;
      }

      try {
        await hydrateAuthenticatedWorkspace(firebaseUser);
      } catch (err) {
        if (mounted) {
          setAuthError(
            err instanceof Error ? err.message : 'Account profile verification failed.'
          );
          await authService.signOut().catch(() => {});
          setIsDemoMode(false);
          setActiveUser(null);
          setDb(null);
        }
      } finally {
        if (mounted) {
          setAuthBootstrapping(false);
        }
      }
    });

    return () => {
      mounted = false;
      sub.unsubscribe();
    };
  }, [hydrateAuthenticatedWorkspace]);

  useEffect(() => {
    if (!activeUser) return;
    if (!canAccessView(activeUser.role, activeView)) {
      setActiveView('dashboard');
    }
  }, [activeUser, activeView]);

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen bg-[#17161F] text-[#F5F3FF] flex items-center justify-center p-6">
        <div className="max-w-md rounded-3xl border border-amber-400/30 bg-[#201E2C] p-6 text-center space-y-2">
          <h1 className="text-lg font-bold">Firebase Configuration Required</h1>
          <p className="text-xs text-[#A6A1B5]">
            Provision Firebase via Google AI Studio before launching CampusOS.
          </p>
        </div>
      </div>
    );
  }

  if (authBootstrapping) {
    return (
      <div className="min-h-screen bg-[#17161F] text-[#F5F3FF] flex flex-col items-center justify-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8B5CF6] via-[#A78BFA] to-[#67E8F9] text-[#12121A] font-display font-extrabold text-xl shadow-lg shadow-[#8B5CF6]/25">
          C
        </div>
        <div className="flex items-center gap-2 text-xs text-[#A6A1B5]">
          <Loader2 className="h-4 w-4 animate-spin text-[#A78BFA]" />
          <span>Verifying CampusOS session...</span>
        </div>
      </div>
    );
  }

  const handleEnterDemoMode = (userId: string) => {
    const { user: demoUser, db: demoDb } = loadDemoWorkspace(userId);
    setAuthError(null);
    setSessionExpiredNotice(false);
    setIsDemoMode(true);
    setActiveUser(demoUser);
    setDb(demoDb);
    setActiveView('dashboard');
    pushToast(`Entered Demo Sandbox as ${demoUser.name} (${demoUser.role})`, 'info');
  };

  const handleSwitchDemoRole = (role: UserRole) => {
    if (!isDemoMode) return;
    const targetCred = DEMO_CREDENTIALS.find((c) => c.role === role);
    if (!targetCred) return;
    const { user: demoUser, db: demoDb } = loadDemoWorkspace(targetCred.id);
    setActiveUser(demoUser);
    setDb(demoDb);
    if (!canAccessView(demoUser.role, activeView)) {
      setActiveView('dashboard');
    }
    pushToast(`Switched Demo view to ${demoUser.name} (${demoUser.role})`, 'info');
  };

  const handleResetDemoData = () => {
    if (!isDemoMode || !activeUser) return;
    const { user: freshUser, db: freshDb } = resetDemoWorkspace(activeUser.id);
    setActiveUser(freshUser);
    setDb(freshDb);
    pushToast('Demo dataset reset to original state');
  };

  if (!activeUser || !db) {
    return (
      <LoginView
        externalError={authError}
        sessionExpiredNotice={sessionExpiredNotice}
        onDemoLogin={handleEnterDemoMode}
        onLoginSuccess={async () => {
          const fbUser = authService.getCurrentFirebaseUser();
          if (!fbUser) {
            throw new Error('Authentication session was not established.');
          }
          await hydrateAuthenticatedWorkspace(fbUser);
          setActiveView('dashboard');
        }}
      />
    );
  }

  const handleSelectView = (view: string, entityId?: string) => {
    const normalizedView = view === 'announcements' ? 'campus-connect' : view;
    if (!canAccessView(activeUser.role, normalizedView)) {
      pushToast('Access restricted for your current role.', 'error');
      setActiveView('dashboard');
      return;
    }
    setActiveView(normalizedView);
    if (normalizedView === 'campus-desk' && entityId) {
      setSelectedRequestId(entityId);
    } else if (normalizedView !== 'campus-desk') {
      setSelectedRequestId(undefined);
    }
  };

  const handleSignOut = async () => {
    explicitSignOutRef.current = true;
    setSavedDemoUserId(null);
    if (isDemoMode) {
      setIsDemoMode(false);
      setActiveUser(null);
      setDb(null);
      setActiveView('dashboard');
      return;
    }
    try {
      await authService.signOut();
      setActiveUser(null);
      setDb(null);
      setActiveView('dashboard');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Sign out failed.', 'error');
    }
  };

  const handleCreateRequest = async (payload: {
    title: string;
    description: string;
    category: Parameters<typeof academicService.createCampusRequest>[1]['category'];
    location: string;
    peopleAffected: number;
    safetyImpact: Parameters<typeof academicService.createCampusRequest>[1]['safetyImpact'];
    operationalDisruption: Parameters<
      typeof academicService.createCampusRequest
    >[1]['operationalDisruption'];
  }) => {
    try {
      if (isDemoMode) {
        const nextDb = demoDataService.createCampusRequest(db, payload, activeUser);
        setDb(nextDb);
        const createdCode = nextDb.requests[0]?.id;
        setSelectedRequestId(createdCode);
        pushToast(`Request ${createdCode} created & scored`);
        return;
      }
      const code = await academicService.createCampusRequest(db, payload, activeUser);
      await refreshDatabase();
      setSelectedRequestId(code);
      pushToast(`Request ${code} created & scored`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to create request.', 'error');
    }
  };

  const handleUpdateRequest = async (
    requestId: string,
    updates: {
      status?: RequestStatus;
      assignedDepartmentId?: string;
      assignedToName?: string;
      resolutionNotes?: string;
    }
  ) => {
    try {
      if (isDemoMode) {
        const nextDb = demoDataService.updateCampusRequestWorkflow(db, requestId, updates, activeUser);
        setDb(nextDb);
        pushToast(`Updated ${requestId}`);
        return;
      }
      await academicService.updateCampusRequestWorkflow(db, requestId, updates, activeUser);
      await refreshDatabase();
      pushToast(`Updated ${requestId}`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to update request.', 'error');
    }
  };

  const handleSaveAttendance = async (
    subjectId: string,
    date: string,
    entries: { studentId: string; status: AttendanceStatus }[]
  ) => {
    try {
      if (isDemoMode) {
        const nextDb = demoDataService.saveAttendanceBatch(db, subjectId, date, entries, activeUser);
        setDb(nextDb);
        pushToast(`Attendance saved for ${date}`);
        return;
      }
      const subjectCode = db.subjects.find((s) => s.id === subjectId)?.code ?? subjectId;
      await attendanceService.saveBatch(
        subjectId,
        date,
        entries,
        activeUser,
        subjectCode,
        db.students
      );
      await refreshDatabase();
      pushToast(`Attendance saved for ${date}`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to save attendance.', 'error');
    }
  };

  const handleCreateAssignment = async (payload: {
    title: string;
    description: string;
    subjectId: string;
    dueDate: string;
    maxMarks: number;
  }) => {
    const subject = db.subjects.find((s) => s.id === payload.subjectId);
    if (!subject) {
      pushToast('Select a valid subject first.', 'error');
      return;
    }
    try {
      if (isDemoMode) {
        const nextDb = demoDataService.createAssignment(db, payload, activeUser);
        setDb(nextDb);
        pushToast('Assignment published to students');
        return;
      }
      await assignmentService.createAssignment(payload, subject, activeUser);
      await refreshDatabase();
      pushToast('Assignment published to students');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to publish assignment.', 'error');
    }
  };

  const handleToggleAssignmentStatus = async (assignmentId: string, nextStatus: AssignmentStatus) => {
    const studentId = activeUser.linkedStudentId;
    if (!studentId) {
      pushToast('No student profile is linked to this account.', 'error');
      return;
    }
    const asgTitle = db.assignments.find((a) => a.id === assignmentId)?.title ?? 'Assignment';
    try {
      if (isDemoMode) {
        const nextDb = demoDataService.toggleStudentAssignmentStatus(
          db,
          assignmentId,
          studentId,
          nextStatus,
          activeUser
        );
        setDb(nextDb);
        pushToast(`Assignment marked ${nextStatus}`);
        return;
      }
      await assignmentService.updateStudentStatus(
        assignmentId,
        asgTitle,
        studentId,
        nextStatus,
        activeUser
      );
      await refreshDatabase();
      pushToast(`Assignment marked ${nextStatus}`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    }
  };

  const handlePublishAnnouncement = async (
    payload: Omit<Announcement, 'id' | 'createdAt' | 'authorName' | 'authorRole' | 'isDemoData'>
  ) => {
    try {
      if (isDemoMode) {
        const nextDb = demoDataService.publishAnnouncement(db, payload, activeUser);
        setDb(nextDb);
        pushToast('Announcement published & notifications sent');
        return;
      }
      await academicService.publishAnnouncement(payload, activeUser);
      await refreshDatabase();
      pushToast('Announcement published & notifications sent');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to publish announcement.', 'error');
    }
  };

  const handleCreateEvent = async (
    payload: Omit<
      CampusEvent,
      'id' | 'registeredCount' | 'bookmarkedByUserIds' | 'registeredUserIds' | 'isDemoData'
    >
  ) => {
    try {
      if (isDemoMode) {
        const nextDb = demoDataService.createCampusEvent(db, payload, activeUser);
        setDb(nextDb);
        pushToast('Campus event created');
        return;
      }
      await academicService.createCampusEvent(payload, activeUser);
      await refreshDatabase();
      pushToast('Campus event created');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to create event.', 'error');
    }
  };

  const handleToggleBookmark = async (eventId: string) => {
    const ev = db.events.find((e) => e.id === eventId);
    if (!ev) return;
    try {
      if (isDemoMode) {
        setDb(demoDataService.toggleEventBookmark(db, eventId, activeUser.id));
        return;
      }
      await academicService.toggleEventBookmark(ev, activeUser.id);
      await refreshDatabase();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update bookmark.', 'error');
    }
  };

  const handleToggleRegister = async (eventId: string) => {
    const ev = db.events.find((e) => e.id === eventId);
    if (!ev) return;
    try {
      if (isDemoMode) {
        setDb(demoDataService.toggleEventRegistration(db, eventId, activeUser));
        pushToast('Event registration updated');
        return;
      }
      await academicService.toggleEventRegistration(ev, activeUser);
      await refreshDatabase();
      pushToast('Event registration updated');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update registration.', 'error');
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      if (isDemoMode) {
        setDb(demoDataService.markNotificationRead(db, id));
        return;
      }
      await academicService.markNotificationRead(id, activeUser.id);
      await refreshDatabase();
    } catch {
      // Keep UI responsive
    }
  };

  const handleMarkAllRead = async () => {
    try {
      if (isDemoMode) {
        setDb(demoDataService.markAllNotificationsRead(db, activeUser.role));
        pushToast('All notifications marked as read');
        return;
      }
      await academicService.markAllNotificationsRead(db.notifications, activeUser.id);
      await refreshDatabase();
      pushToast('All notifications marked as read');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to mark notifications read.', 'error');
    }
  };

  const handleSaveConfig = async (config: CampusConfig) => {
    try {
      if (isDemoMode) {
        setDb(demoDataService.updateCampusConfig(db, config, activeUser));
        pushToast('Settings & routing rules saved');
        return;
      }
      await academicService.saveCampusConfig(config, activeUser);
      await refreshDatabase();
      pushToast('Settings & routing rules saved');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    }
  };

  const handleExportJson = () => {
    const json = JSON.stringify(db, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campusos-snapshot-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Exported CampusOS JSON snapshot');
  };

  const renderMainContent = () => {
    switch (activeView) {
      case 'dashboard':
        if (activeUser.role === 'student') {
          return (
            <StudentDashboard
              db={db}
              user={activeUser}
              timeframe={timeframe}
              onNavigate={handleSelectView}
              onOpenNewRequest={() => {
                setActiveView('campus-desk');
                setCreateRequestSignal((s) => s + 1);
              }}
            />
          );
        }
        if (activeUser.role === 'faculty') {
          return (
            <FacultyDashboard
              db={db}
              user={activeUser}
              timeframe={timeframe}
              onNavigate={handleSelectView}
            />
          );
        }
        return (
          <AdminDashboard
            db={db}
            user={activeUser}
            timeframe={timeframe}
            selectedCampusZone={selectedCampusZone}
            onNavigate={handleSelectView}
          />
        );

      case 'campus-desk':
        return (
          <CampusDeskView
            db={db}
            user={activeUser}
            initialSelectedRequestId={selectedRequestId}
            openCreateModalSignal={createRequestSignal}
            onCreateRequest={handleCreateRequest}
            onUpdateRequest={handleUpdateRequest}
          />
        );

      case 'intelligence':
        return (
          <CampusIntelligenceView
            db={db}
            user={activeUser}
            onNavigate={handleSelectView}
          />
        );

      case 'analytics':
        return (
          <IntelligenceAnalyticsView
            db={db}
            timeframe={timeframe}
            onNavigateToRequest={(reqId) => handleSelectView('campus-desk', reqId)}
          />
        );

      case 'academics':
        return <AcademicsView db={db} user={activeUser} initialTab="subjects" />;

      case 'timetable':
        return <AcademicsView db={db} user={activeUser} initialTab="timetable" />;

      case 'attendance':
        return (
          <AttendanceView
            db={db}
            user={activeUser}
            onSaveAttendance={handleSaveAttendance}
          />
        );

      case 'assignments':
        return (
          <AssignmentsView
            db={db}
            user={activeUser}
            onCreateAssignment={handleCreateAssignment}
            onToggleStudentAssignmentStatus={handleToggleAssignmentStatus}
          />
        );

      case 'campus-connect':
        return (
          <CampusConnectView
            db={db}
            user={activeUser}
            defaultTab="all"
            onPublishAnnouncement={handlePublishAnnouncement}
            onCreateEvent={handleCreateEvent}
            onToggleBookmark={handleToggleBookmark}
            onToggleRegister={handleToggleRegister}
          />
        );

      case 'campus-ai':
        return <CampusAiView db={db} user={activeUser} />;

      case 'student-management':
        return (
          <StudentManagementView
            db={db}
            user={activeUser}
            isDemoMode={isDemoMode}
            onDemoDbUpdate={setDb}
            onRefreshDatabase={refreshDatabase}
            onToast={pushToast}
          />
        );

      case 'departments':
        return (
          <DepartmentsView
            db={db}
            onNavigateToDesk={() => handleSelectView('campus-desk')}
          />
        );

      case 'people':
        return (
          <PeopleView
            db={db}
            user={activeUser}
            isDemoMode={isDemoMode}
            onDemoDbUpdate={setDb}
            onRefreshDatabase={refreshDatabase}
            onNavigateToStudents={() => handleSelectView('student-management')}
            onToast={pushToast}
          />
        );

      case 'notifications':
        return (
          <NotificationsView
            db={db}
            user={activeUser}
            onMarkRead={handleMarkNotificationRead}
            onMarkAllRead={handleMarkAllRead}
            onNavigate={handleSelectView}
          />
        );

      case 'settings':
        return (
          <SettingsView
            db={db}
            user={activeUser}
            isDemoMode={isDemoMode}
            onResetDemoData={handleResetDemoData}
            onSaveConfig={handleSaveConfig}
            onExportJson={handleExportJson}
            onRefreshDatabase={refreshDatabase}
            onToast={pushToast}
          />
        );

      default:
        return null;
    }
  };

  return (
    <>
      <AppShell
        db={db}
        activeUser={activeUser}
        activeView={activeView}
        selectedCampusZone={selectedCampusZone}
        timeframe={timeframe}
        isDemoMode={isDemoMode}
        onSwitchDemoRole={handleSwitchDemoRole}
        onChangeCampusZone={setSelectedCampusZone}
        onChangeTimeframe={setTimeframe}
        onSelectView={handleSelectView}
        onSignOut={handleSignOut}
        onMarkNotificationRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllRead}
      >
        {renderMainContent()}
      </AppShell>
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}

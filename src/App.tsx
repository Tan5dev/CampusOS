/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Announcement,
  AssignmentStatus,
  AttendanceStatus,
  CampusConfig,
  CampusDatabase,
  CampusEvent,
  RequestStatus,
  UserRole,
} from './types/campus';
import {
  createAssignment,
  createCampusEvent,
  createCampusRequest,
  CreateRequestPayload,
  loadActiveUserId,
  markAllNotificationsRead,
  markNotificationRead,
  publishAnnouncement,
  saveActiveUserId,
  saveAttendanceBatch,
  storageAdapter,
  toggleEventBookmark,
  toggleEventRegistration,
  toggleStudentAssignmentStatus,
  updateCampusConfig,
  updateCampusRequestWorkflow,
} from './services/dataService';
import { getAllowedNavItems } from './services/permissions';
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
import { ToastContainer, ToastMessage } from './components/ui/ToastContainer';

export default function App() {
  const [db, setDb] = useState<CampusDatabase>(() => storageAdapter.load());
  const [activeUserId, setActiveUserId] = useState<string>(() =>
    loadActiveUserId(storageAdapter.load().users)
  );
  const [activeView, setActiveView] = useState<string>('dashboard');
  const [selectedCampusZone, setSelectedCampusZone] = useState<string>('All Campus Zones');
  const [timeframe, setTimeframe] = useState<TimeframeView>('weekly');
  const [selectedRequestId, setSelectedRequestId] = useState<string | undefined>(undefined);
  const [createRequestSignal, setCreateRequestSignal] = useState<number>(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const activeUser = db.users.find((u) => u.id === activeUserId) ?? db.users[0];

  const pushToast = (title: string, type: ToastMessage['type'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, title, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  };

  useEffect(() => {
    const allowed = getAllowedNavItems(activeUser.role).map((item) => item.id);
    if (!allowed.includes(activeView)) {
      setActiveView('dashboard');
    }
  }, [activeUser.role, activeView]);

  const handleSelectView = (view: string, entityId?: string) => {
    const normalizedView = view === 'announcements' ? 'campus-connect' : view;
    const allowed = getAllowedNavItems(activeUser.role).map((item) => item.id);
    const targetView = allowed.includes(normalizedView) ? normalizedView : 'dashboard';
    setActiveView(targetView);
    if (targetView === 'campus-desk' && entityId) {
      setSelectedRequestId(entityId);
    } else if (targetView !== 'campus-desk') {
      setSelectedRequestId(undefined);
    }
  };

  const handleSwitchRole = (role: UserRole) => {
    const targetUser = db.users.find((u) => u.role === role);
    if (!targetUser) return;
    setActiveUserId(targetUser.id);
    saveActiveUserId(targetUser.id);
    setSelectedRequestId(undefined);
    setActiveView('dashboard');
    pushToast(`Switched to ${role.toUpperCase()} demo workspace (${targetUser.name})`, 'info');
  };

  const handleCreateRequest = (payload: CreateRequestPayload) => {
    const next = createCampusRequest(db, payload, activeUser);
    setDb(next);
    setSelectedRequestId(next.requests[0]?.id);
    pushToast(`Request ${next.requests[0]?.id} created & scored`);
  };

  const handleUpdateRequest = (
    requestId: string,
    updates: {
      status?: RequestStatus;
      assignedDepartmentId?: string;
      assignedToName?: string;
      resolutionNotes?: string;
    }
  ) => {
    const next = updateCampusRequestWorkflow(db, requestId, updates, activeUser);
    setDb(next);
    pushToast(`Updated ${requestId}`);
  };

  const handleSaveAttendance = (
    subjectId: string,
    date: string,
    entries: { studentId: string; status: AttendanceStatus }[]
  ) => {
    const next = saveAttendanceBatch(db, subjectId, date, entries, activeUser);
    setDb(next);
    pushToast(`Attendance saved for ${date}`);
  };

  const handleCreateAssignment = (payload: {
    title: string;
    description: string;
    subjectId: string;
    dueDate: string;
    maxMarks: number;
  }) => {
    const next = createAssignment(db, payload, activeUser);
    setDb(next);
    pushToast('Assignment published to students');
  };

  const handleToggleAssignmentStatus = (assignmentId: string, nextStatus: AssignmentStatus) => {
    const studentId = activeUser.linkedStudentId ?? 'stu-01';
    const next = toggleStudentAssignmentStatus(db, assignmentId, studentId, nextStatus, activeUser);
    setDb(next);
    pushToast(`Assignment marked ${nextStatus}`);
  };

  const handlePublishAnnouncement = (
    payload: Omit<Announcement, 'id' | 'createdAt' | 'authorName' | 'authorRole' | 'isDemoData'>
  ) => {
    const next = publishAnnouncement(db, payload, activeUser);
    setDb(next);
    pushToast('Announcement published & notifications sent');
  };

  const handleCreateEvent = (
    payload: Omit<CampusEvent, 'id' | 'registeredCount' | 'bookmarkedByUserIds' | 'registeredUserIds' | 'isDemoData'>
  ) => {
    const next = createCampusEvent(db, payload, activeUser);
    setDb(next);
    pushToast('Campus event created');
  };

  const handleToggleBookmark = (eventId: string) => {
    const next = toggleEventBookmark(db, eventId, activeUser.id);
    setDb(next);
  };

  const handleToggleRegister = (eventId: string) => {
    const next = toggleEventRegistration(db, eventId, activeUser);
    setDb(next);
    pushToast('Event registration updated');
  };

  const handleMarkNotificationRead = (id: string) => {
    setDb((prev) => markNotificationRead(prev, id));
  };

  const handleMarkAllRead = () => {
    setDb((prev) => markAllNotificationsRead(prev, activeUser.role));
    pushToast('All notifications marked as read');
  };

  const handleSaveConfig = (config: CampusConfig) => {
    const next = updateCampusConfig(db, config, activeUser);
    setDb(next);
    pushToast('Settings & routing rules saved');
  };

  const handleExportJson = () => {
    const json = storageAdapter.exportJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campusos-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Exported CampusOS JSON backup');
  };

  const handleImportJson = (jsonText: string) => {
    const imported = storageAdapter.importJSON(jsonText);
    setDb(imported);
    pushToast('CampusOS JSON backup imported');
  };

  const handleResetDemoData = () => {
    const reset = storageAdapter.reset();
    setDb(reset);
    setSelectedRequestId(undefined);
    pushToast('Demo dataset restored to initial state', 'info');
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

      case 'departments':
        return (
          <DepartmentsView
            db={db}
            onNavigateToDesk={() => handleSelectView('campus-desk')}
          />
        );

      case 'people':
        return <PeopleView db={db} user={activeUser} />;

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
            onSaveConfig={handleSaveConfig}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onResetDemoData={handleResetDemoData}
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
        onChangeCampusZone={setSelectedCampusZone}
        onChangeTimeframe={setTimeframe}
        onSelectView={handleSelectView}
        onSwitchRole={handleSwitchRole}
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

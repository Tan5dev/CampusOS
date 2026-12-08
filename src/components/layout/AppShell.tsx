import React, { useMemo, useState } from 'react';
import { CampusDatabase, User, UserRole } from '../../types/campus';
import { Sidebar } from './Sidebar';
import { Header, TimeframeView } from './Header';

interface AppShellProps {
  db: CampusDatabase;
  activeUser: User;
  activeView: string;
  selectedCampusZone: string;
  timeframe: TimeframeView;
  isDemoMode?: boolean;
  onSwitchDemoRole?: (role: UserRole) => void;
  onChangeCampusZone: (zone: string) => void;
  onChangeTimeframe: (tf: TimeframeView) => void;
  onSelectView: (view: string, entityId?: string) => void;
  onSignOut: () => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllRead: () => void;
  children: React.ReactNode;
}

export function AppShell({
  db,
  activeUser,
  activeView,
  selectedCampusZone,
  timeframe,
  isDemoMode,
  onSwitchDemoRole,
  onChangeCampusZone,
  onChangeTimeframe,
  onSelectView,
  onSignOut,
  onMarkNotificationRead,
  onMarkAllRead,
  children,
}: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const unreadCount = useMemo(
    () =>
      db.notifications.filter((n) => n.targetRoles.includes(activeUser.role) && !n.read).length,
    [db.notifications, activeUser.role]
  );

  return (
    <div className="min-h-screen bg-[#17161F] text-[#F5F3FF] flex overflow-x-hidden">
      <Sidebar
        activeUser={activeUser}
        activeView={activeView}
        unreadCount={unreadCount}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectView={(v) => onSelectView(v)}
        onSignOut={onSignOut}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          db={db}
          activeUser={activeUser}
          activeView={activeView}
          selectedCampusZone={selectedCampusZone}
          timeframe={timeframe}
          isDemoMode={isDemoMode}
          onSwitchDemoRole={onSwitchDemoRole}
          onChangeCampusZone={onChangeCampusZone}
          onChangeTimeframe={onChangeTimeframe}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSelectView={onSelectView}
          onSignOut={onSignOut}
          onMarkNotificationRead={onMarkNotificationRead}
          onMarkAllRead={onMarkAllRead}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1480px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

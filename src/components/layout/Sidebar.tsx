import React from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Bot,
  Building2,
  CalendarCheck,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  FileText,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { User } from '../../types/campus';
import { getGroupedNavItems, NavGroupKey } from '../../services/permissions';

interface SidebarProps {
  activeUser: User;
  activeView: string;
  unreadCount: number;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onSelectView: (view: string) => void;
  onSignOut: () => void;
}

const NAV_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  notifications: Activity,
  'campus-desk': Inbox,
  'campus-connect': Compass,
  academics: BookOpen,
  attendance: CalendarCheck,
  assignments: FileText,
  timetable: CalendarClock,
  intelligence: Cpu,
  'campus-ai': Bot,
  'student-management': GraduationCap,
  departments: Building2,
  people: Users,
  analytics: BarChart3,
  settings: Settings,
};

const GROUP_ORDER: NavGroupKey[] = ['GENERAL', 'ACADEMICS', 'INTELLIGENCE', 'MANAGEMENT'];

export function Sidebar({
  activeUser,
  activeView,
  unreadCount,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onSelectView,
  onSignOut,
}: SidebarProps) {
  const groupedItems = getGroupedNavItems(activeUser.role);

  const handleSelect = (id: string) => {
    onSelectView(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-white/[0.08] bg-[#12121A] transition-all duration-200 lg:static ${
          collapsed ? 'lg:w-[78px]' : 'lg:w-64'
        } ${mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Wordmark */}
        <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-4 shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-3 text-left min-w-0 group"
          >
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] via-[#A78BFA] to-[#67E8F9] text-[#12121A] font-display font-extrabold text-sm shadow-lg shadow-[#8B5CF6]/25">
              C
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block font-display text-base font-bold tracking-tight text-[#F5F3FF] truncate">
                  CampusOS
                </span>
                <span className="block text-[10px] text-[#A6A1B5] truncate">
                  Intelligent Campus Ecosystem
                </span>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-[#A6A1B5] hover:bg-[#292638] hover:text-[#F5F3FF] transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden rounded-lg p-1.5 text-[#A6A1B5] hover:bg-[#292638] hover:text-[#F5F3FF]"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Primary Sidebar Navigation">
          {GROUP_ORDER.map((groupName) => {
            const items = groupedItems.filter((item) => item.group === groupName);
            if (items.length === 0) return null;

            return (
              <div key={groupName} className="space-y-1">
                {!collapsed && (
                  <p className="px-3 pb-1 text-[10px] font-semibold tracking-[0.12em] text-[#A6A1B5]/70">
                    {groupName}
                  </p>
                )}
                {items.map((item) => {
                  const Icon = NAV_ICONS[item.id] ?? LayoutDashboard;
                  const isActive = activeView === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      title={collapsed ? item.label : undefined}
                      className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-150 whitespace-nowrap ${
                        isActive
                          ? 'bg-gradient-to-r from-[#8B5CF6]/25 to-[#A78BFA]/10 text-[#F5F3FF] border border-[#A78BFA]/30 shadow-sm shadow-[#8B5CF6]/10'
                          : 'text-[#A6A1B5] hover:bg-[#201E2C] hover:text-[#F5F3FF] border border-transparent'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          isActive ? 'text-[#C4B5FD]' : 'text-[#A6A1B5]'
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                      {!collapsed && item.id === 'notifications' && unreadCount > 0 && (
                        <span className="ml-auto rounded-md bg-[#8B5CF6]/25 px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-semibold text-[#C4B5FD]">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Authenticated Session & Sign Out Footer */}
        <div className="border-t border-white/[0.08] p-3 shrink-0">
          {!collapsed ? (
            <div className="rounded-xl border border-white/[0.08] bg-[#201E2C]/70 p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#67E8F9] capitalize">
                <ShieldCheck className="h-3.5 w-3.5 text-[#67E8F9] shrink-0" aria-hidden="true" />
                <span>{activeUser.role} Session</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#A6A1B5] truncate">
                {activeUser.email}
              </p>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#292638] px-3 py-1.5 text-xs font-medium text-[#F5F3FF] hover:border-rose-400/40 hover:text-rose-200 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              title="Sign Out"
              aria-label="Sign Out"
              className="w-full flex justify-center py-1.5 text-[#A6A1B5] hover:text-rose-200"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </aside>
    </>
  );
}

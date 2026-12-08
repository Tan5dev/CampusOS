import React, { useMemo, useState } from 'react';
import {
  Bell,
  Building2,
  Menu,
  Search,
  Settings,
} from 'lucide-react';
import { CampusDatabase, User, UserRole } from '../../types/campus';
import { getAllowedNavItems } from '../../services/permissions';
import { NotificationPanel } from './NotificationPanel';

export type TimeframeView = 'weekly' | 'monthly';

interface HeaderProps {
  db: CampusDatabase;
  activeUser: User;
  activeView: string;
  selectedCampusZone: string;
  timeframe: TimeframeView;
  onChangeCampusZone: (zone: string) => void;
  onChangeTimeframe: (tf: TimeframeView) => void;
  onOpenMobileMenu: () => void;
  onSelectView: (view: string, entityId?: string) => void;
  onSwitchRole: (role: UserRole) => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllRead: () => void;
}

const CAMPUS_ZONES = [
  'All Campus Zones',
  'Academic Blocks A & B',
  'Turing & Lab Complex',
  'Hostels & Residential',
  'Central Library & Admin',
];

export function Header({
  db,
  activeUser,
  activeView,
  selectedCampusZone,
  timeframe,
  onChangeCampusZone,
  onChangeTimeframe,
  onOpenMobileMenu,
  onSelectView,
  onSwitchRole,
  onMarkNotificationRead,
  onMarkAllRead,
}: HeaderProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const navItems = getAllowedNavItems(activeUser.role);
  const activeNavLabel = navItems.find((item) => item.id === activeView)?.label ?? 'Dashboard';

  const roleNotifications = useMemo(
    () => db.notifications.filter((n) => n.targetRoles.includes(activeUser.role)),
    [db.notifications, activeUser.role]
  );
  const unreadCount = roleNotifications.filter((n) => !n.read).length;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { id: string; label: string; sub: string; view: string; entityId?: string }[] = [];

    db.requests
      .filter(
        (r) =>
          activeUser.role === 'admin' ||
          r.requesterId === activeUser.linkedStudentId ||
          r.requesterId === activeUser.linkedFacultyId ||
          activeUser.role === 'faculty'
      )
      .filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.id.toLowerCase().includes(q) ||
          r.location.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .forEach((r) => {
        results.push({
          id: `sr-${r.id}`,
          label: `${r.id}: ${r.title}`,
          sub: `Campus Desk · ${r.status} · ${r.location}`,
          view: 'campus-desk',
          entityId: r.id,
        });
      });

    db.assignments
      .filter((a) => a.title.toLowerCase().includes(q) || a.subjectCode.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((a) => {
        results.push({
          id: `sa-${a.id}`,
          label: `${a.subjectCode}: ${a.title}`,
          sub: `Assignment · Due ${a.dueDate}`,
          view: 'assignments',
        });
      });

    db.events
      .filter((e) => e.title.toLowerCase().includes(q) || e.category.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((e) => {
        results.push({
          id: `se-${e.id}`,
          label: e.title,
          sub: `Event · ${e.date} · ${e.venue}`,
          view: 'campus-connect',
        });
      });

    return results;
  }, [searchQuery, db, activeUser]);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#12121A]/85 backdrop-blur-xl px-4 sm:px-6">
      {/* Left: Mobile Menu + Branding Context + Institution/Campus Selector */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden rounded-xl p-2 text-[#A6A1B5] hover:bg-[#292638] hover:text-[#F5F3FF]"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden sm:flex items-center gap-2 text-xs min-w-0">
          <span className="text-[#A6A1B5] capitalize">{activeUser.role}</span>
          <span className="text-white/20" aria-hidden="true">/</span>
          <span className="font-semibold text-[#F5F3FF] truncate">{activeNavLabel}</span>
        </div>

        {/* Campus / Zone Selector */}
        <div className="hidden xl:flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#201E2C] px-2.5 py-1.5 ml-2">
          <Building2 className="h-3.5 w-3.5 text-[#A78BFA] shrink-0" aria-hidden="true" />
          <select
            value={selectedCampusZone}
            onChange={(e) => onChangeCampusZone(e.target.value)}
            aria-label="Select campus zone"
            className="bg-transparent text-xs text-[#F5F3FF] focus:outline-none cursor-pointer"
          >
            {CAMPUS_ZONES.map((z) => (
              <option key={z} value={z} className="bg-[#201E2C] text-[#F5F3FF]">
                {z}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Center: Global Search */}
      <div className="relative flex-1 max-w-sm hidden md:block">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A6A1B5]" />
          <input
            type="search"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            placeholder="Search CampusOS..."
            aria-label="Global campus search"
            className="w-full rounded-xl border border-white/[0.08] bg-[#201E2C]/90 py-1.5 pl-9 pr-3 text-xs text-[#F5F3FF] placeholder:text-[#A6A1B5]/70 focus:border-[#A78BFA]/60 focus:outline-none transition-colors"
          />
        </div>

        {searchOpen && searchQuery.trim().length > 0 && (
          <div className="absolute left-0 right-0 mt-2 rounded-2xl border border-white/[0.08] bg-[#201E2C] p-2 shadow-2xl shadow-black/60 z-50">
            {searchResults.length === 0 ? (
              <p className="px-3 py-2 text-xs text-[#A6A1B5]">No matching campus records found.</p>
            ) : (
              <div className="space-y-1">
                {searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onMouseDown={() => {
                      onSelectView(res.view, res.entityId);
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    className="w-full rounded-xl px-3 py-2 text-left hover:bg-[#292638] transition-colors"
                  >
                    <p className="text-xs font-medium text-[#F5F3FF] truncate">{res.label}</p>
                    <p className="text-[11px] text-[#A6A1B5] truncate">{res.sub}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Weekly/Monthly Toggle, Demo Role Switcher, Notifications, Settings, Profile */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {/* Weekly / Monthly View Toggle */}
        <div
          className="hidden sm:flex items-center rounded-xl border border-white/[0.08] bg-[#201E2C] p-0.5"
          role="group"
          aria-label="Dashboard timeframe view"
        >
          {(['weekly', 'monthly'] as TimeframeView[]).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => onChangeTimeframe(tf)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize transition-colors whitespace-nowrap ${
                timeframe === tf
                  ? 'bg-[#292638] text-[#F5F3FF] border border-[#A78BFA]/30'
                  : 'text-[#A6A1B5] hover:text-[#F5F3FF] border border-transparent'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        {/* Demo Mode Role Switcher */}
        <div
          className="flex items-center rounded-xl border border-white/[0.08] bg-[#201E2C] p-0.5"
          role="group"
          aria-label="Demo Mode Role Switcher"
          title="DEMO MODE: Switch workspace role"
        >
          {(['student', 'faculty', 'admin'] as UserRole[]).map((role) => {
            const active = activeUser.role === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => onSwitchRole(role)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize transition-all whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] text-[#12121A] font-semibold shadow-sm shadow-[#8B5CF6]/30'
                    : 'text-[#A6A1B5] hover:text-[#F5F3FF]'
                }`}
              >
                {role}
              </button>
            );
          })}
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((o) => !o);
              setProfileOpen(false);
            }}
            className="relative rounded-xl border border-white/[0.08] bg-[#201E2C] p-2 text-[#A6A1B5] hover:border-[#A78BFA]/40 hover:text-[#F5F3FF] transition-colors"
            aria-label={`Notifications (${unreadCount} unread)`}
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#8B5CF6] px-1 text-[10px] font-bold font-mono text-[#F5F3FF]">
                {unreadCount}
              </span>
            )}
          </button>

          <NotificationPanel
            open={notifOpen}
            notifications={roleNotifications}
            unreadCount={unreadCount}
            onMarkRead={onMarkNotificationRead}
            onMarkAllRead={onMarkAllRead}
            onViewAll={() => {
              setNotifOpen(false);
              onSelectView('notifications');
            }}
            onNavigate={(view, entityId) => {
              setNotifOpen(false);
              onSelectView(view, entityId);
            }}
          />
        </div>

        {/* Quick Settings Icon (routes to Settings for Admin, or Campus Monitoring/AI preferences info) */}
        <button
          type="button"
          onClick={() =>
            onSelectView(activeUser.role === 'admin' ? 'settings' : 'notifications')
          }
          title={activeUser.role === 'admin' ? 'System Settings & Data Backup' : 'Monitoring & Preferences'}
          aria-label="Workspace settings"
          className="hidden sm:inline-flex rounded-xl border border-white/[0.08] bg-[#201E2C] p-2 text-[#A6A1B5] hover:border-[#A78BFA]/40 hover:text-[#F5F3FF] transition-colors"
        >
          <Settings className="h-4 w-4" />
        </button>

        {/* User Avatar & Profile Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((o) => !o);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#201E2C] py-1 pl-1.5 pr-2.5 hover:border-[#A78BFA]/35 transition-colors"
            aria-label="User profile menu"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#8B5CF6]/40 to-[#67E8F9]/25 text-xs font-bold text-[#F5F3FF] border border-[#A78BFA]/40">
              {activeUser.avatarInitials}
            </div>
            <div className="hidden xl:block text-left min-w-0">
              <p className="text-xs font-medium text-[#F5F3FF] truncate max-w-[115px]">{activeUser.name}</p>
              <p className="text-[10px] text-[#A6A1B5] capitalize">Demo · {activeUser.role}</p>
            </div>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-white/[0.08] bg-[#201E2C] p-4 shadow-2xl shadow-black/60 z-50">
              <p className="text-sm font-semibold text-[#F5F3FF]">{activeUser.name}</p>
              <p className="text-xs text-[#A6A1B5] mt-0.5">{activeUser.email}</p>
              <p className="text-xs text-[#C4B5FD] mt-1">{activeUser.designation}</p>
              <div className="mt-3 pt-3 border-t border-white/[0.08] text-[11px] text-[#A6A1B5]">
                Demo Mode workspace. Role permissions are enforced locally without real login.
              </div>
              <div className="mt-3 flex flex-col gap-1.5">
                {activeUser.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onSelectView('settings');
                    }}
                    className="w-full rounded-xl bg-[#292638] px-3 py-2 text-left text-xs font-medium text-[#F5F3FF] hover:bg-[#343047]"
                  >
                    Data &amp; Threshold Settings
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onSelectView('campus-ai');
                  }}
                  className="w-full rounded-xl bg-[#292638] px-3 py-2 text-left text-xs font-medium text-[#F5F3FF] hover:bg-[#343047]"
                >
                  Open Campus AI Assistant
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

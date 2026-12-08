import React, { useMemo, useState } from 'react';
import { Activity, Bell, CheckCheck } from 'lucide-react';
import { CampusDatabase, User } from '../../types/campus';

interface NotificationsViewProps {
  db: CampusDatabase;
  user: User;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onNavigate: (view: string, entityId?: string) => void;
}

export function NotificationsView({
  db,
  user,
  onMarkRead,
  onMarkAllRead,
  onNavigate,
}: NotificationsViewProps) {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const roleNotifications = useMemo(
    () => db.notifications.filter((n) => n.targetRoles.includes(user.role)),
    [db.notifications, user.role]
  );

  const displayed = useMemo(
    () => (filter === 'unread' ? roleNotifications.filter((n) => !n.read) : roleNotifications),
    [roleNotifications, filter]
  );

  const unreadCount = roleNotifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#A6A1B5]">
            Campus Monitoring &amp; Audit Trail · {unreadCount} unread
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#F5F3FF]">
            Notifications &amp; Activity History
          </h1>
        </div>
        <button
          type="button"
          onClick={onMarkAllRead}
          disabled={unreadCount === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#201E2C] px-4 py-2 text-xs font-medium text-[#F5F3FF] hover:border-[#A78BFA]/40 hover:text-[#C4B5FD] disabled:opacity-50 transition-colors self-start whitespace-nowrap"
        >
          <CheckCheck className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
          <span>Mark All as Read</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Notifications Feed */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h2 className="text-base font-semibold text-[#F5F3FF] flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#A78BFA]" />
              <span>In-App Alerts</span>
            </h2>
            <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#17161F] p-0.5">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`rounded-lg px-2.5 py-1 text-xs transition-colors whitespace-nowrap ${
                  filter === 'all'
                    ? 'bg-[#8B5CF6] text-[#F5F3FF] font-semibold'
                    : 'text-[#A6A1B5] hover:text-[#F5F3FF]'
                }`}
              >
                All ({roleNotifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('unread')}
                className={`rounded-lg px-2.5 py-1 text-xs transition-colors whitespace-nowrap ${
                  filter === 'unread'
                    ? 'bg-[#8B5CF6] text-[#F5F3FF] font-semibold'
                    : 'text-[#A6A1B5] hover:text-[#F5F3FF]'
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>
          </div>

          {displayed.length === 0 ? (
            <p className="text-sm text-[#A6A1B5] py-6 text-center">
              No notifications in this view.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {displayed.map((n) => (
                <div
                  key={n.id}
                  className={`py-3.5 first:pt-0 last:pb-0 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between ${
                    !n.read ? 'bg-[#8B5CF6]/10 -mx-2 px-3 rounded-xl' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#A6A1B5]">
                      <span className="capitalize text-[#A78BFA] font-medium">{n.type}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(n.createdAt).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#F5F3FF] mt-1">{n.title}</p>
                    <p className="text-xs text-[#A6A1B5] mt-0.5">{n.message}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => onMarkRead(n.id)}
                        className="rounded-lg border border-white/[0.08] bg-[#292638] px-2.5 py-1 text-xs text-[#F5F3FF] hover:border-[#A78BFA]/40 transition-colors whitespace-nowrap"
                      >
                        Mark Read
                      </button>
                    )}
                    {n.linkView && (
                      <button
                        type="button"
                        onClick={() => {
                          onMarkRead(n.id);
                          onNavigate(n.linkView!, n.relatedEntityId);
                        }}
                        className="rounded-lg bg-[#8B5CF6]/20 border border-[#A78BFA]/30 px-2.5 py-1 text-xs font-medium text-[#C4B5FD] hover:bg-[#8B5CF6]/30 transition-colors whitespace-nowrap"
                      >
                        Open
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Activity History */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 lg:col-span-5 space-y-4">
          <h2 className="text-base font-semibold text-[#F5F3FF] flex items-center gap-2 border-b border-white/[0.08] pb-3">
            <Activity className="h-4 w-4 text-[#67E8F9]" />
            <span>System Activity History</span>
          </h2>
          <div className="max-h-[480px] overflow-y-auto divide-y divide-white/[0.06] pr-1">
            {db.activityLogs.map((log) => (
              <div key={log.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#F5F3FF]">{log.action}</span>
                  <span className="font-mono tabular-nums text-[11px] text-[#A6A1B5]/70">
                    {new Date(log.timestamp).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-xs text-[#A6A1B5] mt-1">{log.details}</p>
                <p className="text-[11px] text-[#A78BFA] mt-1">
                  {log.module} · {log.actorName} ({log.actorRole})
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

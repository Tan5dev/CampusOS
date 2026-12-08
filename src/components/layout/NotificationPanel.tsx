import React from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Notification } from '../../types/campus';

interface NotificationPanelProps {
  open: boolean;
  notifications: Notification[];
  unreadCount: number;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onViewAll: () => void;
  onNavigate: (view: string, entityId?: string) => void;
}

export function NotificationPanel({
  open,
  notifications,
  unreadCount,
  onMarkRead,
  onMarkAllRead,
  onViewAll,
  onNavigate,
}: NotificationPanelProps) {
  if (!open) return null;

  return (
    <div
      className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-white/[0.08] bg-[#201E2C]/95 backdrop-blur-xl p-3.5 shadow-2xl shadow-black/60 z-50"
      role="region"
      aria-label="Notifications dropdown"
    >
      <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.08]">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-[#A78BFA]" />
          <span className="text-sm font-semibold text-[#F5F3FF]">Notifications</span>
          {unreadCount > 0 && (
            <span className="font-mono text-xs text-[#C4B5FD]">({unreadCount})</span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A6A1B5] hover:text-[#F5F3FF]"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Mark all</span>
            </button>
          )}
          <button
            type="button"
            onClick={onViewAll}
            className="text-xs font-medium text-[#A78BFA] hover:text-[#C4B5FD]"
          >
            View All
          </button>
        </div>
      </div>

      <div className="mt-2 max-h-72 overflow-y-auto divide-y divide-white/[0.06]">
        {notifications.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#A6A1B5]">No notifications for this role.</p>
        ) : (
          notifications.slice(0, 6).map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                onMarkRead(n.id);
                if (n.linkView) onNavigate(n.linkView, n.relatedEntityId);
              }}
              className={`w-full py-2.5 px-2.5 text-left hover:bg-[#292638]/70 rounded-xl transition-colors ${
                !n.read ? 'bg-[#8B5CF6]/10' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F5F3FF] truncate">{n.title}</span>
                {!n.read && (
                  <span className="text-[10px] font-medium text-[#67E8F9] shrink-0">Unread</span>
                )}
              </div>
              <p className="text-xs text-[#A6A1B5] mt-0.5 line-clamp-2">{n.message}</p>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

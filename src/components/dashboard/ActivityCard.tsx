import React from 'react';
import { ArrowUpRight, LucideIcon } from 'lucide-react';

interface ActivityCardProps {
  title: string;
  category: string;
  dateTime: string;
  status: string;
  icon: LucideIcon;
  tone?: 'purple' | 'cyan' | 'amber' | 'rose' | 'emerald';
  onClick?: () => void;
}

export function ActivityCard({
  title,
  category,
  dateTime,
  status,
  icon: Icon,
  tone = 'purple',
  onClick,
}: ActivityCardProps) {
  const iconTone: Record<NonNullable<ActivityCardProps['tone']>, string> = {
    purple: 'bg-[#8B5CF6]/20 text-[#C4B5FD] border-[#A78BFA]/30',
    cyan: 'bg-[#67E8F9]/15 text-[#67E8F9] border-[#67E8F9]/30',
    amber: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    rose: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left rounded-xl border border-white/[0.07] bg-[#292638]/65 p-3 hover:border-[#A78BFA]/35 hover:bg-[#292638] transition-all flex items-start gap-3 group"
    >
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${iconTone[tone]}`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[#A6A1B5] truncate">
            {category} · <span className="font-mono">{dateTime}</span>
          </span>
          <ArrowUpRight className="h-3.5 w-3.5 text-[#A6A1B5] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
        </div>
        <p className="text-xs font-semibold text-[#F5F3FF] truncate mt-0.5">{title}</p>
        <p className="text-[11px] text-[#C4B5FD] mt-0.5">{status}</p>
      </div>
    </button>
  );
}

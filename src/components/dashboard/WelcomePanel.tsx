import React from 'react';
import { ArrowUpRight } from 'lucide-react';

export interface WelcomeStatItem {
  label: string;
  value: string;
  detail?: string;
  accent?: 'purple' | 'cyan' | 'amber' | 'rose' | 'emerald';
  onClick?: () => void;
}

interface WelcomePanelProps {
  userName: string;
  roleLabel: string;
  stats: WelcomeStatItem[];
  primaryActionLabel: string;
  onPrimaryAction: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

export function WelcomePanel({
  userName,
  roleLabel,
  stats,
  primaryActionLabel,
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
}: WelcomePanelProps) {
  const accentText: Record<NonNullable<WelcomeStatItem['accent']>, string> = {
    purple: 'text-[#C4B5FD]',
    cyan: 'text-[#67E8F9]',
    amber: 'text-amber-300',
    rose: 'text-rose-300',
    emerald: 'text-emerald-300',
  };

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C]/90 backdrop-blur-md p-5 flex flex-col justify-between h-full shadow-lg shadow-black/20">
      <div>
        <p className="text-[11px] font-medium text-[#A6A1B5]">{roleLabel}</p>
        <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#F5F3FF] text-balance">
          Good morning, {userName}!
        </h1>
        <p className="mt-1 text-sm text-[#A6A1B5]">
          What would you like to explore today?
        </p>

        {/* Compact Role Overview List */}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          {stats.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              disabled={!item.onClick}
              className="group text-left rounded-xl border border-white/[0.07] bg-[#292638]/75 p-3 hover:border-[#A78BFA]/35 hover:bg-[#292638] transition-all disabled:cursor-default"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] text-[#A6A1B5] truncate">{item.label}</span>
                {item.onClick && (
                  <ArrowUpRight className="h-3 w-3 text-[#A6A1B5] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                )}
              </div>
              <p
                className={`mt-1 text-lg font-bold font-mono tabular-nums ${
                  item.accent ? accentText[item.accent] : 'text-[#F5F3FF]'
                }`}
              >
                {item.value}
              </p>
              {item.detail && (
                <p className="mt-0.5 text-[11px] text-[#A6A1B5] truncate">{item.detail}</p>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mt-5 pt-4 border-t border-white/[0.08] flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onPrimaryAction}
          className="flex-1 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-xs font-semibold text-[#12121A] hover:brightness-110 transition-all whitespace-nowrap shadow-md shadow-[#8B5CF6]/20"
        >
          {primaryActionLabel}
        </button>
        {secondaryActionLabel && onSecondaryAction && (
          <button
            type="button"
            onClick={onSecondaryAction}
            className="rounded-xl border border-white/[0.1] bg-[#292638] px-3.5 py-2 text-xs font-medium text-[#F5F3FF] hover:border-[#A78BFA]/40 transition-colors whitespace-nowrap"
          >
            {secondaryActionLabel}
          </button>
        )}
      </div>
    </section>
  );
}

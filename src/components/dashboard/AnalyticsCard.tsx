import React from 'react';

interface AnalyticsCardProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  children: React.ReactNode;
}

export function AnalyticsCard({
  title,
  subtitle,
  actionLabel,
  onAction,
  children,
}: AnalyticsCardProps) {
  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C]/90 p-5 flex flex-col justify-between shadow-lg shadow-black/15">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-[#F5F3FF]">{title}</h2>
          {subtitle && <p className="text-xs text-[#A6A1B5] mt-0.5">{subtitle}</p>}
        </div>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="text-xs font-medium text-[#A78BFA] hover:text-[#C4B5FD] whitespace-nowrap shrink-0"
          >
            {actionLabel}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

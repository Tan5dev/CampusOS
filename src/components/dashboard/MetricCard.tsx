import React from 'react';
import { LucideIcon } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';

interface MetricCardProps {
  label: string;
  value: string;
  sublabel: string;
  trend?: string;
  trendTone?: 'positive' | 'warning' | 'neutral';
  icon: LucideIcon;
  sparkline?: { v: number }[];
  sparkColor?: string;
  onClick?: () => void;
}

export function MetricCard({
  label,
  value,
  sublabel,
  trend,
  trendTone = 'neutral',
  icon: Icon,
  sparkline,
  sparkColor = '#A78BFA',
  onClick,
}: MetricCardProps) {
  const trendClass =
    trendTone === 'positive'
      ? 'text-emerald-300'
      : trendTone === 'warning'
      ? 'text-amber-300'
      : 'text-[#C4B5FD]';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className="text-left rounded-2xl border border-white/[0.08] bg-[#201E2C]/90 p-4 hover:border-[#A78BFA]/40 transition-all flex flex-col justify-between gap-3 shadow-md shadow-black/15 disabled:cursor-default"
    >
      <div className="flex items-center justify-between gap-2 w-full">
        <span className="text-xs font-medium text-[#A6A1B5] truncate">{label}</span>
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#292638] border border-white/[0.06] text-[#A78BFA]">
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </div>
      </div>

      <div className="flex items-end justify-between gap-3 w-full">
        <div className="min-w-0">
          <p className="text-2xl font-bold font-mono tabular-nums text-[#F5F3FF]">{value}</p>
          <p className="text-[11px] text-[#A6A1B5] mt-1 truncate">
            {trend && <span className={`font-medium mr-1.5 ${trendClass}`}>{trend}</span>}
            <span>{sublabel}</span>
          </p>
        </div>

        {sparkline && sparkline.length > 1 && (
          <div className="h-10 w-20 shrink-0" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sparkline} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke={sparkColor}
                  strokeWidth={1.75}
                  fill={sparkColor}
                  fillOpacity={0.18}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </button>
  );
}

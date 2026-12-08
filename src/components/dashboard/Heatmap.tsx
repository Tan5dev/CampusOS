import React, { useMemo, useState } from 'react';
import { CampusDatabase } from '../../types/campus';
import { TimeframeView } from '../layout/Header';

interface HeatmapProps {
  db: CampusDatabase;
  timeframe: TimeframeView;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const JS_DAY_TO_INDEX = [6, 0, 1, 2, 3, 4, 5]; // JS Sun=0 -> idx 6, Mon=1 -> idx 0

export function Heatmap({ db, timeframe }: HeatmapProps) {
  const [hoveredCell, setHoveredCell] = useState<{
    category: string;
    day: string;
    count: number;
  } | null>(null);

  const matrix = useMemo(() => {
    const windowDays = timeframe === 'weekly' ? 7 : 30;
    const cutoffMs = Date.now() - windowDays * 86400000;

    const rows: { category: string; counts: number[] }[] = [
      { category: 'Campus Requests', counts: [0, 0, 0, 0, 0, 0, 0] },
      { category: 'Attendance Logs', counts: [0, 0, 0, 0, 0, 0, 0] },
      { category: 'Assignments Due/Pub', counts: [0, 0, 0, 0, 0, 0, 0] },
      { category: 'Events & Notices', counts: [0, 0, 0, 0, 0, 0, 0] },
      { category: 'Activity Audit', counts: [0, 0, 0, 0, 0, 0, 0] },
    ];

    const addIso = (rowIdx: number, isoDate: string, weight = 1) => {
      const dt = new Date(isoDate);
      if (isNaN(dt.getTime())) return;
      const dayIdx = JS_DAY_TO_INDEX[dt.getDay()];
      rows[rowIdx].counts[dayIdx] += weight;
    };

    db.requests.forEach((r) => {
      const ts = new Date(r.createdAt).getTime();
      if (ts >= cutoffMs || timeframe === 'monthly') addIso(0, r.createdAt, 1);
    });

    // Aggregate attendance sessions by unique subject+date so cells reflect real class sessions
    const seenSessions = new Set<string>();
    db.attendance.forEach((a) => {
      const key = `${a.subjectId}::${a.date}`;
      if (!seenSessions.has(key)) {
        seenSessions.add(key);
        addIso(1, `${a.date}T09:00:00`, 1);
      }
    });

    db.assignments.forEach((a) => addIso(2, `${a.dueDate}T12:00:00`, 1));
    db.announcements.forEach((an) => addIso(3, an.createdAt, 1));
    db.events.forEach((ev) => addIso(3, `${ev.date}T12:00:00`, 1));
    db.activityLogs.forEach((log) => addIso(4, log.timestamp, 1));

    const maxCount = Math.max(
      1,
      ...rows.flatMap((r) => r.counts)
    );

    return { rows, maxCount };
  }, [db, timeframe]);

  const getCellStyle = (count: number, maxCount: number) => {
    if (count === 0) return 'bg-[#292638]/60 border-white/[0.04] text-[#A6A1B5]/40';
    const ratio = count / maxCount;
    if (ratio >= 0.8) return 'bg-[#A78BFA] border-[#C4B5FD]/50 text-[#12121A] font-semibold';
    if (ratio >= 0.55) return 'bg-[#8B5CF6] border-[#A78BFA]/40 text-[#F5F3FF]';
    if (ratio >= 0.3) return 'bg-[#6D28D9]/80 border-[#8B5CF6]/30 text-[#F5F3FF]';
    return 'bg-[#4C1D95]/65 border-[#8B5CF6]/20 text-[#C4B5FD]';
  };

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C]/90 p-5 flex flex-col justify-between">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-4">
        <div>
          <h2 className="text-base font-semibold text-[#F5F3FF]">
            Campus Activity Heatmap
          </h2>
          <p className="text-xs text-[#A6A1B5] mt-0.5">
            {timeframe === 'weekly' ? '7-day engagement intensity' : '30-day weekday distribution'} computed from live CampusOS records
          </p>
        </div>

        <div className="text-xs font-mono text-[#C4B5FD] min-h-[18px]">
          {hoveredCell
            ? `${hoveredCell.category} · ${hoveredCell.day}: ${hoveredCell.count} item(s)`
            : 'Hover cell to inspect count'}
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[440px] space-y-2">
          <div className="grid grid-cols-[150px_repeat(7,1fr)] gap-2 text-[11px] text-[#A6A1B5]">
            <div />
            {DAYS.map((d) => (
              <div key={d} className="text-center font-medium">
                {d}
              </div>
            ))}
          </div>

          {matrix.rows.map((row) => (
            <div key={row.category} className="grid grid-cols-[150px_repeat(7,1fr)] gap-2 items-center">
              <span className="text-xs text-[#A6A1B5] truncate pr-2">{row.category}</span>
              {row.counts.map((count, idx) => (
                <button
                  key={`${row.category}-${DAYS[idx]}`}
                  type="button"
                  onMouseEnter={() =>
                    setHoveredCell({ category: row.category, day: DAYS[idx], count })
                  }
                  onFocus={() =>
                    setHoveredCell({ category: row.category, day: DAYS[idx], count })
                  }
                  onMouseLeave={() => setHoveredCell(null)}
                  className={`h-8 rounded-lg border font-mono tabular-nums text-[11px] transition-transform hover:scale-[1.04] focus:outline-none focus:ring-1 focus:ring-[#67E8F9] ${getCellStyle(
                    count,
                    matrix.maxCount
                  )}`}
                  aria-label={`${row.category} on ${DAYS[idx]}: ${count}`}
                >
                  {count > 0 ? count : '·'}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-[#A6A1B5]">
        <span>Intensity scale (derived from actual signals)</span>
        <div className="flex items-center gap-1.5">
          <span>Low</span>
          <span className="h-3 w-3 rounded bg-[#292638]" />
          <span className="h-3 w-3 rounded bg-[#4C1D95]/70" />
          <span className="h-3 w-3 rounded bg-[#6D28D9]/80" />
          <span className="h-3 w-3 rounded bg-[#8B5CF6]" />
          <span className="h-3 w-3 rounded bg-[#A78BFA]" />
          <span>High</span>
        </div>
      </div>
    </section>
  );
}

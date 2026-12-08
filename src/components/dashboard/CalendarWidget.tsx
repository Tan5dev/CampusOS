import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  FileText,
  GraduationCap,
  Megaphone,
} from 'lucide-react';
import { CampusDatabase, User } from '../../types/campus';
import { ActivityCard } from './ActivityCard';

interface CalendarWidgetProps {
  db: CampusDatabase;
  user: User;
  onNavigate: (view: string, entityId?: string) => void;
}

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export function CalendarWidget({ db, user, onNavigate }: CalendarWidgetProps) {
  const today = new Date();
  const todayIso = today.toISOString().split('T')[0];

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  // Collect real dated items: events, assignments, exams
  const datedItems = useMemo(() => {
    const map = new Map<string, { type: 'event' | 'assignment' | 'exam'; label: string }[]>();
    const add = (dateStr: string, type: 'event' | 'assignment' | 'exam', label: string) => {
      const list = map.get(dateStr) ?? [];
      list.push({ type, label });
      map.set(dateStr, list);
    };

    db.events.forEach((e) => add(e.date, 'event', e.title));
    db.assignments.forEach((a) => add(a.dueDate, 'assignment', `${a.subjectCode}: ${a.title}`));
    db.exams.forEach((ex) => add(ex.date, 'exam', `${ex.subjectCode} ${ex.examType}`));

    return map;
  }, [db.events, db.assignments, db.exams]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: { day: number | null; iso: string | null }[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // Build compact activity list below calendar (filtered by selectedDate if picked, else upcoming)
  const upcomingActivities = useMemo(() => {
    const items: {
      id: string;
      title: string;
      category: string;
      dateTime: string;
      status: string;
      icon: typeof CalendarIcon;
      tone: 'purple' | 'cyan' | 'amber' | 'rose' | 'emerald';
      view: string;
    }[] = [];

    const studentId = user.linkedStudentId ?? 'stu-01';

    db.assignments
      .filter((a) => (selectedDate ? a.dueDate === selectedDate : a.dueDate >= todayIso))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 2)
      .forEach((a) => {
        const st = user.role === 'student' ? a.statusByStudent[studentId] ?? 'Pending' : `${a.maxMarks} marks`;
        items.push({
          id: `act-asg-${a.id}`,
          title: `${a.subjectCode}: ${a.title}`,
          category: 'Assignment',
          dateTime: a.dueDate,
          status: user.role === 'student' ? `Status: ${st}` : `Due · ${st}`,
          icon: FileText,
          tone: 'amber',
          view: 'assignments',
        });
      });

    db.events
      .filter((e) => (selectedDate ? e.date === selectedDate : e.date >= todayIso))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 2)
      .forEach((e) => {
        const reg = e.registeredUserIds.includes(user.id);
        items.push({
          id: `act-evt-${e.id}`,
          title: e.title,
          category: e.category,
          dateTime: `${e.date} · ${e.time}`,
          status: reg ? 'Registered' : `${e.registeredCount}/${e.capacity} spots`,
          icon: CalendarIcon,
          tone: 'purple',
          view: 'campus-connect',
        });
      });

    if (!selectedDate) {
      const latestAnn = db.announcements[0];
      if (latestAnn) {
        items.push({
          id: `act-ann-${latestAnn.id}`,
          title: latestAnn.title,
          category: 'Announcement',
          dateTime: new Date(latestAnn.createdAt).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
          }),
          status: `${latestAnn.priority} · ${latestAnn.authorName}`,
          icon: Megaphone,
          tone: 'cyan',
          view: 'campus-connect',
        });
      }
    } else {
      db.exams
        .filter((ex) => ex.date === selectedDate)
        .forEach((ex) => {
          items.push({
            id: `act-ex-${ex.id}`,
            title: `${ex.subjectCode} ${ex.subjectName}`,
            category: ex.examType,
            dateTime: `${ex.startTime}–${ex.endTime}`,
            status: ex.venue,
            icon: GraduationCap,
            tone: 'rose',
            view: 'academics',
          });
        });
    }

    return items.slice(0, 4);
  }, [db.assignments, db.events, db.announcements, db.exams, selectedDate, todayIso, user]);

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C]/90 backdrop-blur-md p-5 flex flex-col justify-between h-full shadow-lg shadow-black/20">
      <div>
        {/* Calendar Header */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-[#F5F3FF]">{monthLabel}</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="rounded-lg p-1 text-[#A6A1B5] hover:bg-[#292638] hover:text-[#F5F3FF] transition-colors"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="rounded-lg p-1 text-[#A6A1B5] hover:bg-[#292638] hover:text-[#F5F3FF] transition-colors"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Weekday Row */}
        <div className="grid grid-cols-7 gap-1 text-center mb-1">
          {WEEKDAYS.map((w) => (
            <span key={w} className="text-[10px] font-medium text-[#A6A1B5] py-1">
              {w}
            </span>
          ))}
        </div>

        {/* Date Cells */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {calendarCells.map((cell, idx) => {
            if (!cell.day || !cell.iso) {
              return <div key={`empty-${idx}`} className="h-7" />;
            }
            const isToday = cell.iso === todayIso;
            const isSelected = cell.iso === selectedDate;
            const hasEvents = datedItems.has(cell.iso);

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() =>
                  setSelectedDate((prev) => (prev === cell.iso ? null : cell.iso))
                }
                title={
                  hasEvents
                    ? datedItems
                        .get(cell.iso)
                        ?.map((i) => i.label)
                        .join(' | ')
                    : cell.iso
                }
                className={`relative h-7 w-full rounded-lg text-xs font-mono tabular-nums transition-all flex items-center justify-center ${
                  isSelected
                    ? 'bg-[#8B5CF6] text-[#F5F3FF] font-semibold'
                    : isToday
                    ? 'border border-[#67E8F9]/60 bg-[#67E8F9]/15 text-[#67E8F9] font-semibold'
                    : hasEvents
                    ? 'bg-[#292638] text-[#F5F3FF] hover:bg-[#343047]'
                    : 'text-[#A6A1B5] hover:bg-[#292638]/60 hover:text-[#F5F3FF]'
                }`}
              >
                <span>{cell.day}</span>
                {hasEvents && !isSelected && (
                  <span
                    className="absolute bottom-0.5 h-1 w-1 rounded-full bg-[#A78BFA]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Activities Below Calendar */}
        <div className="mt-4 pt-3 border-t border-white/[0.08] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#F5F3FF]">
              {selectedDate ? `Schedule · ${selectedDate}` : 'Upcoming Campus Activities'}
            </span>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="text-[11px] text-[#A78BFA] hover:text-[#C4B5FD]"
              >
                Reset
              </button>
            )}
          </div>

          {upcomingActivities.length === 0 ? (
            <p className="text-xs text-[#A6A1B5] py-3 text-center">
              No deadlines or events on this date.
            </p>
          ) : (
            <div className="space-y-2">
              {upcomingActivities.map((act) => (
                <ActivityCard
                  key={act.id}
                  title={act.title}
                  category={act.category}
                  dateTime={act.dateTime}
                  status={act.status}
                  icon={act.icon}
                  tone={act.tone}
                  onClick={() => onNavigate(act.view)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onNavigate('campus-connect')}
        className="mt-3 w-full rounded-xl border border-white/[0.08] bg-[#292638] py-2 text-xs font-medium text-[#C4B5FD] hover:border-[#A78BFA]/40 hover:text-[#F5F3FF] transition-colors"
      >
        Explore Events &amp; Notices
      </button>
    </section>
  );
}

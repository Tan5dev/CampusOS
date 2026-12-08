import React, { useEffect, useState } from 'react';
import { BookOpen, Calendar, GraduationCap } from 'lucide-react';
import { CampusDatabase, User } from '../../types/campus';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export function AcademicsView({
  db,
  user,
  initialTab = 'timetable',
}: {
  db: CampusDatabase;
  user: User;
  initialTab?: 'timetable' | 'subjects' | 'exams';
}) {
  const [tab, setTab] = useState<'timetable' | 'subjects' | 'exams'>(initialTab);
  const [selectedDay, setSelectedDay] = useState<string>('All');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const slots = db.timetable.filter((slot) => {
    if (user.role === 'faculty' && user.linkedFacultyId && slot.facultyId !== user.linkedFacultyId) {
      return false;
    }
    if (selectedDay !== 'All' && slot.day !== selectedDay) return false;
    return true;
  });

  const subjectsToShow =
    user.role === 'faculty' && user.linkedFacultyId
      ? db.subjects.filter((s) => s.facultyId === user.linkedFacultyId)
      : db.subjects;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#A6A1B5]">
            Academic Management · Sample B.Tech CSE Semester 5 Curriculum
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F5F3FF]">
            {tab === 'timetable'
              ? 'Weekly Timetable'
              : user.role === 'faculty'
              ? 'My Classes & Academic Schedule'
              : 'Academics, Timetable & Exams'}
          </h1>
        </div>

        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#201E2C] p-1 self-start">
          {([
            { id: 'timetable', label: 'Timetable' },
            { id: 'subjects', label: 'Subjects' },
            { id: 'exams', label: 'Examinations' },
          ] as const).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] text-[#12121A] font-semibold'
                  : 'text-[#A6A1B5] hover:text-[#F5F3FF]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'timetable' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', ...DAYS] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDay(d)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                  selectedDay === d
                    ? 'bg-[#8B5CF6]/20 text-[#F5F3FF] border border-[#A78BFA]/35'
                    : 'bg-[#201E2C] text-[#A6A1B5] border border-white/[0.08] hover:text-[#F5F3FF]'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#12121A]/70 text-xs text-[#A6A1B5]">
                    <th className="py-3 px-4">Day</th>
                    <th className="py-3 px-4">Time</th>
                    <th className="py-3 px-4">Course</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Room</th>
                    <th className="py-3 px-4">Instructor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {slots.map((slot) => (
                    <tr key={slot.id} className="hover:bg-[#292638]/50 transition-colors">
                      <td className="py-3 px-4 text-xs font-medium text-[#C4B5FD]">{slot.day}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#67E8F9]">
                        {slot.startTime}–{slot.endTime}
                      </td>
                      <td className="py-3 px-4 text-sm font-medium text-[#F5F3FF]">
                        {slot.subjectCode} · {slot.subjectName}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#A6A1B5]">{slot.type}</td>
                      <td className="py-3 px-4 font-mono text-xs text-[#F5F3FF]">{slot.room}</td>
                      <td className="py-3 px-4 text-xs text-[#A6A1B5]">{slot.facultyName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'subjects' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {subjectsToShow.map((sub) => (
            <div key={sub.id} className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#A6A1B5]">
                <span className="font-mono text-[#C4B5FD]">{sub.code}</span>
                <span className="font-mono tabular-nums">{sub.credits} Credits</span>
              </div>
              <h2 className="text-base font-semibold text-[#F5F3FF] flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[#A78BFA] shrink-0" />
                <span>{sub.name}</span>
              </h2>
              <p className="text-xs text-[#F5F3FF]">Faculty: {sub.facultyName}</p>
              <p className="text-xs text-[#A6A1B5]">Primary Room: {sub.room} · Semester {sub.semester}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'exams' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[...db.exams]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((ex) => (
              <div key={ex.id} className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[#67E8F9] flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{ex.date} · {ex.startTime}–{ex.endTime}</span>
                  </span>
                  <span className="text-amber-300 font-medium">{ex.examType}</span>
                </div>
                <h2 className="text-base font-semibold text-[#F5F3FF] flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-[#A78BFA] shrink-0" />
                  <span>{ex.subjectCode} · {ex.subjectName}</span>
                </h2>
                <p className="text-xs text-[#F5F3FF]">Venue: {ex.venue}</p>
                <p className="text-xs text-[#A6A1B5]">{ex.syllabusUnits}</p>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

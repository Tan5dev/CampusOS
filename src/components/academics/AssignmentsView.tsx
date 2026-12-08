import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Plus, Search, X } from 'lucide-react';
import { AssignmentStatus, CampusDatabase, User } from '../../types/campus';
import { hasPermission } from '../../services/permissions';

interface AssignmentsViewProps {
  db: CampusDatabase;
  user: User;
  onCreateAssignment: (payload: {
    title: string;
    description: string;
    subjectId: string;
    dueDate: string;
    maxMarks: number;
  }) => void;
  onToggleStudentAssignmentStatus: (assignmentId: string, nextStatus: AssignmentStatus) => void;
}

export function AssignmentsView({
  db,
  user,
  onCreateAssignment,
  onToggleStudentAssignmentStatus,
}: AssignmentsViewProps) {
  const canCreate = hasPermission(user, 'assignment:create');
  const canUpdateOwn = hasPermission(user, 'assignment:update_own_status');
  const studentId = user.linkedStudentId ?? 'stu-01';
  const todayStr = new Date().toISOString().split('T')[0];

  const [filterTab, setFilterTab] = useState<'all' | 'upcoming' | 'overdue' | 'completed'>('all');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState(db.subjects[0]?.id ?? 'sub-ds');
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0]
  );
  const [maxMarks, setMaxMarks] = useState('25');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filteredAssignments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.assignments
      .filter((a) => {
        const myStatus = a.statusByStudent[studentId] ?? 'Pending';
        const isOverdue = a.dueDate < todayStr && (myStatus === 'Pending' || myStatus === 'Overdue');
        const isDone = myStatus === 'Submitted' || myStatus === 'Evaluated';

        if (filterTab === 'upcoming') return a.dueDate >= todayStr && !isDone;
        if (filterTab === 'overdue') return isOverdue;
        if (filterTab === 'completed') return isDone;
        return true;
      })
      .filter((a) => {
        if (!q) return true;
        return (
          a.title.toLowerCase().includes(q) ||
          a.subjectCode.toLowerCase().includes(q) ||
          a.subjectName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [db.assignments, filterTab, search, studentId, todayStr]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (title.trim().length < 5) errs.title = 'Enter an assignment title (min 5 characters).';
    if (description.trim().length < 10) errs.description = 'Enter clear instructions (min 10 characters).';
    if (!dueDate) errs.dueDate = 'Choose a valid due date.';
    const marks = parseInt(maxMarks, 10);
    if (isNaN(marks) || marks < 5 || marks > 100) errs.maxMarks = 'Max marks must be between 5 and 100.';
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    onCreateAssignment({
      title: title.trim(),
      description: description.trim(),
      subjectId,
      dueDate,
      maxMarks: marks,
    });
    setTitle('');
    setDescription('');
    setErrors({});
    setCreateOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#A6A1B5]">
            Academic Management · Sample Coursework ({db.assignments.length} assignments)
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F5F3FF]">
            Assignments &amp; Coursework
          </h1>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-sm font-semibold text-[#12121A] hover:brightness-110 transition-all whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Publish Assignment</span>
          </button>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-white/[0.08] bg-[#201E2C] p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'upcoming', 'overdue', 'completed'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterTab(tab)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                filterTab === tab
                  ? 'bg-[#8B5CF6]/20 text-[#F5F3FF] border border-[#A78BFA]/35'
                  : 'text-[#A6A1B5] hover:text-[#F5F3FF] hover:bg-[#292638] border border-transparent'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A6A1B5]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by subject or title..."
            className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] py-1.5 pl-9 pr-3 text-sm text-[#F5F3FF] placeholder:text-[#A6A1B5]/60 focus:border-[#A78BFA]/60 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredAssignments.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-white/[0.08] bg-[#201E2C] p-10 text-center">
            <p className="text-sm font-medium text-[#F5F3FF]">No assignments match this filter</p>
          </div>
        ) : (
          filteredAssignments.map((asg) => {
            const myStatus = asg.statusByStudent[studentId] ?? 'Pending';
            const isDone = myStatus === 'Submitted' || myStatus === 'Evaluated';
            const isOverdue = asg.dueDate < todayStr && !isDone;
            const submittedTotal = Object.values(asg.statusByStudent).filter(
              (s) => s === 'Submitted' || s === 'Evaluated'
            ).length;

            return (
              <article
                key={asg.id}
                className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 flex flex-col justify-between gap-4 hover:border-[#A78BFA]/30 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#A6A1B5]">
                    <span className="font-mono text-[#C4B5FD]">
                      {asg.subjectCode} · {asg.subjectName}
                    </span>
                    <span className="font-mono tabular-nums">{asg.maxMarks} marks</span>
                  </div>
                  <h2 className="mt-2 text-base font-semibold text-[#F5F3FF]">{asg.title}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#A6A1B5]">{asg.description}</p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
                  <div className="text-xs">
                    <span className="text-[#A6A1B5]">Due </span>
                    <span
                      className={`font-mono tabular-nums font-medium ${
                        isOverdue ? 'text-rose-300' : 'text-[#F5F3FF]'
                      }`}
                    >
                      {asg.dueDate}
                    </span>
                    <span className="text-[#A6A1B5] ml-2">· {asg.facultyName}</span>
                  </div>

                  {canUpdateOwn ? (
                    <button
                      type="button"
                      onClick={() =>
                        onToggleStudentAssignmentStatus(
                          asg.id,
                          isDone ? 'Pending' : 'Submitted'
                        )
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap ${
                        isDone
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 hover:bg-emerald-500/25'
                          : 'bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] text-[#12121A] font-semibold hover:brightness-110'
                      }`}
                    >
                      {isDone ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{myStatus}</span>
                        </>
                      ) : (
                        <>
                          <Clock className="h-3.5 w-3.5" />
                          <span>Mark Submitted</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="font-mono tabular-nums text-xs text-[#67E8F9]">
                      {submittedTotal}/{db.students.length} submitted
                    </span>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-asg-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-white/[0.08] bg-[#201E2C] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2 id="create-asg-title" className="text-lg font-semibold text-[#F5F3FF]">
                Publish New Assignment
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1.5 text-[#A6A1B5] hover:bg-[#292638]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#F5F3FF] mb-1">Subject</label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                >
                  {db.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#F5F3FF] mb-1">Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Paxos Leader Lease Implementation"
                  className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                />
                {errors.title && <p className="mt-1 text-xs text-rose-300">{errors.title}</p>}
              </div>
              <div>
                <label className="block text-xs font-medium text-[#F5F3FF] mb-1">Description *</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Deliverables, rubric, and submission format..."
                  className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                />
                {errors.description && <p className="mt-1 text-xs text-rose-300">{errors.description}</p>}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#F5F3FF] mb-1">Due Date *</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm font-mono text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                  />
                  {errors.dueDate && <p className="mt-1 text-xs text-rose-300">{errors.dueDate}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#F5F3FF] mb-1">Max Marks *</label>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={maxMarks}
                    onChange={(e) => setMaxMarks(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm font-mono text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                  />
                  {errors.maxMarks && <p className="mt-1 text-xs text-rose-300">{errors.maxMarks}</p>}
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-white/[0.08] px-4 py-2 text-sm text-[#A6A1B5] hover:bg-[#292638]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-sm font-semibold text-[#12121A]"
                >
                  Publish Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

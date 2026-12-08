import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Calendar,
  Check,
  MapPin,
  Megaphone,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  Announcement,
  AnnouncementPriority,
  CampusDatabase,
  CampusEvent,
  EventCategory,
  User,
} from '../../types/campus';
import { hasPermission } from '../../services/permissions';

interface CampusConnectViewProps {
  db: CampusDatabase;
  user: User;
  defaultTab?: 'all' | 'announcements' | 'events';
  onPublishAnnouncement: (
    payload: Omit<Announcement, 'id' | 'createdAt' | 'authorName' | 'authorRole' | 'isDemoData'>
  ) => void;
  onCreateEvent: (
    payload: Omit<CampusEvent, 'id' | 'registeredCount' | 'bookmarkedByUserIds' | 'registeredUserIds' | 'isDemoData'>
  ) => void;
  onToggleBookmark: (eventId: string) => void;
  onToggleRegister: (eventId: string) => void;
}

const EVENT_CATEGORIES: EventCategory[] = [
  'Workshop',
  'Hackathon',
  'Technical Competition',
  'Student Club',
  'Campus Activity',
];

export function CampusConnectView({
  db,
  user,
  defaultTab = 'all',
  onPublishAnnouncement,
  onCreateEvent,
  onToggleBookmark,
  onToggleRegister,
}: CampusConnectViewProps) {
  const canAnnounce = hasPermission(user, 'announcement:publish');
  const canCreateEvent = hasPermission(user, 'event:create');

  const [tab, setTab] = useState<'all' | 'announcements' | 'events'>(defaultTab);
  const [search, setSearch] = useState('');
  const [eventCatFilter, setEventCatFilter] = useState<'All' | EventCategory>('All');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  const [annModalOpen, setAnnModalOpen] = useState(false);
  const [evtModalOpen, setEvtModalOpen] = useState(false);

  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annCategory, setAnnCategory] = useState<Announcement['category']>('Academic');
  const [annPriority, setAnnPriority] = useState<AnnouncementPriority>('Important');
  const [annAudience, setAnnAudience] = useState<Announcement['targetAudience']>('All Campus');
  const [annErr, setAnnErr] = useState('');

  const [evtTitle, setEvtTitle] = useState('');
  const [evtDesc, setEvtDesc] = useState('');
  const [evtCat, setEvtCat] = useState<EventCategory>('Workshop');
  const [evtOrg, setEvtOrg] = useState('');
  const [evtDate, setEvtDate] = useState(new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]);
  const [evtTime, setEvtTime] = useState('04:00 PM');
  const [evtVenue, setEvtVenue] = useState('');
  const [evtCap, setEvtCap] = useState('100');
  const [evtErr, setEvtErr] = useState('');

  const filteredAnnouncements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.announcements.filter((a) => {
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
  }, [db.announcements, search]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.events
      .filter((e) => (eventCatFilter === 'All' ? true : e.category === eventCatFilter))
      .filter((e) => (onlyBookmarked ? e.bookmarkedByUserIds.includes(user.id) : true))
      .filter((e) => {
        if (!q) return true;
        return (
          e.title.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          e.organizer.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [db.events, eventCatFilter, onlyBookmarked, search, user.id]);

  const handlePublishAnn = (e: React.FormEvent) => {
    e.preventDefault();
    if (annTitle.trim().length < 5 || annContent.trim().length < 15) {
      setAnnErr('Please provide both a descriptive title and announcement content.');
      return;
    }
    onPublishAnnouncement({
      title: annTitle.trim(),
      content: annContent.trim(),
      category: annCategory,
      priority: annPriority,
      targetAudience: annAudience,
    });
    setAnnTitle('');
    setAnnContent('');
    setAnnErr('');
    setAnnModalOpen(false);
  };

  const handleCreateEvt = (e: React.FormEvent) => {
    e.preventDefault();
    const cap = parseInt(evtCap, 10);
    if (evtTitle.trim().length < 5 || evtDesc.trim().length < 10 || evtVenue.trim().length < 3 || isNaN(cap) || cap < 10) {
      setEvtErr('Fill all event details including venue and capacity (minimum 10).');
      return;
    }
    onCreateEvent({
      title: evtTitle.trim(),
      description: evtDesc.trim(),
      category: evtCat,
      organizer: evtOrg.trim() || 'Campus Student Council',
      date: evtDate,
      time: evtTime,
      venue: evtVenue.trim(),
      capacity: cap,
    });
    setEvtTitle('');
    setEvtDesc('');
    setEvtOrg('');
    setEvtVenue('');
    setEvtErr('');
    setEvtModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#A6A1B5]">
            Campus Connect · Sample Campus Announcements &amp; Events (Demo Data)
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F5F3FF]">
            Communication &amp; Campus Opportunities
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canAnnounce && (
            <button
              type="button"
              onClick={() => setAnnModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#201E2C] px-3.5 py-2 text-xs font-medium text-[#F5F3FF] hover:border-[#A78BFA]/40 transition-colors whitespace-nowrap"
            >
              <Megaphone className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
              <span>Publish Announcement</span>
            </button>
          )}
          {canCreateEvent && (
            <button
              type="button"
              onClick={() => setEvtModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-3.5 py-2 text-xs font-semibold text-[#12121A] hover:brightness-110 transition-all whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Create Event</span>
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {([
            { id: 'all', label: 'All Feed' },
            { id: 'announcements', label: `Announcements (${db.announcements.length})` },
            { id: 'events', label: `Events & Clubs (${db.events.length})` },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#8B5CF6]/20 text-[#F5F3FF] border border-[#A78BFA]/35'
                  : 'text-[#A6A1B5] hover:text-[#F5F3FF] border border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A6A1B5]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search announcements or events..."
            className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] py-1.5 pl-9 pr-3 text-sm text-[#F5F3FF] placeholder:text-[#A6A1B5]/60 focus:border-[#A78BFA]/60 focus:outline-none"
          />
        </div>
      </div>

      {(tab === 'all' || tab === 'announcements') && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-[#F5F3FF]">Official Announcements</h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredAnnouncements.map((ann) => (
              <article key={ann.id} className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A6A1B5]">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-semibold ${
                        ann.priority === 'Urgent'
                          ? 'text-rose-300'
                          : ann.priority === 'Important'
                          ? 'text-amber-300'
                          : 'text-[#67E8F9]'
                      }`}
                    >
                      {ann.priority}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{ann.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>Audience: {ann.targetAudience}</span>
                  </div>
                  {ann.isDemoData && <span className="text-[11px] text-[#A6A1B5]/70">Demo Data</span>}
                </div>
                <h3 className="text-base font-semibold text-[#F5F3FF]">{ann.title}</h3>
                <p className="text-xs leading-relaxed text-[#A6A1B5]">{ann.content}</p>
                <p className="text-[11px] text-[#C4B5FD] pt-1">
                  Posted by {ann.authorName} · {new Date(ann.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {(tab === 'all' || tab === 'events') && (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-semibold text-[#F5F3FF]">
              Events, Hackathons &amp; Workshops
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={eventCatFilter}
                onChange={(e) => setEventCatFilter(e.target.value as 'All' | EventCategory)}
                aria-label="Filter events by category"
                className="rounded-xl border border-white/[0.08] bg-[#201E2C] px-3 py-1.5 text-xs text-[#F5F3FF] focus:outline-none"
              >
                <option value="All">All Event Types</option>
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setOnlyBookmarked((b) => !b)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  onlyBookmarked
                    ? 'border-[#A78BFA]/45 bg-[#8B5CF6]/20 text-[#F5F3FF]'
                    : 'border-white/[0.08] bg-[#201E2C] text-[#A6A1B5] hover:text-[#F5F3FF]'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                <span>Bookmarked</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredEvents.map((evt) => {
              const isBookmarked = evt.bookmarkedByUserIds.includes(user.id);
              const isRegistered = evt.registeredUserIds.includes(user.id);
              return (
                <article
                  key={evt.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-5 flex flex-col justify-between gap-4 hover:border-[#A78BFA]/30 transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#A6A1B5]">
                      <span className="font-medium text-[#C4B5FD]">{evt.category}</span>
                      <span className="text-[11px] text-[#A6A1B5]/70">
                        {evt.isDemoData ? 'Sample Event' : 'User Created'}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[#F5F3FF]">{evt.title}</h3>
                    <p className="text-xs leading-relaxed text-[#A6A1B5]">{evt.description}</p>
                    <div className="pt-2 space-y-1 text-xs text-[#A6A1B5]">
                      <p className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#A78BFA]" />
                        <span className="font-mono text-[#F5F3FF]">{evt.date} · {evt.time}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#A78BFA]" />
                        <span>{evt.venue}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-[#A78BFA]" />
                        <span className="font-mono tabular-nums">
                          {evt.registeredCount} / {evt.capacity} registered · {evt.organizer}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(evt.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                        isBookmarked
                          ? 'border-amber-400/35 bg-amber-500/10 text-amber-300'
                          : 'border-white/[0.08] text-[#A6A1B5] hover:bg-[#292638] hover:text-[#F5F3FF]'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      <span>{isBookmarked ? 'Saved' : 'Bookmark'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleRegister(evt.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                        isRegistered
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 hover:bg-emerald-500/25'
                          : 'bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] text-[#12121A] hover:brightness-110'
                      }`}
                    >
                      {isRegistered ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Registered</span>
                        </>
                      ) : (
                        <span>Register Interest</span>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {annModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl border border-white/[0.08] bg-[#201E2C] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2 className="text-lg font-semibold text-[#F5F3FF]">Publish Campus Announcement</h2>
              <button type="button" onClick={() => setAnnModalOpen(false)} className="rounded-lg p-1 text-[#A6A1B5] hover:bg-[#292638]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handlePublishAnn} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs text-[#F5F3FF] mb-1">Title *</label>
                <input
                  type="text"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[#F5F3FF] mb-1">Category</label>
                  <select
                    value={annCategory}
                    onChange={(e) => setAnnCategory(e.target.value as Announcement['category'])}
                    className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-2.5 py-2 text-xs text-[#F5F3FF]"
                  >
                    <option value="Academic">Academic</option>
                    <option value="Examination">Examination</option>
                    <option value="Campus Operations">Campus Operations</option>
                    <option value="Administration">Administration</option>
                    <option value="Placements">Placements</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#F5F3FF] mb-1">Priority</label>
                  <select
                    value={annPriority}
                    onChange={(e) => setAnnPriority(e.target.value as AnnouncementPriority)}
                    className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-2.5 py-2 text-xs text-[#F5F3FF]"
                  >
                    <option value="General">General</option>
                    <option value="Important">Important</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#F5F3FF] mb-1">Audience</label>
                  <select
                    value={annAudience}
                    onChange={(e) => setAnnAudience(e.target.value as Announcement['targetAudience'])}
                    className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-2.5 py-2 text-xs text-[#F5F3FF]"
                  >
                    <option value="All Campus">All Campus</option>
                    <option value="Students">Students</option>
                    <option value="Faculty">Faculty</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#F5F3FF] mb-1">Message *</label>
                <textarea
                  rows={3}
                  value={annContent}
                  onChange={(e) => setAnnContent(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
                />
              </div>
              {annErr && <p className="text-xs text-rose-300">{annErr}</p>}
              <div className="flex justify-end gap-3 pt-2 border-t border-white/[0.08]">
                <button type="button" onClick={() => setAnnModalOpen(false)} className="rounded-xl border border-white/[0.08] px-4 py-2 text-sm text-[#A6A1B5]">Cancel</button>
                <button type="submit" className="rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-sm font-semibold text-[#12121A]">Publish</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {evtModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-2xl border border-white/[0.08] bg-[#201E2C] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h2 className="text-lg font-semibold text-[#F5F3FF]">Create Campus Event</h2>
              <button type="button" onClick={() => setEvtModalOpen(false)} className="rounded-lg p-1 text-[#A6A1B5] hover:bg-[#292638]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateEvt} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs text-[#F5F3FF] mb-1">Event Title *</label>
                <input type="text" value={evtTitle} onChange={(e) => setEvtTitle(e.target.value)} className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#F5F3FF] mb-1">Category</label>
                  <select value={evtCat} onChange={(e) => setEvtCat(e.target.value as EventCategory)} className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF]">
                    {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#F5F3FF] mb-1">Organizer</label>
                  <input type="text" value={evtOrg} onChange={(e) => setEvtOrg(e.target.value)} placeholder="e.g., IEEE Student Branch" className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-xs text-[#F5F3FF]" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[#F5F3FF] mb-1">Date</label>
                  <input type="date" value={evtDate} onChange={(e) => setEvtDate(e.target.value)} className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-2.5 py-2 text-xs font-mono text-[#F5F3FF]" />
                </div>
                <div>
                  <label className="block text-xs text-[#F5F3FF] mb-1">Time</label>
                  <input type="text" value={evtTime} onChange={(e) => setEvtTime(e.target.value)} className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-2.5 py-2 text-xs font-mono text-[#F5F3FF]" />
                </div>
                <div>
                  <label className="block text-xs text-[#F5F3FF] mb-1">Capacity</label>
                  <input type="number" min={10} value={evtCap} onChange={(e) => setEvtCap(e.target.value)} className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-2.5 py-2 text-xs font-mono text-[#F5F3FF]" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#F5F3FF] mb-1">Venue *</label>
                <input type="text" value={evtVenue} onChange={(e) => setEvtVenue(e.target.value)} placeholder="e.g., Main Auditorium" className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF]" />
              </div>
              <div>
                <label className="block text-xs text-[#F5F3FF] mb-1">Description *</label>
                <textarea rows={2} value={evtDesc} onChange={(e) => setEvtDesc(e.target.value)} className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm text-[#F5F3FF]" />
              </div>
              {evtErr && <p className="text-xs text-rose-300">{evtErr}</p>}
              <div className="flex justify-end gap-3 pt-2 border-t border-white/[0.08]">
                <button type="button" onClick={() => setEvtModalOpen(false)} className="rounded-xl border border-white/[0.08] px-4 py-2 text-sm text-[#A6A1B5]">Cancel</button>
                <button type="submit" className="rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-sm font-semibold text-[#12121A]">Create Event</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

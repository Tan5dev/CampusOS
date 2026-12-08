import React, { useState } from 'react';
import {
  Database,
  Download,
  Loader2,
  Save,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import { CampusConfig, CampusDatabase, User, UserRole } from '../../types/campus';
import { userProfileService } from '../../services/userProfileService';
import { academicService } from '../../services/academicService';

interface SettingsViewProps {
  db: CampusDatabase;
  user: User;
  isDemoMode?: boolean;
  onResetDemoData?: () => void;
  onSaveConfig: (config: CampusConfig) => Promise<void>;
  onExportJson: () => void;
  onRefreshDatabase: () => Promise<void>;
  onToast: (title: string, type?: 'success' | 'info' | 'error') => void;
}

export function SettingsView({
  db,
  user,
  isDemoMode = false,
  onResetDemoData,
  onSaveConfig,
  onExportJson,
  onRefreshDatabase,
  onToast,
}: SettingsViewProps) {
  const [attendanceThreshold, setAttendanceThreshold] = useState(
    String(db.config.attendanceThreshold)
  );
  const [overdueHours, setOverdueHours] = useState(
    String(db.config.overdueHoursThreshold)
  );
  const [rules, setRules] = useState(db.config.departmentRules);
  const [savingRules, setSavingRules] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [bootstrapping, setBootstrapping] = useState(false);

  const handleRuleKeywordsChange = (ruleId: string, keywordsCsv: string) => {
    setRules((prev) =>
      prev.map((r) =>
        r.id === ruleId
          ? {
              ...r,
              keywords: keywordsCsv
                .split(',')
                .map((k) => k.trim())
                .filter(Boolean),
            }
          : r
      )
    );
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const att = Math.min(95, Math.max(50, parseInt(attendanceThreshold, 10) || 75));
    const sla = Math.min(240, Math.max(4, parseInt(overdueHours, 10) || 48));
    setSavingRules(true);
    try {
      await onSaveConfig({
        attendanceThreshold: att,
        overdueHoursThreshold: sla,
        departmentRules: rules,
      });
    } finally {
      setSavingRules(false);
    }
  };

  const handleRoleUpdate = async (
    targetUserId: string,
    updates: { role?: UserRole; isActive?: boolean }
  ) => {
    setUpdatingUserId(targetUserId);
    try {
      const updated = await userProfileService.updateUserRoleAndStatus(targetUserId, updates, user);
      await onRefreshDatabase();
      onToast(`Updated ${updated.email} (${updated.role})`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update user role.', 'error');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleBootstrapCatalog = async () => {
    setBootstrapping(true);
    try {
      await academicService.migrateDemoDataToFirestore(user);
      await onRefreshDatabase();
      onToast('Migrated CampusOS demo dataset into Cloud Firestore');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Migration failed.', 'error');
    } finally {
      setBootstrapping(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <p className="text-xs text-[#A6A1B5]">
          System Administration · Firebase Auth &amp; Cloud Firestore Security Rules
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#F5F3FF]">
          Roles, Intelligence Rules &amp; Campus Configuration
        </h1>
      </div>

      {/* Security & Persistence Summary */}
      {isDemoMode ? (
        <div className="rounded-2xl border border-[#67E8F9]/30 bg-[#67E8F9]/10 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#67E8F9] flex items-center gap-2">
              <Database className="h-4 w-4" aria-hidden="true" />
              <span>Local Demo Sandbox Mode Active</span>
            </p>
            <p className="text-xs leading-relaxed text-[#F5F3FF]/85">
              You are presenting CampusOS using pre-seeded local demo data. Role updates in the
              table below are disabled in sandbox mode; switch roles anytime from the top header.
            </p>
          </div>
          {onResetDemoData && (
            <button
              type="button"
              onClick={onResetDemoData}
              className="rounded-xl border border-[#67E8F9]/40 bg-[#201E2C] px-4 py-2 text-xs font-semibold text-[#F5F3FF] hover:bg-[#292638] whitespace-nowrap self-start"
            >
              Reset Demo Dataset
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-5 space-y-1.5">
          <p className="text-sm font-semibold text-emerald-200 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Active Firebase Auth &amp; Cloud Firestore Security Rules</span>
          </p>
          <p className="text-xs leading-relaxed text-[#F5F3FF]/85">
            All user sessions, student records, attendance logs, assignments, and role assignments are
            enforced by Cloud Firestore Security Rules. Users cannot escalate their own privileges;
            only administrators can assign or change user roles.
          </p>
        </div>
      )}

      {/* Demo Data Migration (guarded one-time Admin action on empty Firestore DBs) */}
      {!isDemoMode && user.role === 'admin' && db.departments.length === 0 && (
        <div className="rounded-2xl border border-[#A78BFA]/35 bg-[#8B5CF6]/10 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#F5F3FF] flex items-center gap-2">
              <Database className="h-4 w-4 text-[#C4B5FD]" />
              <span>Migrate CampusOS Demo Dataset to Cloud Firestore</span>
            </h2>
            <p className="text-xs text-[#A6A1B5]">
              Your Cloud Firestore departments collection is currently empty. Migrate the CampusOS
              departments, subjects, timetable, exams, faculty, sample students, requests, and
              intelligence routing rules in one guarded batch.
            </p>
          </div>
          <button
            type="button"
            disabled={bootstrapping}
            onClick={handleBootstrapCatalog}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-xs font-semibold text-[#12121A] hover:brightness-110 disabled:opacity-60 whitespace-nowrap self-start"
          >
            {bootstrapping && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Migrate Demo Data</span>
          </button>
        </div>
      )}

      {/* Admin-Only User Role & Access Management */}
      {user.role === 'admin' && (
        <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-6 space-y-4">
          <div className="border-b border-white/[0.08] pb-3">
            <h2 className="text-base font-semibold text-[#F5F3FF] flex items-center gap-2">
              <UserCog className="h-4 w-4 text-[#A78BFA]" />
              <span>User Role &amp; Access Control</span>
            </h2>
            <p className="text-xs text-[#A6A1B5] mt-0.5">
              Assign database-backed roles (<code className="text-[#C4B5FD]">student</code>,{' '}
              <code className="text-[#C4B5FD]">faculty</code>,{' '}
              <code className="text-[#C4B5FD]">admin</code>) and manage account activation.
            </p>
          </div>

          {!db.userProfiles || db.userProfiles.length === 0 ? (
            <p className="text-xs text-[#A6A1B5]">No user profiles found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs text-[#A6A1B5]">
                    <th className="py-2.5 px-3 font-medium">User</th>
                    <th className="py-2.5 px-3 font-medium">Designation</th>
                    <th className="py-2.5 px-3 font-medium">Role</th>
                    <th className="py-2.5 px-3 font-medium text-right">Account Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {db.userProfiles.map((prof) => {
                    const isSelf = prof.id === user.id;
                    const busy = updatingUserId === prof.id;
                    return (
                      <tr key={prof.id} className="hover:bg-[#292638]/50">
                        <td className="py-2.5 px-3">
                          <p className="text-xs font-medium text-[#F5F3FF]">
                            {prof.fullName} {isSelf && <span className="text-[#67E8F9]">(You)</span>}
                          </p>
                          <p className="text-[11px] text-[#A6A1B5]">{prof.email}</p>
                        </td>
                        <td className="py-2.5 px-3 text-xs text-[#A6A1B5]">{prof.designation}</td>
                        <td className="py-2.5 px-3">
                          <select
                            disabled={busy || isSelf || isDemoMode}
                            value={prof.role}
                            onChange={(e) =>
                              handleRoleUpdate(prof.id, { role: e.target.value as UserRole })
                            }
                            aria-label={`Role for ${prof.email}`}
                            className="rounded-lg border border-white/[0.08] bg-[#17161F] px-2.5 py-1 text-xs text-[#F5F3FF] capitalize disabled:opacity-60"
                          >
                            <option value="student">student</option>
                            <option value="faculty">faculty</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            disabled={busy || isSelf || isDemoMode}
                            onClick={() =>
                              handleRoleUpdate(prof.id, { isActive: !prof.isActive })
                            }
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium disabled:opacity-50 transition-colors ${
                              prof.isActive
                                ? 'border-emerald-400/30 bg-emerald-400/15 text-emerald-200 hover:bg-rose-400/15 hover:text-rose-200 hover:border-rose-400/30'
                                : 'border-rose-400/30 bg-rose-400/15 text-rose-200 hover:bg-emerald-400/15 hover:text-emerald-200 hover:border-emerald-400/30'
                            }`}
                          >
                            {prof.isActive ? 'Active' : 'Deactivated'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Threshold & Department Routing Rules */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-6 space-y-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-white/[0.08] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#F5F3FF]">
              Thresholds &amp; Department Recommendation Rules
            </h2>
            <p className="text-xs text-[#A6A1B5] mt-0.5">
              Changes immediately recalculate priority recommendations and attendance alerts.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingRules}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-xs font-semibold text-[#12121A] hover:brightness-110 disabled:opacity-60 transition-all whitespace-nowrap self-start shadow-md shadow-[#8B5CF6]/20"
          >
            {savingRules ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>Save Rules</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#A6A1B5] mb-1">
              Minimum Attendance Threshold (%)
            </label>
            <input
              type="number"
              min={50}
              max={95}
              value={attendanceThreshold}
              onChange={(e) => setAttendanceThreshold(e.target.value)}
              className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm font-mono tabular-nums text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#A6A1B5] mb-1">
              Request Overdue SLA Threshold (Hours)
            </label>
            <input
              type="number"
              min={4}
              max={240}
              value={overdueHours}
              onChange={(e) => setOverdueHours(e.target.value)}
              className="w-full rounded-xl border border-white/[0.08] bg-[#17161F] px-3 py-2 text-sm font-mono tabular-nums text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <h3 className="text-xs font-semibold text-[#C4B5FD]">
            Editable Department Keyword Mapping (comma-separated)
          </h3>
          {rules.map((rule) => (
            <div
              key={rule.id}
              className="rounded-xl border border-white/[0.08] bg-[#17161F] p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#A78BFA]">{rule.departmentName}</span>
                <span className="text-[#A6A1B5]">Categories: {rule.categories.join(', ')}</span>
              </div>
              <input
                type="text"
                defaultValue={rule.keywords.join(', ')}
                onBlur={(e) => handleRuleKeywordsChange(rule.id, e.target.value)}
                aria-label={`Keywords for ${rule.departmentName}`}
                className="w-full rounded-lg border border-white/[0.08] bg-[#292638] px-3 py-1.5 text-xs text-[#F5F3FF] focus:border-[#A78BFA] focus:outline-none"
              />
            </div>
          ))}
        </div>
      </form>

      {/* JSON Export */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-6 space-y-3">
        <h2 className="text-base font-semibold text-[#F5F3FF]">Authorized Snapshot Export</h2>
        <p className="text-xs text-[#A6A1B5]">
          Export an authorized JSON snapshot of your visible CampusOS database records.
        </p>
        <button
          type="button"
          onClick={onExportJson}
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#292638] px-4 py-2 text-xs font-medium text-[#F5F3FF] hover:border-[#A78BFA]/40 hover:text-[#C4B5FD] transition-colors whitespace-nowrap"
        >
          <Download className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
          <span>Export Campus JSON</span>
        </button>
      </section>
    </div>
  );
}

import React, { useState } from 'react';
import { Download, RotateCcw, Save, ShieldAlert, Upload } from 'lucide-react';
import { CampusConfig, CampusDatabase } from '../../types/campus';
import { ConfirmModal } from '../ui/ConfirmModal';

interface SettingsViewProps {
  db: CampusDatabase;
  onSaveConfig: (config: CampusConfig) => void;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => void;
  onResetDemoData: () => void;
}

export function SettingsView({
  db,
  onSaveConfig,
  onExportJson,
  onImportJson,
  onResetDemoData,
}: SettingsViewProps) {
  const [attendanceThreshold, setAttendanceThreshold] = useState(
    String(db.config.attendanceThreshold)
  );
  const [overdueHours, setOverdueHours] = useState(
    String(db.config.overdueHoursThreshold)
  );
  const [rules, setRules] = useState(db.config.departmentRules);
  const [importError, setImportError] = useState('');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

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

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const att = Math.min(95, Math.max(50, parseInt(attendanceThreshold, 10) || 75));
    const sla = Math.min(240, Math.max(4, parseInt(overdueHours, 10) || 48));
    onSaveConfig({
      attendanceThreshold: att,
      overdueHoursThreshold: sla,
      departmentRules: rules,
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportJson(String(reader.result ?? ''));
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Failed to parse JSON backup.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <p className="text-xs text-[#A6A1B5]">
          System Configuration · Schema v{db.schemaVersion} · LocalStorage Persistence
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#F5F3FF]">
          Intelligence Rules, Thresholds &amp; Data Portability
        </h1>
      </div>

      {/* Honest Demo Mode & Storage Notice */}
      <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-5 space-y-1.5">
        <p className="text-sm font-semibold text-amber-200 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <span>Demo Mode &amp; Local Storage Architecture</span>
        </p>
        <p className="text-xs leading-relaxed text-[#F5F3FF]/85">
          All CampusOS records are persisted locally in this browser via LocalStorage (`campusos_db_v1`).
          Data is specific to the current browser and does not sync across devices unless connected to a
          backend such as Supabase. The role switcher demonstrates role-based UI and permission checks
          and does not provide cryptographic authentication.
        </p>
      </div>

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
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2 text-xs font-semibold text-[#12121A] hover:brightness-110 transition-all whitespace-nowrap self-start shadow-md shadow-[#8B5CF6]/20"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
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

      {/* JSON Export, Import, and Reset */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#201E2C] p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#F5F3FF]">Data Backup &amp; Reset</h2>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#292638] px-4 py-2 text-xs font-medium text-[#F5F3FF] hover:border-[#A78BFA]/40 hover:text-[#C4B5FD] transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
            <span>Export Campus JSON</span>
          </button>

          <label className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#292638] px-4 py-2 text-xs font-medium text-[#F5F3FF] hover:border-[#A78BFA]/40 hover:text-[#C4B5FD] transition-colors cursor-pointer whitespace-nowrap">
            <Upload className="h-4 w-4 text-[#67E8F9]" aria-hidden="true" />
            <span>Import Campus JSON</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-400/10 px-4 py-2 text-xs font-medium text-rose-200 hover:bg-rose-400/20 transition-colors ml-auto whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset Demo Data</span>
          </button>
        </div>
        {importError && <p className="text-xs text-rose-300">{importError}</p>}
      </section>

      <ConfirmModal
        open={resetConfirmOpen}
        title="Reset Demo Data to Initial State?"
        description="This will erase all custom requests, attendance changes, assignments, announcements, and rule edits stored in this browser's LocalStorage and restore the seeded CampusOS demo dataset."
        confirmLabel="Reset Demo Data"
        destructive
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          setResetConfirmOpen(false);
          onResetDemoData();
        }}
      />
    </div>
  );
}

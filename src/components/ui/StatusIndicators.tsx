import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Wrench,
} from 'lucide-react';
import { PriorityLevel, RequestStatus } from '../../types/campus';

export function PriorityBadge({ level, score }: { level: PriorityLevel; score?: number }) {
  const styles: Record<PriorityLevel, string> = {
    Critical: 'text-rose-300 bg-rose-500/15 border-rose-400/30',
    High: 'text-amber-300 bg-amber-500/15 border-amber-400/30',
    Medium: 'text-[#C4B5FD] bg-[#8B5CF6]/20 border-[#A78BFA]/30',
    Low: 'text-[#A6A1B5] bg-white/[0.05] border-white/[0.1]',
  };

  const Icon =
    level === 'Critical'
      ? AlertOctagon
      : level === 'High'
      ? AlertTriangle
      : Info;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${styles[level]}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{level}</span>
      {score !== undefined && <span className="font-mono tabular-nums opacity-90">{score}</span>}
    </span>
  );
}

export function StatusBadge({ status }: { status: RequestStatus }) {
  const styles: Record<RequestStatus, string> = {
    Reported: 'text-[#A6A1B5] bg-[#292638] border-white/[0.08]',
    Assigned: 'text-[#C4B5FD] bg-[#8B5CF6]/15 border-[#A78BFA]/30',
    'In Progress': 'text-[#67E8F9] bg-[#67E8F9]/12 border-[#67E8F9]/30',
    Resolved: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30',
  };

  const Icon =
    status === 'Resolved'
      ? CheckCircle2
      : status === 'In Progress'
      ? Wrench
      : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${styles[status]}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

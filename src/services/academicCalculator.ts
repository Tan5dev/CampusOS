import { AttendanceRecord, Student, Subject } from '../types/campus';

export interface AttendanceSummary {
  attended: number;
  total: number;
  percentage: number;
}

export interface TargetClassesResult {
  feasible: boolean;
  alreadyMet: boolean;
  requiredClasses: number;
  projectedAttended: number;
  projectedTotal: number;
  projectedPercentage: number;
  message: string;
}

export function calculateAttendanceSummary(records: AttendanceRecord[]): AttendanceSummary {
  const total = records.length;
  if (total === 0) {
    return { attended: 0, total: 0, percentage: 100 };
  }
  const attended = records.filter((r) => r.status === 'Present').length;
  const percentage = Math.round((attended / total) * 1000) / 10;
  return { attended, total, percentage };
}

/**
 * Formula: Required classes = ceiling((target * total - attended) / (1 - target))
 * Target is a decimal (e.g. 0.75 for 75%).
 */
export function calculateRequiredConsecutiveClasses(
  attended: number,
  total: number,
  targetDecimal: number
): TargetClassesResult {
  if (targetDecimal <= 0) {
    return {
      feasible: true,
      alreadyMet: true,
      requiredClasses: 0,
      projectedAttended: attended,
      projectedTotal: total,
      projectedPercentage: total > 0 ? Math.round((attended / total) * 1000) / 10 : 100,
      message: 'Target threshold is 0% or below.',
    };
  }

  if (targetDecimal >= 1) {
    if (total === 0 || attended === total) {
      return {
        feasible: true,
        alreadyMet: true,
        requiredClasses: 0,
        projectedAttended: attended,
        projectedTotal: total,
        projectedPercentage: 100,
        message: '100% attendance is currently maintained.',
      };
    }
    return {
      feasible: false,
      alreadyMet: false,
      requiredClasses: Infinity,
      projectedAttended: attended,
      projectedTotal: total,
      projectedPercentage: Math.round((attended / total) * 1000) / 10,
      message: '100% cannot be reached once an absence has been recorded.',
    };
  }

  if (total === 0) {
    return {
      feasible: true,
      alreadyMet: false,
      requiredClasses: 1,
      projectedAttended: 1,
      projectedTotal: 1,
      projectedPercentage: 100,
      message: 'No classes recorded yet; attending the first class establishes 100%.',
    };
  }

  const currentRatio = attended / total;
  if (currentRatio >= targetDecimal) {
    const canMiss = Math.floor((attended - targetDecimal * total) / targetDecimal);
    return {
      feasible: true,
      alreadyMet: true,
      requiredClasses: 0,
      projectedAttended: attended,
      projectedTotal: total,
      projectedPercentage: Math.round(currentRatio * 1000) / 10,
      message:
        canMiss > 0
          ? `Above ${Math.round(targetDecimal * 100)}% target. Buffer: up to ${canMiss} class${canMiss === 1 ? '' : 'es'}.`
          : `Right at or above the ${Math.round(targetDecimal * 100)}% target.`,
    };
  }

  const numerator = targetDecimal * total - attended;
  const denominator = 1 - targetDecimal;
  const requiredClasses = Math.max(0, Math.ceil(numerator / denominator));
  const projectedAttended = attended + requiredClasses;
  const projectedTotal = total + requiredClasses;
  const projectedPercentage = Math.round((projectedAttended / projectedTotal) * 1000) / 10;

  return {
    feasible: true,
    alreadyMet: false,
    requiredClasses,
    projectedAttended,
    projectedTotal,
    projectedPercentage,
    message: `Attend ${requiredClasses} consecutive future class${requiredClasses === 1 ? '' : 'es'} to reach ${projectedPercentage}% (≥ ${Math.round(targetDecimal * 100)}%).`,
  };
}

export function getStudentSubjectAttendance(
  studentId: string,
  subjects: Subject[],
  attendance: AttendanceRecord[]
): Array<AttendanceSummary & { subject: Subject }> {
  return subjects.map((subject) => {
    const recs = attendance.filter((a) => a.studentId === studentId && a.subjectId === subject.id);
    return {
      subject,
      ...calculateAttendanceSummary(recs),
    };
  });
}

export function getAllStudentsAttendanceOverview(
  students: Student[],
  attendance: AttendanceRecord[],
  thresholdPercent: number
): Array<AttendanceSummary & { student: Student; belowThreshold: boolean }> {
  return students.map((student) => {
    const recs = attendance.filter((a) => a.studentId === student.id);
    const summary = calculateAttendanceSummary(recs);
    return {
      student,
      ...summary,
      belowThreshold: summary.percentage < thresholdPercent,
    };
  });
}

export function getAttendanceTrendByDate(
  attendance: AttendanceRecord[],
  studentId?: string
): { date: string; label: string; percentage: number; present: number; total: number }[] {
  const filtered = studentId ? attendance.filter((a) => a.studentId === studentId) : attendance;
  const byDate = new Map<string, { present: number; total: number }>();

  filtered.forEach((rec) => {
    const curr = byDate.get(rec.date) ?? { present: 0, total: 0 };
    curr.total += 1;
    if (rec.status === 'Present') curr.present += 1;
    byDate.set(rec.date, curr);
  });

  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, stats]) => ({
      date,
      label: new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      percentage: stats.total > 0 ? Math.round((stats.present / stats.total) * 1000) / 10 : 100,
      present: stats.present,
      total: stats.total,
    }));
}

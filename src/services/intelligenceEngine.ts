import {
  CampusRequest,
  Department,
  DepartmentRoutingRule,
  OperationalDisruptionLevel,
  PriorityLevel,
  RequestCategory,
  RequestStatus,
  SafetyImpactLevel,
} from '../types/campus';

export interface PriorityEvaluationInput {
  title: string;
  description: string;
  category: RequestCategory;
  peopleAffected: number;
  safetyImpact: SafetyImpactLevel;
  operationalDisruption: OperationalDisruptionLevel;
  createdAt: string;
  status: RequestStatus;
  resolvedAt?: string;
}

export interface PriorityBreakdown {
  safetyNormalized: number;
  peopleNormalized: number;
  disruptionNormalized: number;
  waitingNormalized: number;
  waitingHours: number;
  safetyContribution: number;
  peopleContribution: number;
  disruptionContribution: number;
  waitingContribution: number;
  priorityScore: number;
  priorityLevel: PriorityLevel;
  explanation: string;
  recommendedDepartmentId: string;
  recommendedDepartmentName: string;
  recommendationReason: string;
}

export interface DuplicateCandidate {
  request: CampusRequest;
  similarityScore: number; // 0-100
  matchReasons: string[];
}

export interface IntelligenceAnalyticsSummary {
  totalRequests: number;
  openRequests: number;
  resolvedRequests: number;
  criticalCount: number;
  highCount: number;
  overdueCount: number;
  averageResolutionHours: number;
  topCategories: { category: string; count: number; openCount: number }[];
  topLocations: { location: string; count: number; criticalOrHigh: number }[];
  departmentWorkload: {
    departmentId: string;
    departmentName: string;
    openCount: number;
    resolvedCount: number;
    criticalCount: number;
    avgPriority: number;
  }[];
  recurringClusters: {
    label: string;
    locationOrCategory: string;
    count: number;
    requestIds: string[];
    openCount: number;
  }[];
  dailyTrend: { day: string; reported: number; resolved: number }[];
  overdueRequests: CampusRequest[];
}

const SAFETY_NORMALIZATION: Record<SafetyImpactLevel, number> = {
  None: 0,
  Low: 25,
  Moderate: 55,
  High: 85,
  Critical: 100,
};

const DISRUPTION_NORMALIZATION: Record<OperationalDisruptionLevel, number> = {
  Minimal: 15,
  Moderate: 45,
  Significant: 75,
  Severe: 100,
};

export function normalizePeopleAffected(count: number): number {
  const safeCount = Math.max(1, count);
  // Smooth log-linear normalization where 1 person -> 12, 15 -> 45, 50 -> 67, 150 -> 87, 300+ -> 100
  const scaled = (Math.log10(safeCount + 1) / Math.log10(301)) * 100;
  return Math.min(100, Math.max(8, Math.round(scaled)));
}

export function normalizeWaitingTime(createdAt: string, status: RequestStatus, resolvedAt?: string): { hours: number; normalized: number } {
  const startMs = new Date(createdAt).getTime();
  const endMs = status === 'Resolved' && resolvedAt ? new Date(resolvedAt).getTime() : Date.now();
  const hours = Math.max(0, (endMs - startMs) / (1000 * 3600));
  // Scales linearly up to 100 at 72 hours waiting
  const normalized = Math.min(100, Math.round((hours / 72) * 100));
  return { hours: Math.round(hours * 10) / 10, normalized };
}

export function getPriorityLevel(score: number): PriorityLevel {
  if (score >= 80) return 'Critical';
  if (score >= 60) return 'High';
  if (score >= 35) return 'Medium';
  return 'Low';
}

export function recommendDepartment(
  title: string,
  description: string,
  category: RequestCategory,
  rules: DepartmentRoutingRule[]
): { departmentId: string; departmentName: string; reason: string } {
  const combinedText = `${title} ${description}`.toLowerCase();

  let bestRule: DepartmentRoutingRule | undefined;
  let bestScore = -1;
  let bestMatchedKeywords: string[] = [];

  for (const rule of rules) {
    let score = 0;
    const matchedKeywords: string[] = [];

    if (rule.categories.includes(category)) {
      score += 3;
    }

    for (const kw of rule.keywords) {
      const normalizedKw = kw.trim().toLowerCase();
      if (normalizedKw && combinedText.includes(normalizedKw)) {
        score += 2;
        matchedKeywords.push(kw);
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
      bestMatchedKeywords = matchedKeywords;
    }
  }

  if (!bestRule) {
    const fallback = rules[0] ?? {
      departmentId: 'dept-acad',
      departmentName: 'Academic Administration',
    };
    return {
      departmentId: fallback.departmentId,
      departmentName: fallback.departmentName,
      reason: `Default routing for ${category}`,
    };
  }

  const reason =
    bestMatchedKeywords.length > 0
      ? `Matched keywords (${bestMatchedKeywords.slice(0, 3).join(', ')}) and category "${category}"`
      : `Matched primary category "${category}"`;

  return {
    departmentId: bestRule.departmentId,
    departmentName: bestRule.departmentName,
    reason,
  };
}

export function evaluateRequestIntelligence(
  input: PriorityEvaluationInput,
  rules: DepartmentRoutingRule[]
): PriorityBreakdown {
  const safetyNormalized = SAFETY_NORMALIZATION[input.safetyImpact];
  const peopleNormalized = normalizePeopleAffected(input.peopleAffected);
  const disruptionNormalized = DISRUPTION_NORMALIZATION[input.operationalDisruption];
  const waiting = normalizeWaitingTime(input.createdAt, input.status, input.resolvedAt);

  const safetyContribution = Math.round(safetyNormalized * 0.4 * 10) / 10;
  const peopleContribution = Math.round(peopleNormalized * 0.25 * 10) / 10;
  const disruptionContribution = Math.round(disruptionNormalized * 0.2 * 10) / 10;
  const waitingContribution = Math.round(waiting.normalized * 0.15 * 10) / 10;

  const priorityScore = Math.min(
    100,
    Math.max(
      0,
      Math.round(safetyContribution + peopleContribution + disruptionContribution + waitingContribution)
    )
  );
  const priorityLevel = getPriorityLevel(priorityScore);

  const deptRec = recommendDepartment(input.title, input.description, input.category, rules);

  const drivers: string[] = [];
  if (safetyNormalized >= 55) drivers.push(`${input.safetyImpact.toLowerCase()} safety impact (${safetyNormalized}×0.40)`);
  if (peopleNormalized >= 55) drivers.push(`~${input.peopleAffected} people affected (${peopleNormalized}×0.25)`);
  if (disruptionNormalized >= 75) drivers.push(`${input.operationalDisruption.toLowerCase()} disruption (${disruptionNormalized}×0.20)`);
  if (waiting.hours >= 24) drivers.push(`${Math.round(waiting.hours)}h elapsed wait (${waiting.normalized}×0.15)`);

  const explanation =
    drivers.length > 0
      ? `Driven by ${drivers.join(' · ')}.`
      : `Weighted baseline across safety (${input.safetyImpact}), ${input.peopleAffected} affected, and ${input.operationalDisruption.toLowerCase()} disruption.`;

  return {
    safetyNormalized,
    peopleNormalized,
    disruptionNormalized,
    waitingNormalized: waiting.normalized,
    waitingHours: waiting.hours,
    safetyContribution,
    peopleContribution,
    disruptionContribution,
    waitingContribution,
    priorityScore,
    priorityLevel,
    explanation,
    recommendedDepartmentId: deptRec.departmentId,
    recommendedDepartmentName: deptRec.departmentName,
    recommendationReason: deptRec.reason,
  };
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'near', 'into', 'have',
  'been', 'since', 'are', 'not', 'was', 'were', 'has', 'block', 'floor', 'room',
  'issue', 'problem', 'campus', 'students', 'during',
]);

function tokenize(text: string): Set<string> {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));
  return new Set(cleaned);
}

export function detectPossibleDuplicates(
  candidate: { title: string; description: string; category: RequestCategory; location: string; excludeId?: string },
  existingRequests: CampusRequest[]
): DuplicateCandidate[] {
  const candTokens = tokenize(`${candidate.title} ${candidate.description}`);
  const candLocationTokens = tokenize(candidate.location);

  if (candTokens.size === 0 && candLocationTokens.size === 0) {
    return [];
  }

  const results: DuplicateCandidate[] = [];

  for (const req of existingRequests) {
    if (candidate.excludeId && req.id === candidate.excludeId) continue;

    const reqTokens = tokenize(`${req.title} ${req.description}`);
    const reqLocTokens = tokenize(req.location);

    const intersection = new Set([...candTokens].filter((t) => reqTokens.has(t)));
    const union = new Set([...candTokens, ...reqTokens]);
    const textJaccard = union.size > 0 ? intersection.size / union.size : 0;

    const locIntersection = new Set([...candLocationTokens].filter((t) => reqLocTokens.has(t)));
    const locUnion = new Set([...candLocationTokens, ...reqLocTokens]);
    const locJaccard = locUnion.size > 0 ? locIntersection.size / locUnion.size : 0;

    const sameCategory = req.category === candidate.category ? 1 : 0;

    const similarity = Math.round((textJaccard * 0.55 + locJaccard * 0.25 + sameCategory * 0.2) * 100);

    if (similarity >= 36 || (textJaccard >= 0.22 && sameCategory === 1)) {
      const reasons: string[] = [];
      if (sameCategory) reasons.push(`Same category (${req.category})`);
      if (locJaccard >= 0.35) reasons.push(`Matching location (${req.location})`);
      if (intersection.size > 0) {
        reasons.push(`Shared terms: ${[...intersection].slice(0, 4).join(', ')}`);
      }
      results.push({
        request: req,
        similarityScore: Math.min(99, similarity),
        matchReasons: reasons,
      });
    }
  }

  return results.sort((a, b) => b.similarityScore - a.similarityScore).slice(0, 4);
}

export function refreshRequestsLiveScores(
  requests: CampusRequest[],
  rules: DepartmentRoutingRule[]
): CampusRequest[] {
  return requests.map((req) => {
    const intel = evaluateRequestIntelligence(
      {
        title: req.title,
        description: req.description,
        category: req.category,
        peopleAffected: req.peopleAffected,
        safetyImpact: req.safetyImpact,
        operationalDisruption: req.operationalDisruption,
        createdAt: req.createdAt,
        status: req.status,
        resolvedAt: req.resolvedAt,
      },
      rules
    );
    return {
      ...req,
      priorityScore: intel.priorityScore,
      priorityLevel: intel.priorityLevel,
      recommendedDepartmentId: intel.recommendedDepartmentId,
    };
  });
}

export function computeIntelligenceAnalytics(
  requests: CampusRequest[],
  departments: Department[],
  overdueHoursThreshold: number
): IntelligenceAnalyticsSummary {
  const now = Date.now();
  const openRequestsList = requests.filter((r) => r.status !== 'Resolved');
  const resolvedList = requests.filter((r) => r.status === 'Resolved');

  const overdueRequests = openRequestsList.filter((r) => {
    const ageHours = (now - new Date(r.createdAt).getTime()) / 3600000;
    return ageHours >= overdueHoursThreshold;
  });

  let totalResolutionHours = 0;
  let resolvedWithDuration = 0;
  resolvedList.forEach((r) => {
    const end = r.resolvedAt ? new Date(r.resolvedAt).getTime() : new Date(r.updatedAt).getTime();
    const start = new Date(r.createdAt).getTime();
    if (end > start) {
      totalResolutionHours += (end - start) / 3600000;
      resolvedWithDuration += 1;
    }
  });

  const averageResolutionHours =
    resolvedWithDuration > 0 ? Math.round((totalResolutionHours / resolvedWithDuration) * 10) / 10 : 0;

  // Categories
  const catMap = new Map<string, { count: number; openCount: number }>();
  requests.forEach((r) => {
    const curr = catMap.get(r.category) ?? { count: 0, openCount: 0 };
    curr.count += 1;
    if (r.status !== 'Resolved') curr.openCount += 1;
    catMap.set(r.category, curr);
  });
  const topCategories = [...catMap.entries()]
    .map(([category, v]) => ({ category, ...v }))
    .sort((a, b) => b.count - a.count);

  // Locations (normalize building prefix before ' - ')
  const locMap = new Map<string, { count: number; criticalOrHigh: number }>();
  requests.forEach((r) => {
    const building = r.location.split(' - ')[0].trim();
    const curr = locMap.get(building) ?? { count: 0, criticalOrHigh: 0 };
    curr.count += 1;
    if (r.priorityLevel === 'Critical' || r.priorityLevel === 'High') curr.criticalOrHigh += 1;
    locMap.set(building, curr);
  });
  const topLocations = [...locMap.entries()]
    .map(([location, v]) => ({ location, ...v }))
    .sort((a, b) => b.count - a.count);

  // Department workload
  const departmentWorkload = departments.map((dept) => {
    const deptReqs = requests.filter((r) => r.assignedDepartmentId === dept.id);
    const open = deptReqs.filter((r) => r.status !== 'Resolved');
    const resolved = deptReqs.filter((r) => r.status === 'Resolved');
    const critical = open.filter((r) => r.priorityLevel === 'Critical' || r.priorityLevel === 'High');
    const avgPriority =
      deptReqs.length > 0
        ? Math.round(deptReqs.reduce((acc, item) => acc + item.priorityScore, 0) / deptReqs.length)
        : 0;
    return {
      departmentId: dept.id,
      departmentName: dept.name,
      openCount: open.length,
      resolvedCount: resolved.length,
      criticalCount: critical.length,
      avgPriority,
    };
  }).sort((a, b) => b.openCount - a.openCount);

  // Recurring clusters (same building + category appearing 2+ times)
  const clusterMap = new Map<string, { label: string; locationOrCategory: string; requestIds: string[]; openCount: number }>();
  requests.forEach((r) => {
    const building = r.location.split(' - ')[0].trim();
    const key = `${building}::${r.category}`;
    const curr = clusterMap.get(key) ?? {
      label: `${r.category} at ${building}`,
      locationOrCategory: `${building} · ${r.category}`,
      requestIds: [],
      openCount: 0,
    };
    curr.requestIds.push(r.id);
    if (r.status !== 'Resolved') curr.openCount += 1;
    clusterMap.set(key, curr);
  });

  const recurringClusters = [...clusterMap.values()]
    .filter((c) => c.requestIds.length >= 2)
    .map((c) => ({ ...c, count: c.requestIds.length }))
    .sort((a, b) => b.count - a.count);

  // Daily trend over last 7 days
  const dailyTrend: { day: string; reported: number; resolved: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now - i * 86400000);
    const dateKey = d.toISOString().split('T')[0];
    const label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
    const reported = requests.filter((r) => r.createdAt.startsWith(dateKey)).length;
    const resolved = requests.filter((r) => r.resolvedAt && r.resolvedAt.startsWith(dateKey)).length;
    dailyTrend.push({ day: label, reported, resolved });
  }

  return {
    totalRequests: requests.length,
    openRequests: openRequestsList.length,
    resolvedRequests: resolvedList.length,
    criticalCount: openRequestsList.filter((r) => r.priorityLevel === 'Critical').length,
    highCount: openRequestsList.filter((r) => r.priorityLevel === 'High').length,
    overdueCount: overdueRequests.length,
    averageResolutionHours,
    topCategories,
    topLocations,
    departmentWorkload,
    recurringClusters,
    dailyTrend,
    overdueRequests: overdueRequests.sort((a, b) => b.priorityScore - a.priorityScore),
  };
}

/**
 * Growth intelligence: derived entirely from rows the user has already produced
 * (analyses, optimizations, conversions, interview answers/reports, roadmap
 * progress, job analyses, code reviews). Nothing here fabricates a score: every
 * number is either a count of stored rows or an average of stored scores, and
 * every recommendation carries the evidence that produced it.
 */
import type { Db } from "../lib/prisma.js";
import { clampInt, relativeTime } from "../lib/util.js";
import type { Analysis } from "../schemas/domain.js";
import { parseActivityKind, type ActivityKind } from "./activity.js";
import {
  PLATFORM_PROBLEM_CATALOG,
  normalizeCatalogTitle,
  type CatalogProblem,
} from "./problem-catalog.js";
import { canonicalTopic, dayKey, HEATMAP_TOPICS } from "./stats.js";

// --------------------------------------------------------------------- shared

interface EventRow {
  id: string;
  kind: ActivityKind;
  topic: string | null;
  score: number | null;
  createdAt: Date;
  meta: unknown;
}

const metaOf = (event: EventRow): Record<string, unknown> =>
  event.meta && typeof event.meta === "object"
    ? (event.meta as Record<string, unknown>)
    : {};

const mean = (values: number[]): number | null =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

const pct = (value: number): number => clampInt(value, 0, 100);

const daysAgo = (days: number, now = new Date()): Date =>
  new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

function addDaysKey(key: string, days: number): string {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

interface TopicSignal {
  topic: string;
  score: number;
  evidence: number;
  interview: number | null;
  analysis: number | null;
  roadmapPercent: number | null;
}

function topicSignals(
  events: EventRow[],
  completions: { topicName: string; completed: boolean }[],
): TopicSignal[] {
  const interview = new Map<string, number[]>();
  const analysis = new Map<string, number[]>();
  for (const event of events) {
    if (event.score === null || !event.topic) continue;
    const topic = canonicalTopic(event.topic);
    if (!topic) continue;
    const bucket =
      event.kind === "INTERVIEW_ANSWER"
        ? interview
        : event.kind === "ANALYSIS"
          ? analysis
          : null;
    if (!bucket) continue;
    bucket.set(topic, [...(bucket.get(topic) ?? []), event.score]);
  }

  const roadmap = new Map<string, { done: number; total: number }>();
  for (const completion of completions) {
    const topic = canonicalTopic(completion.topicName);
    if (!topic) continue;
    const current = roadmap.get(topic) ?? { done: 0, total: 0 };
    roadmap.set(topic, {
      done: current.done + (completion.completed ? 1 : 0),
      total: current.total + 1,
    });
  }

  const out: TopicSignal[] = [];
  for (const topic of HEATMAP_TOPICS) {
    const interviewValues = interview.get(topic) ?? [];
    const analysisValues = analysis.get(topic) ?? [];
    const roadmapEntry = roadmap.get(topic);
    const interviewScore = mean(interviewValues);
    const analysisScore = mean(analysisValues);
    const roadmapPercent =
      roadmapEntry && roadmapEntry.total > 0
        ? (roadmapEntry.done / roadmapEntry.total) * 100
        : null;
    const signals = [interviewScore, analysisScore, roadmapPercent].filter(
      (value): value is number => value !== null,
    );
    if (!signals.length) continue;
    out.push({
      topic,
      score: pct(mean(signals) ?? 0),
      evidence:
        interviewValues.length + analysisValues.length + (roadmapEntry?.total ?? 0),
      interview: interviewScore === null ? null : pct(interviewScore),
      analysis: analysisScore === null ? null : pct(analysisScore),
      roadmapPercent: roadmapPercent === null ? null : pct(roadmapPercent),
    });
  }
  return out;
}

// ------------------------------------------------------------------- timeline

function activeDays(events: EventRow[], tz: string): string[] {
  return [
    ...new Set(events.map((event) => dayKey(event.createdAt, tz))),
  ].sort();
}

function streaks(dayKeys: string[], today: string): { current: number; longest: number } {
  const set = new Set(dayKeys);
  let cursor = set.has(today) ? today : addDaysKey(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current += 1;
    cursor = addDaysKey(cursor, -1);
  }

  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const key of dayKeys) {
    run = previous && addDaysKey(previous, 1) === key ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = key;
  }
  return { current, longest };
}

// ---------------------------------------------------------------- weaknesses

type WeaknessKey =
  | "complexity"
  | "edge_cases"
  | "data_structures"
  | "logic"
  | "readability";

interface WeaknessRule {
  key: WeaknessKey;
  label: string;
  description: string;
  pattern: RegExp;
  topic: string | null;
  objective: string;
  catalogPatterns: string[];
}

/**
 * Most specific first: a defect that mentions a missing hash map is a data
 * structure problem even when the sentence also says "slow".
 */
const WEAKNESS_RULES: WeaknessRule[] = [
  {
    key: "edge_cases",
    label: "Edge cases missed",
    description:
      "Boundary inputs are not handled: empty or single-element input, duplicates, negative values, overflow, or an off-by-one at the loop bound.",
    pattern:
      /edge[\s-]?case|empty|single element|boundary|off[-\s]?by[-\s]?one|overflow|underflow|negative|out of bounds|duplicate|null|nil|undefined|zero(?!-)|not handled|missing check/i,
    topic: "Arrays",
    objective:
      "For each solution, list the three inputs you did not test (empty, one element, all duplicates) and add explicit guards before writing the main loop.",
    catalogPatterns: ["Array Traversal", "Searching", "Sorting"],
  },
  {
    key: "data_structures",
    label: "Data structure selection",
    description:
      "A linear scan or nested loop is used where a hash map, set, heap or two-pointer pass would remove the repeated work.",
    pattern:
      /hash|hashmap|hash map|dictionary|set\b|heap|priority queue|tree|stack|queue|should use|better data structure|data structure choice|lookup/i,
    topic: "Hashing",
    objective:
      "Before coding, state the lookup pattern out loud: if you ask “have I seen this before / how many of these” the answer is a hash map or set, not a nested loop.",
    catalogPatterns: ["Hashing", "Hash Map"],
  },
  {
    key: "complexity",
    label: "Complexity & performance",
    description:
      "The submitted approach did more work than necessary — nested scans, repeated subproblems, or a complexity the analyzer judged improvable.",
    pattern:
      /complexit|asymptot|quadratic|exponential|too slow|inefficient|nested loop|performance|redundant work|recompute|repeated work|o\(n\^?2\)|o\(n\*n\)/i,
    topic: "Sliding Window",
    objective:
      "Write the time complexity of your first draft before submitting it. If any loop repeats work the previous iteration already did, the next step is a sliding window, prefix sum, or memo table.",
    catalogPatterns: ["Sliding Window", "Two Pointers", "Dynamic Programming", "Binary Search"],
  },
  {
    key: "readability",
    label: "Readability & structure",
    description:
      "Structure a reviewer would push back on: deep nesting, duplicated blocks, unclear names, magic numbers, or comments that restate the code.",
    pattern:
      /naming|readab|duplicate|nest|magic number|comment|clean|refactor|style|dead code|unused|structure|long function|extract/i,
    topic: null,
    objective:
      "Refactor one of your own recent solutions without changing behaviour: extract the inner loop into a named helper and replace magic numbers with named constants.",
    catalogPatterns: [],
  },
  {
    key: "logic",
    label: "Logic & correctness",
    description:
      "A conditional, index or return path produces the wrong result on some inputs — the most expensive class of defect to debug later.",
    pattern:
      /logic|incorrect|wrong|bug|condition|comparison|return|index|mutation|mutat|order|sort|accumulat|initiali[sz]|early return|break|continue/i,
    topic: "Arrays",
    objective:
      "After each solution, trace the state after every iteration on paper for two inputs. If the traced state and the code disagree, the defect is logic, not syntax.",
    catalogPatterns: ["Array Traversal", "Counting", "Simulation"],
  },
];

interface StoredAnalysis {
  id: string;
  language: string;
  code: string;
  result: unknown;
  createdAt: Date;
}

function asAnalysis(value: unknown): Analysis | null {
  if (!value || typeof value !== "object") return null;
  const result = value as Partial<Analysis>;
  if (!Array.isArray(result.bugs) || !result.pattern) return null;
  return result as Analysis;
}

function codeLine(code: string, line: number): string {
  const lines = code.split("\n");
  return (lines[line - 1] ?? "").trim().slice(0, 220);
}

function classify(text: string): WeaknessKey | null {
  return WEAKNESS_RULES.find((rule) => rule.pattern.test(text))?.key ?? null;
}

interface WeaknessEvidence {
  analysisId: string;
  date: string;
  language: string;
  line: number;
  snippet: string;
  title: string;
  explanation: string;
  severity: "critical" | "warning" | "suggestion";
  patternName: string;
}

export interface Weakness {
  id: WeaknessKey;
  label: string;
  description: string;
  occurrences: number;
  criticalCount: number;
  trend: number;
  lastSeen: string;
  evidence: WeaknessEvidence | { complexityGap: string; date: string; analysisId: string; language: string; patternName: string };
  practice: {
    objective: string;
    topic: string | null;
    problemTitle: string | null;
    platform: string | null;
    url: string | null;
    estimatedMinutes: number | null;
  };
}

function choosePractice(
  rule: WeaknessRule,
  solvedTitles: Set<string>,
): { problemTitle: string | null; platform: string | null; url: string | null; estimatedMinutes: number | null } {
  if (!rule.catalogPatterns.length) {
    return { problemTitle: null, platform: null, url: null, estimatedMinutes: null };
  }
  const candidates: CatalogProblem[] = PLATFORM_PROBLEM_CATALOG.filter(
    (problem) =>
      rule.catalogPatterns.some((pattern) => problem.pattern === pattern) &&
      !solvedTitles.has(normalizeCatalogTitle(problem.title)),
  ).sort((a, b) => {
    const order = { easy: 0, medium: 1, hard: 2 } as const;
    return order[a.difficulty] - order[b.difficulty] || a.estimatedMinutes - b.estimatedMinutes;
  });
  const chosen = candidates[0];
  if (!chosen) {
    return { problemTitle: null, platform: null, url: null, estimatedMinutes: null };
  }
  return {
    problemTitle: chosen.title,
    platform: chosen.platform,
    url: chosen.url ?? null,
    estimatedMinutes: chosen.estimatedMinutes,
  };
}

export async function detectWeaknesses(db: Db, userId: string): Promise<{
  totalIssues: number;
  analysesInspected: number;
  weaknesses: Weakness[];
}> {
  const [analyses, roadmap] = await Promise.all([
    db.analysis.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { id: true, language: true, code: true, result: true, createdAt: true },
    }),
    db.roadmap.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: { completions: true },
    }),
  ]);

  const solvedTitles = new Set(
    (roadmap?.completions ?? [])
      .filter((completion) => completion.completed)
      .map((completion) => normalizeCatalogTitle(completion.topicName)),
  );
  // Roadmap rows store topics; the catalog titles are matched on the problem payload.
  for (const completion of roadmap?.completions ?? []) {
    solvedTitles.add(normalizeCatalogTitle(completion.problemId));
  }

  const buckets = new Map<
    WeaknessKey,
    {
      occurrences: number;
      critical: number;
      recent: number;
      prior: number;
      lastSeen: Date;
      evidence: WeaknessEvidence | null;
      complexityGap: { from: string; to: string; analysis: StoredAnalysis } | null;
    }
  >();

  const now = Date.now();
  const recentCutoff = daysAgo(14).getTime();
  const priorCutoff = daysAgo(28).getTime();
  let totalIssues = 0;

  for (const row of analyses) {
    const analysis = asAnalysis(row.result);
    if (!analysis) continue;
    totalIssues += analysis.bugs.length;

    for (const bug of analysis.bugs) {
      const key = classify(`${bug.title} ${bug.explanation} ${bug.suggestedFix}`);
      if (!key) continue;
      const bucket = buckets.get(key) ?? {
        occurrences: 0,
        critical: 0,
        recent: 0,
        prior: 0,
        lastSeen: row.createdAt,
        evidence: null,
        complexityGap: null,
      };
      bucket.occurrences += 1;
      if (bug.severity === "critical") bucket.critical += 1;
      const at = row.createdAt.getTime();
      if (at >= recentCutoff) bucket.recent += 1;
      else if (at >= priorCutoff) bucket.prior += 1;
      if (row.createdAt > bucket.lastSeen) bucket.lastSeen = row.createdAt;
      // Prefer the most recent critical finding as the headline example.
      const better =
        !bucket.evidence ||
        (bug.severity === "critical" && bucket.evidence.severity !== "critical") ||
        row.createdAt >= new Date(`${bucket.evidence.date}T00:00:00Z`);
      if (better) {
        bucket.evidence = {
          analysisId: row.id,
          date: row.createdAt.toISOString(),
          language: row.language,
          line: bug.line,
          snippet: codeLine(row.code, bug.line),
          title: bug.title,
          explanation: bug.explanation,
          severity: bug.severity,
          patternName: analysis.pattern.name,
        };
      }
      buckets.set(key, bucket);
    }

    const hint = analysis.optimizationHint;
    if (hint && hint.from && hint.to && hint.from.replace(/\s/g, "") !== hint.to.replace(/\s/g, "")) {
      const bucket = buckets.get("complexity") ?? {
        occurrences: 0,
        critical: 0,
        recent: 0,
        prior: 0,
        lastSeen: row.createdAt,
        evidence: null,
        complexityGap: null,
      };
      bucket.occurrences += 1;
      const at = row.createdAt.getTime();
      if (at >= recentCutoff) bucket.recent += 1;
      else if (at >= priorCutoff) bucket.prior += 1;
      if (row.createdAt > bucket.lastSeen) bucket.lastSeen = row.createdAt;
      if (!bucket.complexityGap || row.createdAt > bucket.complexityGap.analysis.createdAt) {
        bucket.complexityGap = { from: hint.from, to: hint.to, analysis: row };
      }
      buckets.set("complexity", bucket);
    }
  }

  const weaknesses: Weakness[] = [];
  for (const rule of WEAKNESS_RULES) {
    const bucket = buckets.get(rule.key);
    if (!bucket || bucket.occurrences === 0) continue;
    const practice = choosePractice(rule, solvedTitles);
    const evidence: Weakness["evidence"] =
      bucket.evidence ??
      (bucket.complexityGap
        ? {
            complexityGap: `${bucket.complexityGap.from} → ${bucket.complexityGap.to}`,
            date: bucket.complexityGap.analysis.createdAt.toISOString(),
            analysisId: bucket.complexityGap.analysis.id,
            language: bucket.complexityGap.analysis.language,
            patternName: asAnalysis(bucket.complexityGap.analysis.result)?.pattern.name ?? "—",
          }
        : {
            complexityGap: "Improvement available",
            date: bucket.lastSeen.toISOString(),
            analysisId: "",
            language: "python",
            patternName: "—",
          });

    weaknesses.push({
      id: rule.key,
      label: rule.label,
      description: rule.description,
      occurrences: bucket.occurrences,
      criticalCount: bucket.critical,
      trend: bucket.recent - bucket.prior,
      lastSeen: bucket.lastSeen.toISOString(),
      evidence: evidence as Weakness["evidence"],
      practice: { objective: rule.objective, topic: rule.topic, ...practice },
    });
  }

  weaknesses.sort(
    (a, b) =>
      b.criticalCount - a.criticalCount ||
      b.occurrences - a.occurrences ||
      Number(new Date(b.lastSeen)) - Number(new Date(a.lastSeen)),
  );

  return { totalIssues, analysesInspected: analyses.length, weaknesses };
}

// ---------------------------------------------------------------- daily twin

export interface TwinProfile {
  generatedAt: string;
  evidence: {
    analyses: number;
    optimizations: number;
    conversions: number;
    interviewsCompleted: number;
    reviews: number;
    roadmapSolved: number;
    roadmapTotal: number;
    activeDays: number;
    firstActivityAt: string | null;
  };
  languages: { name: string; uses: number; share: number; lastUsedAt: string }[];
  patterns: { name: string; uses: number; avgHealth: number }[];
  strengths: TopicSignal[];
  weaknesses: TopicSignal[];
  quality: { avgCodeHealth: number | null; issueRate: number | null; criticalIssues: number };
  interview: { completed: number; average: number | null; best: number | null; lastAt: string | null };
  consistency: { activeDays28: number; currentStreak: number; longestStreak: number; lastActiveAt: string | null };
  goals: {
    targetRole: string | null;
    level: string | null;
    weeks: number | null;
    source: "roadmap" | "job" | null;
    jobSummary: string | null;
  };
  gaps: { skill: string; current: number; required: number; category: string }[];
  reviews: { count: number; averageOverall: number | null; lastVerdict: string | null };
}

export async function getTwinProfile(db: Db, userId: string, tz = "UTC"): Promise<TwinProfile> {
  const [rawEvents, analyses, optimizations, conversions, sessions, roadmap, job, reviews] =
    await Promise.all([
      db.activityEvent.findMany({
        where: { userId },
        orderBy: { createdAt: "asc" },
        take: 20000,
        select: { id: true, kind: true, topic: true, score: true, createdAt: true, meta: true },
      }),
      db.analysis.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 200,
        select: { language: true, result: true, createdAt: true },
      }),
      db.optimization.findMany({ where: { userId }, select: { language: true, createdAt: true } }),
      db.conversion.findMany({ where: { userId }, select: { sourceLanguage: true, targetLanguage: true, createdAt: true } }),
      db.interviewSession.findMany({
        where: { userId },
        orderBy: { startedAt: "desc" },
        take: 200,
        select: { overall: true, completedAt: true, startedAt: true },
      }),
      db.roadmap.findFirst({
        where: { userId },
        orderBy: { createdAt: "desc" },
        include: { completions: true, tasks: true },
      }),
      db.jobAnalysis.findFirst({ where: { userId }, orderBy: { createdAt: "desc" }, select: { result: true, createdAt: true } }),
      db.codeReview.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 200,
        select: { overall: true, verdict: true, createdAt: true },
      }),
    ]);
  const events = rawEvents.map((event) => ({ ...event, kind: parseActivityKind(event.kind) }));

  const completions = roadmap?.completions ?? [];
  const signals = topicSignals(events, completions);

  // Languages: analyses, optimizations and conversions all count as real use.
  const languages = new Map<string, { uses: number; lastUsedAt: Date }>();
  const touch = (name: string, at: Date) => {
    const current = languages.get(name) ?? { uses: 0, lastUsedAt: at };
    current.uses += 1;
    if (at > current.lastUsedAt) current.lastUsedAt = at;
    languages.set(name, current);
  };
  for (const row of analyses) touch(row.language, row.createdAt);
  for (const row of optimizations) touch(row.language, row.createdAt);
  for (const row of conversions) {
    touch(row.sourceLanguage, row.createdAt);
    touch(row.targetLanguage, row.createdAt);
  }
  const languageTotal = [...languages.values()].reduce((sum, entry) => sum + entry.uses, 0);

  const patterns = new Map<string, { uses: number; health: number[] }>();
  let criticalIssues = 0;
  let bugCount = 0;
  const healthScores: number[] = [];
  for (const row of analyses) {
    const analysis = asAnalysis(row.result);
    if (!analysis) continue;
    const entry = patterns.get(analysis.pattern.name) ?? { uses: 0, health: [] };
    entry.uses += 1;
    entry.health.push(analysis.codeHealth);
    patterns.set(analysis.pattern.name, entry);
    healthScores.push(analysis.codeHealth);
    bugCount += analysis.bugs.length;
    criticalIssues += analysis.bugs.filter((bug) => bug.severity === "critical").length;
  }

  const dayKeys = activeDays(events, tz);
  const today = dayKey(new Date(), tz);
  const streak = streaks(dayKeys, today);
  const active28 = new Set(dayKeys.filter((key) => key >= addDaysKey(today, -27)));

  const completedSessions = sessions.filter((session) => session.overall !== null);
  const interviewScores = completedSessions.map((session) => session.overall as number);

  const goalPayload = roadmap?.payload as
    | { targetRole?: string; preparationLevel?: string }
    | undefined;
  const jobResult = job?.result as
    | {
        analysis?: { roleSummary?: string; skills?: { name: string; category: string; current: number; required: number }[] };
      }
    | undefined;
  const jobSkills = jobResult?.analysis?.skills ?? [];
  const gaps = jobSkills
    .filter((skill) => skill.required - skill.current >= 15)
    .sort((a, b) => b.required - b.current - (a.required - a.current))
    .slice(0, 6)
    .map((skill) => ({
      skill: skill.name,
      current: pct(skill.current),
      required: pct(skill.required),
      category: skill.category,
    }));

  const sorted = [...signals].sort((a, b) => b.score - a.score);
  const reviewAverage = mean(reviews.map((review) => review.overall));

  return {
    generatedAt: new Date().toISOString(),
    evidence: {
      // Counted from the stored rows the twin actually reads, so clearing the
      // dashboard feed cannot make the profile look empty.
      analyses: analyses.length,
      optimizations: optimizations.length,
      conversions: conversions.length,
      interviewsCompleted: completedSessions.length,
      reviews: reviews.length,
      roadmapSolved: completions.filter((completion) => completion.completed).length,
      roadmapTotal: completions.length,
      activeDays: dayKeys.length,
      firstActivityAt: events[0]?.createdAt.toISOString() ?? null,
    },
    languages: [...languages.entries()]
      .sort((a, b) => b[1].uses - a[1].uses)
      .map(([name, entry]) => ({
        name,
        uses: entry.uses,
        share: languageTotal ? Math.round((entry.uses / languageTotal) * 100) : 0,
        lastUsedAt: entry.lastUsedAt.toISOString(),
      })),
    patterns: [...patterns.entries()]
      .sort((a, b) => b[1].uses - a[1].uses)
      .slice(0, 8)
      .map(([name, entry]) => ({
        name,
        uses: entry.uses,
        avgHealth: pct(mean(entry.health) ?? 0),
      })),
    strengths: sorted.filter((signal) => signal.score >= 65).slice(0, 5),
    weaknesses: [...sorted].reverse().filter((signal) => signal.score < 65).slice(0, 5),
    quality: {
      avgCodeHealth: healthScores.length ? pct(mean(healthScores) ?? 0) : null,
      issueRate: analyses.length ? Number((bugCount / analyses.length).toFixed(1)) : null,
      criticalIssues,
    },
    interview: {
      completed: completedSessions.length,
      average: interviewScores.length ? pct(mean(interviewScores) ?? 0) : null,
      best: interviewScores.length ? Math.max(...interviewScores) : null,
      lastAt: completedSessions[0]?.completedAt?.toISOString() ?? null,
    },
    consistency: {
      activeDays28: active28.size,
      currentStreak: streak.current,
      longestStreak: streak.longest,
      lastActiveAt: events.length ? events[events.length - 1]!.createdAt.toISOString() : null,
    },
    goals: {
      targetRole: goalPayload?.targetRole ?? null,
      level: goalPayload?.preparationLevel ?? null,
      weeks: roadmap?.weeks ?? null,
      source: roadmap ? "roadmap" : job ? "job" : null,
      jobSummary: jobResult?.analysis?.roleSummary ?? null,
    },
    gaps,
    reviews: {
      count: reviews.length,
      averageOverall: reviewAverage === null ? null : pct(reviewAverage),
      lastVerdict: reviews[0]?.verdict ?? null,
    },
  };
}

// ------------------------------------------------------------ weekly report

export interface WeeklyGrowth {
  range: { from: string; to: string; previousFrom: string; previousTo: string };
  activity: {
    activeDays: number;
    analyses: number;
    optimizations: number;
    reviews: number;
    interviews: number;
    problemsSolved: number;
    avgCodeHealth: number | null;
  };
  improved: { topic: string; before: number; after: number; delta: number; evidence: number }[];
  struggled: { topic: string; score: number; evidence: number }[];
  mastered: { topic: string; score: number; evidence: number }[];
  focus: { title: string; why: string; action: string; href: string }[];
  readiness: {
    score: number;
    delta: number;
    targetRole: string | null;
    verdict: string;
    components: { label: string; value: number; weight: number }[];
  };
  topWeakness: { label: string; occurrences: number } | null;
}

interface WindowStats {
  events: EventRow[];
  analyses: EventRow[];
  reviews: number;
  problemsSolved: number;
  activeDays: Set<string>;
}

function readinessScore(
  events: EventRow[],
  completions: { topicName: string; completed: boolean; completedAt: Date | null }[],
  asOf: Date,
): { score: number; components: { label: string; value: number; weight: number }[] } {
  const visible = events.filter((event) => event.createdAt <= asOf);
  const signals = topicSignals(visible, completions);
  const topics = mean(signals.map((signal) => signal.score));

  const reports = visible
    .filter((event) => event.kind === "INTERVIEW_REPORT" && event.score !== null)
    .filter((event) => event.createdAt >= daysAgo(90, asOf));
  const answers = visible
    .filter((event) => event.kind === "INTERVIEW_ANSWER" && event.score !== null)
    .filter((event) => event.createdAt >= daysAgo(90, asOf));
  const interview = mean([
    ...reports.map((event) => event.score as number),
    ...answers.map((event) => event.score as number),
  ]);

  const quality = mean(
    visible
      .filter((event) => event.kind === "ANALYSIS" && event.score !== null)
      .filter((event) => event.createdAt >= daysAgo(90, asOf))
      .map((event) => event.score as number),
  );

  const activeDays = new Set(
    visible
      .filter((event) => event.createdAt >= daysAgo(14, asOf))
      .map((event) => dayKey(event.createdAt, "UTC")),
  );

  const components = [
    { label: "Topic mastery", value: topics === null ? 0 : pct(topics), weight: 0.35, present: topics !== null },
    { label: "Interview performance", value: interview === null ? 0 : pct(interview), weight: 0.3, present: interview !== null },
    { label: "Code quality", value: quality === null ? 0 : pct(quality), weight: 0.2, present: quality !== null },
    {
      label: "Consistency",
      value: pct(Math.min(100, (activeDays.size / 10) * 100)),
      weight: 0.15,
      present: activeDays.size > 0,
    },
  ].filter((component) => component.present);

  const weightTotal = components.reduce((sum, component) => sum + component.weight, 0);
  const score =
    weightTotal === 0
      ? 0
      : pct(
          components.reduce((sum, component) => sum + component.value * component.weight, 0) /
            weightTotal,
        );

  return {
    score,
    components: components.map(({ label, value, weight }) => ({
      label,
      value,
      weight: Math.round((weight / weightTotal) * 100),
    })),
  };
}

export async function getWeeklyGrowth(db: Db, userId: string, tz = "UTC"): Promise<WeeklyGrowth> {
  const now = new Date();
  const weekAgo = daysAgo(7, now);
  const twoWeeksAgo = daysAgo(14, now);

  const [rawEvents, analyses, roadmap, reviews, weaknesses] = await Promise.all([
    db.activityEvent.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      take: 20000,
      select: { id: true, kind: true, topic: true, score: true, createdAt: true, meta: true },
    }),
    db.analysis.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { id: true, language: true, code: true, result: true, createdAt: true },
    }),
    db.roadmap.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: { completions: true },
    }),
    db.codeReview.findMany({
      where: { userId, createdAt: { gte: twoWeeksAgo } },
      select: { createdAt: true },
    }),
    detectWeaknesses(db, userId),
  ]);
  const allEvents = rawEvents.map((event) => ({ ...event, kind: parseActivityKind(event.kind) }));

  const completions = roadmap?.completions ?? [];
  const current = allEvents.filter((event) => event.createdAt >= weekAgo);
  const previous = allEvents.filter(
    (event) => event.createdAt >= twoWeeksAgo && event.createdAt < weekAgo,
  );

  const pack = (events: EventRow[], reviewsInWindow: number): WindowStats => ({
    events,
    analyses: events.filter((event) => event.kind === "ANALYSIS"),
    reviews: reviewsInWindow,
    problemsSolved: events.filter(
      (event) => event.kind === "ROADMAP_PROGRESS" && metaOf(event).completed === true,
    ).length,
    activeDays: new Set(events.map((event) => dayKey(event.createdAt, tz))),
  });
  const currentStats = pack(
    current,
    reviews.filter((review) => review.createdAt >= weekAgo).length,
  );
  const previousStats = pack(
    previous,
    reviews.filter((review) => review.createdAt < weekAgo).length,
  );

  const currentSignals = new Map(
    topicSignals(current, completions.filter((c) => c.completedAt && c.completedAt >= weekAgo)).map(
      (signal) => [signal.topic, signal],
    ),
  );
  const previousSignals = new Map(
    topicSignals(
      previous,
      completions.filter((c) => c.completedAt && c.completedAt < weekAgo),
    ).map((signal) => [signal.topic, signal]),
  );
  const lifetimeSignals = topicSignals(allEvents, completions);

  const improved = [...currentSignals.entries()]
    .flatMap(([topic, signal]) => {
      const before = previousSignals.get(topic);
      if (!before) return [];
      const delta = signal.score - before.score;
      return delta >= 4
        ? [{ topic, before: before.score, after: signal.score, delta, evidence: signal.evidence }]
        : [];
    })
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 4);

  const struggled = [...currentSignals.values()]
    .filter((signal) => signal.score < 60)
    .sort((a, b) => a.score - b.score)
    .slice(0, 4)
    .map((signal) => ({ topic: signal.topic, score: signal.score, evidence: signal.evidence }));

  const mastered = lifetimeSignals
    .filter((signal) => signal.score >= 75 && signal.evidence >= 2)
    .sort((a, b) => b.evidence - a.evidence || b.score - a.score)
    .slice(0, 5)
    .map((signal) => ({ topic: signal.topic, score: signal.score, evidence: signal.evidence }));

  const readinessNow = readinessScore(allEvents, completions, now);
  const readinessBefore = readinessScore(allEvents, completions, weekAgo);

  const focus: WeeklyGrowth["focus"] = [];
  const revisionCount = completions.filter(
    (completion) => completion.inRevision && !completion.completed,
  ).length;
  if (revisionCount > 0) {
    focus.push({
      title: `Clear ${revisionCount} problem${revisionCount === 1 ? "" : "s"} flagged for revision`,
      why: "Spaced repetition: these are problems you marked as shaky, so they decay fastest without a second pass.",
      action: "Open Adaptive Practice",
      href: "/practice",
    });
  }
  const weakest = weaknesses.weaknesses[0];
  if (weakest) {
    focus.push({
      title: `Fix your most frequent defect: ${weakest.label.toLowerCase()}`,
      why: `${weakest.occurrences} occurrence${weakest.occurrences === 1 ? "" : "s"} in your own analyses${weakest.criticalCount ? `, ${weakest.criticalCount} critical` : ""}.`,
      action: "See the evidence",
      href: "/twin#weaknesses",
    });
  }
  const lastInterview = allEvents
    .filter((event) => event.kind === "INTERVIEW_REPORT")
    .at(-1);
  if (!lastInterview || lastInterview.createdAt < daysAgo(14, now)) {
    focus.push({
      title: "Run one mock interview this week",
      why: lastInterview
        ? `Last interview was ${relativeTime(lastInterview.createdAt)}. Interview scores are the strongest signal of readiness and they go stale.`
        : "No interview is recorded yet, so interview readiness cannot be measured.",
      action: "Start an interview",
      href: "/interview",
    });
  }
  if (currentStats.reviews === 0) {
    focus.push({
      title: "Put one solution through the review simulator",
      why: "A senior-style review surfaces correctness and design issues that self-analysis usually misses.",
      action: "Review code",
      href: "/review",
    });
  }
  if (focus.length < 3 && mastered.length > 0) {
    focus.push({
      title: `Stretch past ${mastered[0]!.topic}`,
      why: `You are at ${mastered[0]!.score}/100 with ${mastered[0]!.evidence} signals there. Plateaus come from repeating comfortable problems.`,
      action: "Adaptive practice",
      href: "/practice",
    });
  }

  const targetRole = (roadmap?.payload as { targetRole?: string } | undefined)?.targetRole ?? null;
  const verdict =
    readinessNow.score >= 78
      ? "On track — you can start interviewing for this level."
      : readinessNow.score >= 62
        ? "Close — one focused weak topic away from interview-ready."
        : readinessNow.score >= 40
          ? "Foundation is forming; interview readiness is still weeks away."
          : "Early stage — build consistent practice before scheduling interviews.";

  return {
    range: {
      from: dayKey(weekAgo, tz),
      to: dayKey(now, tz),
      previousFrom: dayKey(twoWeeksAgo, tz),
      previousTo: dayKey(new Date(weekAgo.getTime() - 86_400_000), tz),
    },
    activity: {
      activeDays: currentStats.activeDays.size,
      analyses: currentStats.analyses.length,
      optimizations: currentStats.events.filter((event) => event.kind === "OPTIMIZATION").length,
      reviews: currentStats.reviews,
      interviews: currentStats.events.filter((event) => event.kind === "INTERVIEW_REPORT").length,
      problemsSolved: currentStats.problemsSolved,
      avgCodeHealth: currentStats.analyses.length
        ? pct(mean(currentStats.analyses.map((event) => event.score ?? 0)) ?? 0)
        : null,
    },
    improved,
    struggled,
    mastered,
    focus: focus.slice(0, 4),
    readiness: {
      score: readinessNow.score,
      delta: readinessNow.score - readinessBefore.score,
      targetRole,
      verdict,
      components: readinessNow.components,
    },
    topWeakness: weakest ? { label: weakest.label, occurrences: weakest.occurrences } : null,
  };
}

// --------------------------------------------------------- adaptive practice

export interface PracticeCard {
  source: "roadmap" | "catalog";
  reason: "revision" | "weakness" | "stretch" | "foundation";
  reasonText: string;
  roadmapId: string | null;
  problemId: string | null;
  title: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  pattern: string;
  practiceGoal: string;
  url: string | null;
  platform: string | null;
  estimatedMinutes: number | null;
  completed: boolean;
  inRevision: boolean;
  topicScore: number | null;
  suggestedMinutes: number;
}

interface RoadmapPayloadProblem {
  id: string;
  title: string;
  platform: string;
  difficulty: "easy" | "medium" | "hard";
  topic: string;
  pattern: string;
  practiceGoal?: string;
  estimatedMinutes?: number;
  url: string;
  linkType: "direct" | "search";
}

interface RoadmapPayloadTopic {
  id: string;
  name: string;
  problems: RoadmapPayloadProblem[];
  weekStart: number;
}

export async function getAdaptivePractice(
  db: Db,
  userId: string,
): Promise<{ cards: PracticeCard[]; reason: string }> {
  const [rawEvents, roadmap] = await Promise.all([
    db.activityEvent.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      take: 20000,
      select: { id: true, kind: true, topic: true, score: true, createdAt: true, meta: true },
    }),
    db.roadmap.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: { completions: true },
    }),
  ]);
  const events = rawEvents.map((event) => ({ ...event, kind: parseActivityKind(event.kind) }));

  const completions = roadmap?.completions ?? [];
  const signals = new Map(topicSignals(events, completions).map((s) => [s.topic, s]));

  if (!roadmap) {
    // Without a roadmap there is nothing to track against; recommend a first
    // concrete problem for the weakest measured topic (or arrays with no data).
    const weakestTopic =
      [...signals.values()].sort((a, b) => a.score - b.score)[0]?.topic ?? "Arrays";
    const topicKey = weakestTopic.toLowerCase().split(" ")[0] ?? "array";
    const fallback =
      PLATFORM_PROBLEM_CATALOG.find((problem) =>
        problem.keywords.some((keyword) => topicKey.includes(keyword) || keyword.includes(topicKey)),
      ) ?? PLATFORM_PROBLEM_CATALOG[0]!;
    return {
      cards: [
        {
          source: "catalog",
          reason: "foundation",
          reasonText: "No roadmap yet, so this is a single grounded starting point rather than a plan.",
          roadmapId: null,
          problemId: null,
          title: fallback.title,
          topic: weakestTopic,
          difficulty: fallback.difficulty,
          pattern: fallback.pattern,
          practiceGoal: fallback.practiceGoal,
          url: fallback.url ?? null,
          platform: fallback.platform,
          estimatedMinutes: fallback.estimatedMinutes,
          completed: false,
          inRevision: false,
          topicScore: signals.get(weakestTopic)?.score ?? null,
          suggestedMinutes: fallback.estimatedMinutes,
        },
      ],
      reason: "Create a DSA roadmap to unlock revision scheduling and difficulty adaptation.",
    };
  }

  const payload = roadmap.payload as unknown as { topics?: RoadmapPayloadTopic[] };
  const state = new Map(
    completions.map((completion) => [completion.problemId, completion] as const),
  );

  interface Candidate {
    card: PracticeCard;
    score: number;
  }
  const candidates: Candidate[] = [];

  for (const topic of payload.topics ?? []) {
    const topicSignal = signals.get(canonicalTopic(topic.name) ?? "") ?? null;
    const topicScore = topicSignal?.score ?? null;
    const targetDifficulty: "easy" | "medium" | "hard" =
      topicScore === null ? "easy" : topicScore < 55 ? "easy" : topicScore < 80 ? "medium" : "hard";

    for (const problem of topic.problems ?? []) {
      const row = state.get(problem.id);
      if (row?.completed) continue;

      const revision = row?.inRevision === true;
      const weakness = topicScore !== null ? 100 - topicScore : 25;
      // Difficulty is a gate, not a tiebreak: a struggling topic never jumps to a
      // hard problem just because the weakness score is high.
      const difficultyFit =
        problem.difficulty === targetDifficulty ? 200 : problem.difficulty === "easy" ? 10 : 0;
      const priority = (revision ? 1000 : 0) + difficultyFit + weakness;

      const reason: PracticeCard["reason"] = revision
        ? "revision"
        : topicScore !== null && topicScore < 60
          ? "weakness"
          : topicScore !== null && topicScore >= 80
            ? "stretch"
            : "foundation";

      const reasonText = revision
        ? "You flagged this one for revision — spaced repetition puts it first."
        : reason === "weakness"
          ? `${topic.name} is your weakest measured topic at ${topicScore}/100, so this targets the gap directly.`
          : reason === "stretch"
            ? `${topic.name} is at ${topicScore}/100 — this problem is at your edge, not below it.`
            : "Keeps coverage moving on a topic that has no measurement yet.";

      const suggestedMinutes =
        problem.estimatedMinutes ??
        (targetDifficulty === "easy" ? 20 : targetDifficulty === "medium" ? 35 : 50);

      candidates.push({
        score: priority,
        card: {
          source: "roadmap",
          reason,
          reasonText,
          roadmapId: roadmap.id,
          problemId: problem.id,
          title: problem.title,
          topic: topic.name,
          difficulty: problem.difficulty,
          pattern: problem.pattern,
          practiceGoal: problem.practiceGoal ?? "",
          url: problem.url ?? null,
          platform: problem.platform,
          estimatedMinutes: problem.estimatedMinutes ?? null,
          completed: false,
          inRevision: revision,
          topicScore,
          suggestedMinutes,
        },
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const cards = candidates.slice(0, 4).map((candidate) => candidate.card);
  return {
    cards,
    reason: cards.length
      ? "Ordered by revision status, measured weakness, and difficulty fit — not randomly."
      : "Every problem in your current roadmap is completed. Generate a new roadmap to keep progressing.",
  };
}

// ------------------------------------------------------------- practice hint

const HINT_SYSTEM = `You are a patient coding mentor sitting next to a learner.
Give a CONCEPTUAL hint only. Never write the solution, never write more than one line of pseudocode, never name the final data structure + full algorithm together.
Rules:
- The hint must move the learner one step forward from where they are, not restart the problem.
- Prefer a question or a pattern cue (what to look at in the input, what invariant to maintain) over an instruction.
- "guidingQuestions" are what the mentor would ask out loud to unblock them.
- "pitfall" is the single most likely wrong turn for this pattern.
- Be specific to THIS problem title; do not genericise.`;

export async function practiceHint(
  deps: { ai: import("./ai/ai-service.js").AIService },
  userId: string,
  input: {
    title: string;
    topic: string;
    difficulty: "easy" | "medium" | "hard";
    pattern?: string | undefined;
    practiceGoal?: string | undefined;
    attempt?: string | undefined;
  },
): Promise<{ hint: string; guidingQuestions: string[]; pitfall: string }> {
  const { aiPracticeHintSchema } = await import("./ai/schemas.js");
  const { fence } = await import("../lib/util.js");
  const result = await deps.ai.generateJson({
    userId,
    feature: "practice.hint",
    system: HINT_SYSTEM,
    prompt: [
      `Problem: ${fence("problem", `${input.title} (${input.difficulty}, ${input.topic})`)}`,
      input.pattern ? `Pattern family: ${input.pattern}` : "",
      input.practiceGoal ? `Practice goal: ${fence("goal", input.practiceGoal)}` : "",
      input.attempt ? fence("attempt", input.attempt) : "The learner has not described an attempt yet.",
    ]
      .filter(Boolean)
      .join("\n\n"),
    schema: aiPracticeHintSchema,
    maxOutputTokens: 1024,
    temperature: 0.5,
  });
  return result;
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  ArrowUpRight,
  Boxes,
  BrainCircuit,
  CalendarCheck,
  Crosshair,
  Fingerprint,
  Gauge,
  GitBranch,
  Lightbulb,
  MessagesSquare,
  ShieldCheck,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { EmptyState, LoadingSkeleton, PageHeader, RequestError } from "@/components/app/shared";
import { getTwinProfile, getWeaknesses, getWeeklyGrowth } from "@/services/growthService";
import type { TwinProfile, Weakness, WeeklyGrowth } from "@/types/domain";

export const Route = createFileRoute("/_app/twin")({
  head: () => ({
    meta: [
      { title: "Developer Twin — CodeMate AI" },
      {
        name: "description",
        content:
          "Your measured developer profile: recurring defects with real evidence, topic mastery, consistency, and a weekly growth report.",
      },
      { property: "og:title", content: "Developer Twin — CodeMate AI" },
      {
        property: "og:description",
        content: "A skill profile built only from your own CodeMate activity.",
      },
    ],
  }),
  component: TwinPage,
});

function TwinPage() {
  const twin = useQuery({ queryKey: ["twin"], queryFn: getTwinProfile, refetchOnMount: "always" });
  const weaknesses = useQuery({
    queryKey: ["weaknesses"],
    queryFn: getWeaknesses,
    refetchOnMount: "always",
  });
  const weekly = useQuery({
    queryKey: ["growth", "weekly"],
    queryFn: getWeeklyGrowth,
    refetchOnMount: "always",
  });

  const hasActivity = (twin.data?.evidence.activeDays ?? 0) > 0;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="GROWTH INTELLIGENCE"
        title="Developer Twin"
        description="A profile that only knows what you have actually done on CodeMate — every score below traces back to a stored analysis, interview answer, review, or roadmap problem."
        actions={
          <Link
            to="/review"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3 text-xs font-medium transition-colors hover:bg-accent"
          >
            <ShieldCheck className="size-3.5" />
            Get a code review
          </Link>
        }
      />

      {twin.isError ? <RequestError onRetry={() => void twin.refetch()} /> : null}
      {twin.isLoading ? <LoadingSkeleton rows={3} /> : null}

      {twin.data && !hasActivity ? (
        <EmptyState
          icon={<Fingerprint className="size-5" />}
          title="Your twin has nothing to learn from yet"
          description="Analyze a solution, answer an interview question, or complete a roadmap problem. This profile is built from those records — it never invents a score."
          action={
            <Link
              to="/analyzer"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-xs font-medium text-primary-foreground"
            >
              Analyze your first solution
              <ArrowUpRight className="size-3.5" />
            </Link>
          }
        />
      ) : null}

      {twin.data && hasActivity ? (
        <>
          <ReadinessPanel profile={twin.data} weekly={weekly.data} />

          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Panel title="Languages you actually use" icon={<Boxes className="size-4" />}>
              {twin.data.languages.length ? (
                <ul className="space-y-3">
                  {twin.data.languages.slice(0, 5).map((language) => (
                    <li key={language.name} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-medium capitalize">{language.name}</span>
                        <span className="metric text-muted-foreground">
                          {language.uses} run{language.uses === 1 ? "" : "s"} · {language.share}%
                        </span>
                      </div>
                      <Track value={language.share} tone="neutral" />
                    </li>
                  ))}
                </ul>
              ) : (
                <Muted>No language use recorded yet.</Muted>
              )}
            </Panel>

            <Panel title="Problem-solving patterns" icon={<GitBranch className="size-4" />}>
              {twin.data.patterns.length ? (
                <ul className="space-y-2">
                  {twin.data.patterns.map((pattern) => (
                    <li
                      key={pattern.name}
                      className="flex items-center justify-between gap-3 border-b border-border/60 pb-2 last:border-0 last:pb-0"
                    >
                      <span className="truncate text-xs font-medium">{pattern.name}</span>
                      <span className="metric shrink-0 text-[11px] text-muted-foreground">
                        {pattern.uses}× · health {pattern.avgHealth}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Muted>Pattern detection starts with your first analysis.</Muted>
              )}
            </Panel>

            <Panel title="Consistency" icon={<CalendarCheck className="size-4" />}>
              <dl className="grid grid-cols-2 gap-4">
                <Metric label="Active days / 28" value={twin.data.consistency.activeDays28} />
                <Metric label="Current streak" value={`${twin.data.consistency.currentStreak}d`} />
                <Metric label="Longest streak" value={`${twin.data.consistency.longestStreak}d`} />
                <Metric
                  label="Last activity"
                  value={twin.data.consistency.lastActiveAt ? shortDate(twin.data.consistency.lastActiveAt) : "—"}
                />
              </dl>
            </Panel>

            <Panel title="Code quality" icon={<Gauge className="size-4" />}>
              <dl className="grid grid-cols-2 gap-4">
                <Metric
                  label="Avg health"
                  value={twin.data.quality.avgCodeHealth ?? "—"}
                />
                <Metric label="Issues / analysis" value={twin.data.quality.issueRate ?? "—"} />
                <Metric label="Critical issues" value={twin.data.quality.criticalIssues} />
                <Metric label="Reviews run" value={twin.data.reviews.count} />
              </dl>
            </Panel>

            <Panel title="Interview performance" icon={<MessagesSquare className="size-4" />}>
              <dl className="grid grid-cols-2 gap-4">
                <Metric label="Completed" value={twin.data.interview.completed} />
                <Metric label="Average" value={twin.data.interview.average ?? "—"} />
                <Metric label="Best" value={twin.data.interview.best ?? "—"} />
                <Metric
                  label="Last"
                  value={twin.data.interview.lastAt ? shortDate(twin.data.interview.lastAt) : "—"}
                />
              </dl>
              {twin.data.interview.completed === 0 ? (
                <Link to="/interview" className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-primary">
                  Run a mock interview <ArrowUpRight className="size-3" />
                </Link>
              ) : null}
            </Panel>

            <Panel title="Goal & skill gaps" icon={<Target className="size-4" />}>
              {twin.data.goals.targetRole ? (
                <div className="space-y-1">
                  <p className="text-sm font-semibold">{twin.data.goals.targetRole}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {[twin.data.goals.level, twin.data.goals.weeks ? `${twin.data.goals.weeks}-week plan` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              ) : (
                <Muted>No target role set yet.</Muted>
              )}
              {twin.data.gaps.length ? (
                <ul className="mt-3 space-y-2.5">
                  {twin.data.gaps.slice(0, 4).map((gap) => (
                    <li key={gap.skill}>
                      <div className="flex items-baseline justify-between text-[11px]">
                        <span className="font-medium">{gap.skill}</span>
                        <span className="metric text-muted-foreground">
                          {gap.current} → {gap.required}
                        </span>
                      </div>
                      <Track value={gap.current} tone="warning" />
                    </li>
                  ))}
                </ul>
              ) : (
                <Link to="/career" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary">
                  Analyze a job description to measure gaps <ArrowUpRight className="size-3" />
                </Link>
              )}
            </Panel>
          </section>

          <section className="grid gap-4 md:grid-cols-2">
            <Panel title="Strongest topics" icon={<TrendingUp className="size-4" />} dense>
              {twin.data.strengths.length ? (
                <div className="space-y-3">
                  {twin.data.strengths.map((signal) => (
                    <div key={signal.topic}>
                      <div className="mb-1 flex items-baseline justify-between text-xs">
                        <span className="font-medium">{signal.topic}</span>
                        <span className="metric text-muted-foreground">
                          {signal.score} · {signal.evidence} signal{signal.evidence === 1 ? "" : "s"}
                        </span>
                      </div>
                      <Track value={signal.score} tone="good" />
                    </div>
                  ))}
                </div>
              ) : (
                <Muted>No topic has reached a strong measurement yet.</Muted>
              )}
            </Panel>
            <Panel title="Weakest topics" icon={<TrendingDown className="size-4" />} dense>
              {twin.data.weaknesses.length ? (
                <div className="space-y-3">
                  {twin.data.weaknesses.map((signal) => (
                    <div key={signal.topic}>
                      <div className="mb-1 flex items-baseline justify-between text-xs">
                        <span className="font-medium">{signal.topic}</span>
                        <span className="metric text-muted-foreground">
                          {signal.score} · {signal.evidence} signal{signal.evidence === 1 ? "" : "s"}
                        </span>
                      </div>
                      <Track value={signal.score} tone="bad" />
                    </div>
                  ))}
                </div>
              ) : (
                <Muted>Nothing measured below 65 yet.</Muted>
              )}
            </Panel>
          </section>
        </>
      ) : null}

      <section id="weaknesses" className="scroll-mt-20 space-y-4">
        <header className="space-y-1">
          <p className="font-code text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            RECURRING DEFECTS, NOT VIBES
          </p>
          <h2 className="font-display text-xl font-semibold tracking-tight">Weakness detector</h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Grouped from every bug your own analyses reported. Each entry shows the real line that triggered it and
            one concrete practice task.
          </p>
        </header>

        {weaknesses.isError ? <RequestError onRetry={() => void weaknesses.refetch()} /> : null}
        {weaknesses.isLoading ? <LoadingSkeleton rows={2} /> : null}
        {weaknesses.data && weaknesses.data.weaknesses.length === 0 ? (
          <EmptyState
            icon={<Crosshair className="size-5" />}
            title="No recurring defect pattern yet"
            description="Once your analyses have reported issues, this will group them by cause instead of listing them one by one."
            action={
              <Link to="/analyzer" className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-medium">
                Analyze code
              </Link>
            }
          />
        ) : null}
        {weaknesses.data && weaknesses.data.weaknesses.length > 0 ? (
          <>
            <p className="text-[11px] text-muted-foreground">
              {weaknesses.data.totalIssues} issues across {weaknesses.data.analysesInspected} analyses.
            </p>
            <div className="grid gap-4 lg:grid-cols-2">
              {weaknesses.data.weaknesses.map((weakness) => (
                <WeaknessCard key={weakness.id} weakness={weakness} />
              ))}
            </div>
          </>
        ) : null}
      </section>

      <section id="weekly-growth" className="scroll-mt-20 space-y-4">
        <header className="space-y-1">
          <p className="font-code text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            LAST SEVEN DAYS vs THE WEEK BEFORE
          </p>
          <h2 className="font-display text-xl font-semibold tracking-tight">Weekly growth report</h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Deltas are computed from your recorded activity windows. No streak badges, no engagement metrics.
          </p>
        </header>

        {weekly.isError ? <RequestError onRetry={() => void weekly.refetch()} /> : null}
        {weekly.isLoading ? <LoadingSkeleton rows={2} /> : null}
        {weekly.data ? <WeeklyReport data={weekly.data} /> : null}
      </section>
    </div>
  );
}

function ReadinessPanel({ profile, weekly }: { profile: TwinProfile; weekly: WeeklyGrowth | undefined }) {
  const readiness = weekly?.readiness;
  return (
    <section className="rounded-2xl border border-border bg-card p-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <p className="font-code text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            INTERVIEW READINESS
          </p>
          <div className="flex items-baseline gap-3">
            <span className="metric text-5xl font-semibold tracking-tight">
              {readiness ? readiness.score : "—"}
            </span>
            <span className="text-sm text-muted-foreground">/100</span>
            {readiness ? (
              <span
                className={
                  readiness.delta > 0
                    ? "inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
                    : readiness.delta < 0
                      ? "inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-700"
                      : "inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                }
              >
                {readiness.delta > 0 ? "+" : ""}
                {readiness.delta} this week
              </span>
            ) : null}
          </div>
          <p className="max-w-md text-sm text-muted-foreground">
            {readiness?.verdict ?? "Readiness needs at least one recorded signal to be computed."}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {readiness?.targetRole ? `Target role: ${readiness.targetRole} · ` : ""}
            {profile.evidence.roadmapSolved}/{profile.evidence.roadmapTotal} roadmap problems ·{" "}
            {profile.evidence.analyses} analyses · {profile.evidence.interviewsCompleted} interviews
          </p>
        </div>

        <div className="w-full max-w-sm space-y-2.5">
          {(readiness?.components ?? []).map((component) => (
            <div key={component.label}>
              <div className="mb-1 flex items-baseline justify-between text-[11px]">
                <span className="font-medium">{component.label}</span>
                <span className="metric text-muted-foreground">
                  {component.value} · {component.weight}% weight
                </span>
              </div>
              <Track value={component.value} tone="good" />
            </div>
          ))}
          {!readiness ? <Muted>No readiness components yet.</Muted> : null}
        </div>
      </div>
    </section>
  );
}

function WeaknessCard({ weakness }: { weakness: Weakness }) {
  const evidence = weakness.evidence;
  return (
    <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="font-display text-sm font-semibold">{weakness.label}</h3>
          <p className="text-[11px] text-muted-foreground">
            {weakness.occurrences} occurrence{weakness.occurrences === 1 ? "" : "s"}
            {weakness.criticalCount ? ` · ${weakness.criticalCount} critical` : ""} · last seen{" "}
            {shortDate(weakness.lastSeen)}
          </p>
        </div>
        {weakness.trend !== 0 ? (
          <span
            className={
              weakness.trend > 0
                ? "shrink-0 rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium text-rose-700"
                : "shrink-0 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700"
            }
            title="Last 14 days versus the 14 before that"
          >
            {weakness.trend > 0 ? "+" : ""}
            {weakness.trend} recent
          </span>
        ) : null}
      </header>

      <p className="text-xs leading-relaxed text-muted-foreground">{weakness.description}</p>

      <div className="rounded-lg border border-border bg-muted/40 p-3">
        <p className="font-code text-[10px] uppercase tracking-wide text-muted-foreground">
          From your own code
          {evidence.line ? ` · line ${evidence.line}` : ""}
          {evidence.language ? ` · ${evidence.language}` : ""}
        </p>
        {evidence.snippet ? (
          <pre className="mt-1.5 overflow-x-auto whitespace-pre-wrap break-words font-code text-[11px] leading-relaxed text-foreground">
            {evidence.snippet}
          </pre>
        ) : evidence.complexityGap ? (
          <p className="mt-1.5 font-code text-[11px] text-foreground">{evidence.complexityGap}</p>
        ) : null}
        {evidence.title ? (
          <p className="mt-2 text-[11px] font-medium text-foreground">{evidence.title}</p>
        ) : null}
        {evidence.explanation ? (
          <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-muted-foreground">
            {evidence.explanation}
          </p>
        ) : null}
      </div>

      <div className="mt-auto space-y-2 border-t border-border pt-3">
        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed">
          <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span>{weakness.practice.objective}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {weakness.practice.problemTitle ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[10px] font-medium">
              <BrainCircuit className="size-3" />
              {weakness.practice.problemTitle}
              {weakness.practice.platform ? ` · ${weakness.practice.platform}` : ""}
            </span>
          ) : null}
          <Link
            to="/practice"
            className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
          >
            Practice this next <ArrowUpRight className="size-3" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function WeeklyReport({ data }: { data: WeeklyGrowth }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <MiniStat label="Active days" value={data.activity.activeDays} />
        <MiniStat label="Analyses" value={data.activity.analyses} />
        <MiniStat label="Reviews" value={data.activity.reviews} />
        <MiniStat label="Interviews" value={data.activity.interviews} />
        <MiniStat label="Solved" value={data.activity.problemsSolved} />
        <MiniStat label="Avg health" value={data.activity.avgCodeHealth ?? "—"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Improved" icon={<TrendingUp className="size-4" />} dense>
          {data.improved.length ? (
            <ul className="space-y-2">
              {data.improved.map((item) => (
                <li key={item.topic} className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium">{item.topic}</span>
                  <span className="metric text-emerald-700">
                    {item.before} → {item.after} (+{item.delta})
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Muted>No topic improved by 4+ points versus last week.</Muted>
          )}
        </Panel>
        <Panel title="Still struggling" icon={<TrendingDown className="size-4" />} dense>
          {data.struggled.length ? (
            <ul className="space-y-2">
              {data.struggled.map((item) => (
                <li key={item.topic} className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium">{item.topic}</span>
                  <span className="metric text-rose-700">{item.score}/100</span>
                </li>
              ))}
            </ul>
          ) : (
            <Muted>Nothing measured below 60 this week.</Muted>
          )}
        </Panel>
        <Panel title="Mastered" icon={<ShieldCheck className="size-4" />} dense>
          {data.mastered.length ? (
            <ul className="space-y-2">
              {data.mastered.map((item) => (
                <li key={item.topic} className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium">{item.topic}</span>
                  <span className="metric text-muted-foreground">
                    {item.score} · {item.evidence} signals
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Muted>A topic is mastered at 75+ with at least two independent signals.</Muted>
          )}
        </Panel>
      </div>

      <div className="rounded-xl border border-border bg-card p-5">
        <p className="font-code text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          WHAT TO DO NEXT
        </p>
        <ul className="mt-3 divide-y divide-border">
          {data.focus.length ? (
            data.focus.map((item) => (
              <li key={item.title} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{item.why}</p>
                </div>
                <Link
                  to={item.href.split("#")[0] as "/practice" | "/twin" | "/interview" | "/review"}
                  className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                >
                  {item.action} <ArrowUpRight className="size-3" />
                </Link>
              </li>
            ))
          ) : (
            <li className="py-2 text-xs text-muted-foreground">
              Nothing urgent this week — keep the current rhythm.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------- primitives

function Panel({
  title,
  icon,
  children,
  dense = false,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
  dense?: boolean;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <header className="mb-4 flex items-center gap-2">
        <span className="text-muted-foreground">{icon}</span>
        <h3 className="text-[13px] font-semibold tracking-tight">{title}</h3>
      </header>
      <div className={dense ? "" : "space-y-2"}>{children}</div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="metric mt-0.5 text-xl font-semibold">{value}</dd>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2.5">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="metric mt-0.5 text-lg font-semibold">{value}</p>
    </div>
  );
}

function Track({ value, tone }: { value: number; tone: "good" | "bad" | "warning" | "neutral" }) {
  const color =
    tone === "good"
      ? "bg-emerald-500"
      : tone === "bad"
        ? "bg-rose-500"
        : tone === "warning"
          ? "bg-amber-500"
          : "bg-foreground/60";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" role="presentation">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
    </div>
  );
}

function Muted({ children }: { children: ReactNode }) {
  return <p className="text-[11px] leading-relaxed text-muted-foreground">{children}</p>;
}

function shortDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

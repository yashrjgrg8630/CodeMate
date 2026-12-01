import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ArrowUpRight,
  BrainCircuit,
  Check,
  Clock,
  Lightbulb,
  Loader2,
  RefreshCw,
  RotateCcw,
  Target,
} from "lucide-react";
import { EmptyState, InlineTaskFeedback, LoadingSkeleton, PageHeader, RequestError } from "@/components/app/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getNextPractice, getPracticeHint } from "@/services/growthService";
import { updateRoadmapProblem } from "@/services/roadmapService";
import type { PracticeCard, PracticeHint } from "@/types/domain";

export const Route = createFileRoute("/_app/practice")({
  head: () => ({
    meta: [
      { title: "Adaptive Practice — CodeMate AI" },
      {
        name: "description",
        content:
          "Practice ordered by revision status, measured weakness and difficulty fit — with conceptual hints instead of answers.",
      },
      { property: "og:title", content: "Adaptive Practice — CodeMate AI" },
      {
        property: "og:description",
        content: "A practice queue that adapts to what you have actually demonstrated.",
      },
    ],
  }),
  component: PracticePage,
});

const REASON_COPY: Record<PracticeCard["reason"], { label: string; className: string }> = {
  revision: { label: "Spaced repetition", className: "bg-amber-500/10 text-amber-700" },
  weakness: { label: "Weakest topic", className: "bg-rose-500/10 text-rose-700" },
  stretch: { label: "Stretch", className: "bg-violet-500/10 text-violet-700" },
  foundation: { label: "Foundation", className: "bg-muted text-muted-foreground" },
};

function PracticePage() {
  const queryClient = useQueryClient();
  const practice = useQuery({ queryKey: ["practice"], queryFn: getNextPractice, refetchOnMount: "always" });
  const [hintFor, setHintFor] = useState<PracticeCard | null>(null);
  const [attempt, setAttempt] = useState("");

  const hint = useMutation({
    mutationFn: (card: PracticeCard) =>
      getPracticeHint({
        title: card.title,
        topic: card.topic,
        difficulty: card.difficulty,
        ...(card.pattern ? { pattern: card.pattern } : {}),
        ...(card.practiceGoal ? { practiceGoal: card.practiceGoal } : {}),
        ...(attempt.trim() ? { attempt: attempt.trim() } : {}),
      }),
  });

  const mark = useMutation({
    mutationFn: (input: { card: PracticeCard; completed: boolean; inRevision: boolean }) => {
      if (!input.card.roadmapId || !input.card.problemId) {
        throw new Error("This practice item is not part of a roadmap, so it cannot be tracked yet.");
      }
      return updateRoadmapProblem(input.card.roadmapId, input.card.problemId, {
        completed: input.completed,
        inRevision: input.inRevision,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["practice"] });
      queryClient.invalidateQueries({ queryKey: ["roadmap"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const cards = practice.data?.cards ?? [];
  const focus = cards[0];
  const queue = cards.slice(1);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="ADAPTIVE DSA TRAINING"
        title="What to solve next"
        description="The queue is ordered by revision status first, then by your weakest measured topic, then by difficulty fit. A hint explains the idea — it never gives you the solution."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void practice.refetch()}
            disabled={practice.isFetching}
            className="h-9 text-xs"
          >
            <RefreshCw className={practice.isFetching ? "size-3.5 animate-spin" : "size-3.5"} />
            Recompute
          </Button>
        }
      />

      {practice.isError ? <RequestError onRetry={() => void practice.refetch()} /> : null}
      {practice.isLoading ? <LoadingSkeleton rows={2} /> : null}

      {practice.data && cards.length === 0 ? (
        <EmptyState
          icon={<Target className="size-5" />}
          title="Nothing left in your current roadmap"
          description="Every problem in your latest roadmap is marked complete. Generate a new roadmap to get a fresh, difficulty-calibrated queue."
          action={
            <Link
              to="/roadmap"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-xs font-medium text-primary-foreground"
            >
              Open DSA roadmap <ArrowUpRight className="size-3.5" />
            </Link>
          }
        />
      ) : null}

      {focus ? (
        <section className="rounded-2xl border border-border bg-card p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${REASON_COPY[focus.reason].className}`}
            >
              {REASON_COPY[focus.reason].label}
            </span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium capitalize">
              {focus.difficulty}
            </span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium">{focus.topic}</span>
            <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
              <Clock className="size-3" /> {focus.suggestedMinutes} min
            </span>
            {focus.topicScore !== null ? (
              <span className="text-[10px] text-muted-foreground">topic at {focus.topicScore}/100</span>
            ) : null}
          </div>

          <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight">{focus.title}</h2>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{focus.reasonText}</p>

          {focus.practiceGoal ? (
            <p className="mt-4 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs leading-relaxed">
              <span className="font-semibold">Goal: </span>
              {focus.practiceGoal}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {focus.url ? (
              <a
                href={focus.url}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                Open on {focus.platform ?? "platform"} <ArrowUpRight className="size-3.5" />
              </a>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              className="h-9 text-xs"
              onClick={() => {
                setHintFor(focus);
                setAttempt("");
                hint.reset();
              }}
            >
              <Lightbulb className="size-3.5" />
              Conceptual hint
            </Button>
            {focus.roadmapId ? (
              <>
                <Button
                  size="sm"
                  className="h-9 text-xs"
                  onClick={() => mark.mutate({ card: focus, completed: true, inRevision: false })}
                  disabled={mark.isPending}
                >
                  {mark.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                  Mark solved
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 text-xs"
                  onClick={() => mark.mutate({ card: focus, completed: false, inRevision: true })}
                  disabled={mark.isPending}
                  title="Schedule this problem for spaced repetition"
                >
                  <RotateCcw className="size-3.5" />
                  Needs revision
                </Button>
              </>
            ) : null}
          </div>

          {mark.isError ? (
            <div className="mt-3">
              <InlineTaskFeedback state="error" message={mark.error.message} />
            </div>
          ) : null}
          {mark.isSuccess ? (
            <div className="mt-3">
              <InlineTaskFeedback
                state="success"
                label={
                  mark.variables?.completed
                    ? "Marked solved — your twin and readiness will update."
                    : "Flagged for revision — it will come back first in the queue."
                }
              />
            </div>
          ) : null}
        </section>
      ) : null}

      {hintFor ? (
        <section className="rounded-xl border border-border bg-card p-5">
          <header className="flex items-start justify-between gap-3">
            <div>
              <p className="font-code text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                MENTOR HINT · {hintFor.title}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Tell it what you have tried so the nudge responds to your attempt.
              </p>
            </div>
            <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setHintFor(null)}>
              Close
            </Button>
          </header>

          <Textarea
            value={attempt}
            onChange={(event) => setAttempt(event.target.value)}
            placeholder="Optional: your current approach, or where you are stuck."
            className="mt-3 min-h-[72px] text-xs"
            maxLength={1500}
          />

          <div className="mt-3">
            <Button
              size="sm"
              className="h-9 text-xs"
              onClick={() => hint.mutate(hintFor)}
              disabled={hint.isPending}
            >
              {hint.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <BrainCircuit className="size-3.5" />}
              {hint.isPending ? "Thinking…" : hint.data ? "Ask again" : "Get a hint"}
            </Button>
          </div>

          {hint.isError ? (
            <div className="mt-3">
              <InlineTaskFeedback
                state="error"
                message={hint.error.message}
                onRetry={() => hint.mutate(hintFor)}
              />
            </div>
          ) : null}

          {hint.data ? <HintBody data={hint.data} /> : null}
        </section>
      ) : null}

      {queue.length ? (
        <section className="space-y-3">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Next in the queue
          </h2>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {queue.map((card) => (
              <li key={`${card.topic}-${card.title}`} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{card.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {card.topic} · {card.difficulty} · {card.pattern} · {card.suggestedMinutes} min
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${REASON_COPY[card.reason].className}`}
                  >
                    {REASON_COPY[card.reason].label}
                  </span>
                  {card.url ? (
                    <a
                      href={card.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                    >
                      Open <ArrowUpRight className="size-3" />
                    </a>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {practice.data ? (
        <p className="text-[11px] leading-relaxed text-muted-foreground">{practice.data.reason}</p>
      ) : null}
    </div>
  );
}

function HintBody({ data }: { data: PracticeHint }) {
  return (
    <div className="mt-4 space-y-3 rounded-lg border border-border bg-muted/40 p-4">
      <p className="text-sm leading-relaxed">{data.hint}</p>
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          Ask yourself
        </p>
        <ul className="mt-1 space-y-1">
          {data.guidingQuestions.map((question) => (
            <li key={question} className="flex gap-1.5 text-xs text-muted-foreground">
              <span aria-hidden="true">·</span>
              <span>{question}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-[11px] leading-relaxed text-amber-700">
        <span className="font-semibold">Likely pitfall: </span>
        {data.pitfall}
      </p>
    </div>
  );
}

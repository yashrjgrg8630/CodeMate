import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Suspense, lazy, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  History,
  Loader2,
  MessageSquareCode,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { InlineTaskFeedback, PageHeader } from "@/components/app/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getReview, listReviews, submitReview } from "@/services/reviewService";
import { LANGUAGES, type CodeReviewResult, type Language, type ReviewComment } from "@/types/domain";
import type { CodeEditorProps } from "@/components/app/code-editor";

export const Route = createFileRoute("/_app/review")({
  head: () => ({
    meta: [
      { title: "Code Review Simulator — CodeMate AI" },
      {
        name: "description",
        content:
          "Get a senior-engineer style review: inline comments with severity, suggested fixes, and the verdict a reviewer would give.",
      },
      { property: "og:title", content: "Code Review Simulator — CodeMate AI" },
      {
        property: "og:description",
        content: "Correctness, security, performance, readability and edge cases — reviewed like a real PR.",
      },
    ],
  }),
  component: ReviewPage,
});

const CodeEditor = lazy(() => import("@/components/app/code-editor"));

function EditorSurface(props: CodeEditorProps) {
  return (
    <Suspense fallback={<div className="h-full w-full animate-pulse rounded-lg bg-muted" aria-hidden="true" />}>
      <CodeEditor {...props} />
    </Suspense>
  );
}

const STARTER = `def top_k_frequent(nums, k):
    counts = {}
    for n in nums:
        counts[n] = counts.get(n, 0) + 1
    return sorted(counts, key=counts.get)[-k:]
`;

const SEVERITY_STYLE: Record<ReviewComment["severity"], { label: string; className: string; icon: typeof AlertOctagon }> = {
  blocking: { label: "Blocking", className: "bg-rose-500/10 text-rose-700 border-rose-500/25", icon: AlertOctagon },
  major: { label: "Major", className: "bg-amber-500/10 text-amber-700 border-amber-500/25", icon: AlertTriangle },
  minor: { label: "Minor", className: "bg-sky-500/10 text-sky-700 border-sky-500/25", icon: MessageSquareCode },
  nit: { label: "Nit", className: "bg-muted text-muted-foreground border-border", icon: MessageSquareCode },
};

const VERDICT: Record<
  CodeReviewResult["verdict"],
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  approve: { label: "Approved", className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-800", icon: CheckCircle2 },
  approve_with_comments: {
    label: "Approved with comments",
    className: "border-amber-500/30 bg-amber-500/10 text-amber-800",
    icon: ClipboardCheck,
  },
  request_changes: {
    label: "Changes requested",
    className: "border-rose-500/30 bg-rose-500/10 text-rose-800",
    icon: XCircle,
  },
};

function ReviewPage() {
  const [language, setLanguage] = useState<Language>("python");
  const [code, setCode] = useState(STARTER);
  const [context, setContext] = useState("");
  const [review, setReview] = useState<CodeReviewResult | null>(null);

  const history = useQuery({ queryKey: ["reviews"], queryFn: listReviews, refetchOnMount: "always" });

  const submit = useMutation({
    mutationFn: () =>
      submitReview({
        code,
        language,
        ...(context.trim() ? { context: context.trim() } : {}),
      }),
    onSuccess: (result) => setReview(result),
  });

  const openReview = useMutation({
    mutationFn: (id: string) => getReview(id),
    onSuccess: (result) => setReview(result),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="REVIEW SIMULATOR"
        title="Get reviewed like a real PR"
        description="A senior reviewer reads your code for correctness first, then security, edge cases, performance, readability and maintainability — and tells you whether it would approve the merge."
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="space-y-4 rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold">Your patch</h2>
            </div>
            <Select
              value={language}
              onValueChange={(value) => {
                const next = LANGUAGES.find((item) => item.id === value)?.id;
                if (next) setLanguage(next);
              }}
            >
              <SelectTrigger className="h-8 w-[132px] text-xs" aria-label="Code language">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGES.map((item) => (
                  <SelectItem key={item.id} value={item.id} className="text-xs">
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="h-[340px] overflow-hidden rounded-lg border border-border">
            <EditorSurface
              value={code}
              language={language}
              ariaLabel="Code to review"
              onChange={setCode}
              placeholder="Paste the function or file you want reviewed."
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="review-intent" className="text-[11px] font-medium text-muted-foreground">
              What is this code supposed to do? (optional, improves the review)
            </label>
            <Textarea
              id="review-intent"
              value={context}
              onChange={(event) => setContext(event.target.value)}
              placeholder="e.g. Return the k most frequent values; input is never empty."
              className="min-h-[60px] text-xs"
              maxLength={2000}
            />
          </div>

          <div className="flex items-center gap-3">
            <Button
              onClick={() => submit.mutate()}
              disabled={submit.isPending || code.trim().length === 0}
              className="h-9 text-xs"
            >
              {submit.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}
              {submit.isPending ? "Reviewing…" : "Request review"}
            </Button>
            <span className="text-[11px] text-muted-foreground">
              {code.split("\n").length} lines · uses one AI request from your daily quota
            </span>
          </div>

          {submit.isError ? (
            <InlineTaskFeedback
              state="error"
              message={submit.error.message}
              onRetry={() => submit.mutate()}
            />
          ) : null}
        </section>

        <aside className="space-y-3">
          <div className="flex items-center gap-2">
            <History className="size-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold">Recent reviews</h2>
          </div>
          {history.isError ? (
            <p className="text-[11px] text-muted-foreground">Could not load review history.</p>
          ) : null}
          {history.isLoading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-14 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          ) : null}
          {history.data && history.data.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-[11px] text-muted-foreground">
              No reviews yet. Your first one appears here with its verdict and score.
            </p>
          ) : null}
          <ul className="space-y-2">
            {(history.data ?? []).map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => openReview.mutate(item.id)}
                  className="w-full rounded-lg border border-border px-3 py-2.5 text-left transition-colors hover:bg-accent"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium capitalize">{item.language}</span>
                    <span className="metric text-[11px] text-muted-foreground">{item.overall}/100</span>
                  </div>
                  <p className="mt-0.5 truncate font-code text-[10px] text-muted-foreground">{item.excerpt || "—"}</p>
                  <p className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
                    {item.verdict === "request_changes" ? "Changes requested" : item.verdict === "approve" ? "Approved" : "Approved with comments"}
                    <span aria-hidden="true">·</span>
                    {item.comments} comment{item.comments === 1 ? "" : "s"}
                    {item.blocking ? <span className="text-rose-700"> · {item.blocking} blocking</span> : null}
                    <ChevronRight className="ml-auto size-3" />
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {openReview.isPending ? (
        <p className="text-xs text-muted-foreground">Loading review…</p>
      ) : null}

      {review ? <ReviewResult review={review} /> : null}
    </div>
  );
}

function ReviewResult({ review }: { review: CodeReviewResult }) {
  const verdict = VERDICT[review.verdict];
  const VerdictIcon = verdict.icon;

  return (
    <section className="space-y-5">
      <div className={`rounded-xl border p-5 ${verdict.className}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <VerdictIcon className="size-4" />
            <span className="text-sm font-semibold">{verdict.label}</span>
            <span className="text-[11px] opacity-80">· overall {review.overall}/100</span>
          </div>
          <span className="text-[10px] uppercase tracking-wide opacity-70">
            {new Date(review.createdAt).toLocaleString()}
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed">{review.summary}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(
          [
            ["Correctness", review.scores.correctness],
            ["Edge cases", review.scores.edgeCases],
            ["Security", review.scores.security],
            ["Performance", review.scores.performance],
            ["Readability", review.scores.readability],
            ["Maintainability", review.scores.maintainability],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-lg border border-border bg-card px-3 py-2.5">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="metric mt-0.5 text-lg font-semibold">{value}</p>
            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={value >= 75 ? "h-full bg-emerald-500" : value >= 50 ? "h-full bg-amber-500" : "h-full bg-rose-500"}
                style={{ width: `${Math.max(2, value)}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {review.blockingIssues.length ? (
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-800">Must fix before merge</p>
          <ul className="mt-2 space-y-1">
            {review.blockingIssues.map((issue) => (
              <li key={issue} className="flex gap-1.5 text-xs text-rose-900/90">
                <span aria-hidden="true">·</span>
                <span>{issue}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="space-y-3">
        <h3 className="text-sm font-semibold">Inline comments ({review.comments.length})</h3>
        {review.comments.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
            No line-level comments — the reviewer had nothing to flag.
          </p>
        ) : (
          <ul className="space-y-3">
            {review.comments.map((comment, index) => {
              const style = SEVERITY_STYLE[comment.severity];
              const Icon = style.icon;
              return (
                <li key={`${comment.line}-${index}`} className="rounded-xl border border-border bg-card p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-foreground px-1.5 py-0.5 font-code text-[10px] font-medium text-background">
                      L{comment.line}
                    </span>
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${style.className}`}>
                      <Icon className="size-3" />
                      {style.label}
                    </span>
                    <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                      {comment.category}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed">{comment.comment}</p>
                  <div className="mt-2 rounded-lg border border-border bg-muted/50 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Suggested fix
                    </p>
                    <p className="mt-1 whitespace-pre-wrap font-code text-[11px] leading-relaxed">{comment.suggestion}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            What the reviewer would say
          </p>
          <p className="mt-2 border-l-2 border-primary/40 pl-3 text-xs leading-relaxed italic">
            “{review.seniorVerdict}”
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Tests to add
          </p>
          {review.testsToAdd.length ? (
            <ul className="mt-2 space-y-1.5">
              {review.testsToAdd.map((test) => (
                <li key={test} className="flex gap-1.5 text-xs text-muted-foreground">
                  <span aria-hidden="true">·</span>
                  <span>{test}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">No additional tests suggested.</p>
          )}
        </div>
      </div>
    </section>
  );
}

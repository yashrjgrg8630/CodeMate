import { notFound } from "../lib/errors.js";
import type { Db } from "../lib/prisma.js";
import { clampInt, fence, toJson } from "../lib/util.js";
import type { Language } from "../schemas/domain.js";
import { recordActivity } from "./activity.js";
import { numberLines } from "./code-analysis.js";
import type { AIService } from "./ai/ai-service.js";
import { aiCodeReviewSchema } from "./ai/schemas.js";

export interface ReviewComment {
  line: number;
  severity: "blocking" | "major" | "minor" | "nit";
  category:
    | "correctness"
    | "readability"
    | "performance"
    | "security"
    | "maintainability"
    | "edge-case";
  comment: string;
  suggestion: string;
}

export interface CodeReviewResult {
  id: string;
  language: Language;
  verdict: "approve" | "approve_with_comments" | "request_changes";
  overall: number;
  summary: string;
  scores: {
    correctness: number;
    readability: number;
    performance: number;
    security: number;
    maintainability: number;
    edgeCases: number;
  };
  comments: ReviewComment[];
  blockingIssues: string[];
  seniorVerdict: string;
  testsToAdd: string[];
  createdAt: string;
}

const SYSTEM = `You are a senior engineer doing a real pull-request review, not a linter.
Read the code, then review it the way a team reviewer with authority to block a merge would.
Priorities, in order: correctness (does it do what it claims on real inputs?), security (injection, secrets, unsafe input, resource exhaustion), edge cases, performance/asymptotics, then readability and maintainability.
Rules:
- Only comment on things that actually exist in the submitted code. Do not invent problems to look thorough; a clean patch can have zero comments.
- "line" is the 1-based line number in the numbered listing you are given.
- severity: blocking = must not merge (wrong result, crash, security flaw); major = should fix before merge; minor = fix soon; nit = optional polish.
- Every comment needs a concrete "suggestion": the replacement code or the exact change, not "consider improving this".
- "verdict": request_changes when any blocking issue exists; approve_with_comments when only major/minor/nit; approve only when the code is genuinely mergeable as-is.
- "seniorVerdict" is one short paragraph in a reviewer's voice explaining the decision — what you would say in the PR thread, including what you would want before approving.
- "scores" are 0-100 and must be consistent with the comments you wrote.
- "testsToAdd" are specific test cases (inputs and the expected behaviour), not categories.`;

/** Weighted overall score; correctness and edge cases dominate, as in real review. */
function overallScore(scores: CodeReviewResult["scores"]): number {
  return clampInt(
    scores.correctness * 0.3 +
      scores.edgeCases * 0.2 +
      scores.security * 0.15 +
      scores.performance * 0.15 +
      scores.readability * 0.1 +
      scores.maintainability * 0.1,
    0,
    100,
  );
}

export async function reviewCode(
  deps: { db: Db; ai: AIService },
  userId: string,
  input: { code: string; language: Language; context?: string | undefined },
): Promise<CodeReviewResult> {
  const lineCount = input.code.split("\n").length;

  const ai = await deps.ai.generateJson({
    userId,
    feature: "code.review",
    system: SYSTEM,
    prompt: [
      `Language: ${input.language}`,
      input.context
        ? `Author's stated intent: ${fence("intent", input.context)}`
        : "The author gave no stated intent; judge the code on what it appears to do.",
      fence("user_code", numberLines(input.code), `language="${input.language}"`),
    ].join("\n\n"),
    schema: aiCodeReviewSchema,
    maxOutputTokens: 6144,
  });

  const comments: ReviewComment[] = ai.comments
    .map((comment) => ({
      ...comment,
      line: clampInt(comment.line, 1, lineCount),
    }))
    .sort((a, b) => a.line - b.line);

  const scores = ai.scores;
  const overall = overallScore(scores);

  // A model that reports blocking issues must not also approve the patch.
  const verdict =
    ai.blockingIssues.length > 0 || comments.some((comment) => comment.severity === "blocking")
      ? "request_changes"
      : ai.verdict === "request_changes"
        ? "request_changes"
        : ai.verdict;

  const row = await deps.db.codeReview.create({
    data: {
      userId,
      language: input.language,
      code: input.code,
      verdict,
      overall,
      result: toJson({
        summary: ai.summary,
        scores,
        comments,
        blockingIssues: ai.blockingIssues,
        seniorVerdict: ai.seniorVerdict,
        testsToAdd: ai.testsToAdd,
      }),
    },
  });

  const blocking = comments.filter((comment) => comment.severity === "blocking").length;
  await recordActivity(deps.db, userId, {
    kind: "CODE_REVIEW",
    topic: input.language,
    score: overall,
    meta: {
      label: `Code review: ${verdict === "approve" ? "approved" : verdict === "approve_with_comments" ? "approved with comments" : "changes requested"}`,
      detail: `${comments.length} comment${comments.length === 1 ? "" : "s"}${blocking ? ` · ${blocking} blocking` : ""} · overall ${overall}/100`,
      reviewId: row.id,
      source: "code-review",
      // Keeping bugCount at 0 means the analyzer counters on the dashboard are
      // not inflated by review comments.
      bugCount: 0,
      totalBugs: 0,
    },
  });

  return {
    id: row.id,
    language: input.language,
    verdict,
    overall,
    summary: ai.summary,
    scores,
    comments,
    blockingIssues: ai.blockingIssues,
    seniorVerdict: ai.seniorVerdict,
    testsToAdd: ai.testsToAdd,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface ReviewSummary {
  id: string;
  language: string;
  verdict: string;
  overall: number;
  createdAt: string;
  excerpt: string;
  comments: number;
  blocking: number;
}

export async function listReviews(db: Db, userId: string): Promise<ReviewSummary[]> {
  const rows = await db.codeReview.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: { id: true, language: true, verdict: true, overall: true, createdAt: true, code: true, result: true },
  });

  return rows.map((row) => {
    const result = (row.result ?? {}) as { comments?: ReviewComment[] };
    const comments = result.comments ?? [];
    return {
      id: row.id,
      language: row.language,
      verdict: row.verdict,
      overall: row.overall,
      createdAt: row.createdAt.toISOString(),
      excerpt: row.code.split("\n").find((line) => line.trim())?.trim().slice(0, 120) ?? "",
      comments: comments.length,
      blocking: comments.filter((comment) => comment.severity === "blocking").length,
    };
  });
}

export async function getReview(db: Db, userId: string, id: string): Promise<CodeReviewResult> {
  const row = await db.codeReview.findFirst({ where: { id, userId } });
  if (!row) throw notFound("Review not found.");
  const result = (row.result ?? {}) as unknown as Omit<
    CodeReviewResult,
    "id" | "language" | "verdict" | "overall" | "createdAt"
  >;
  return {
    id: row.id,
    language: row.language as Language,
    verdict: row.verdict as CodeReviewResult["verdict"],
    overall: row.overall,
    createdAt: row.createdAt.toISOString(),
    summary: result.summary ?? "",
    scores: result.scores ?? {
      correctness: 0,
      readability: 0,
      performance: 0,
      security: 0,
      maintainability: 0,
      edgeCases: 0,
    },
    comments: result.comments ?? [],
    blockingIssues: result.blockingIssues ?? [],
    seniorVerdict: result.seniorVerdict ?? "",
    testsToAdd: result.testsToAdd ?? [],
  };
}

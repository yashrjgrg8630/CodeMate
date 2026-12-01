import type { CodeReviewResult, Language, ReviewSummary } from "@/types/domain";
import { apiRequest } from "./client";

export function submitReview(input: {
  code: string;
  language: Language;
  context?: string;
}): Promise<CodeReviewResult> {
  return apiRequest<CodeReviewResult>("/api/review", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function listReviews(): Promise<ReviewSummary[]> {
  return apiRequest<ReviewSummary[]>("/api/reviews");
}

export function getReview(id: string): Promise<CodeReviewResult> {
  return apiRequest<CodeReviewResult>(`/api/reviews/${encodeURIComponent(id)}`);
}

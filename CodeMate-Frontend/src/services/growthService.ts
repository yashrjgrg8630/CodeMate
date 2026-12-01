import type {
  PracticeHint,
  PracticeResponse,
  TwinProfile,
  WeaknessesResponse,
  WeeklyGrowth,
} from "@/types/domain";
import { apiRequest } from "./client";

function tzParam(): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  return `?tz=${encodeURIComponent(tz)}`;
}

export function getTwinProfile(): Promise<TwinProfile> {
  return apiRequest<TwinProfile>(`/api/twin${tzParam()}`);
}

export function getWeaknesses(): Promise<WeaknessesResponse> {
  return apiRequest<WeaknessesResponse>("/api/weaknesses");
}

export function getWeeklyGrowth(): Promise<WeeklyGrowth> {
  return apiRequest<WeeklyGrowth>(`/api/growth/weekly${tzParam()}`);
}

export function getNextPractice(): Promise<PracticeResponse> {
  return apiRequest<PracticeResponse>("/api/practice/next");
}

export function getPracticeHint(input: {
  title: string;
  topic: string;
  difficulty: string;
  pattern?: string;
  practiceGoal?: string;
  attempt?: string;
}): Promise<PracticeHint> {
  return apiRequest<PracticeHint>("/api/practice/hint", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

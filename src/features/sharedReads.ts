// 自动生成，请勿手改。响应进入业务层前仍需运行时校验。
import { requestJson } from "./auth/api.ts";
export type PlanScheduleTime = {
  start_time?: string | null;
  end_time?: string | null;
  deadline?: string | null;
};
export type PlanRead = {
  id: string;
  title: string;
  upcoming?: Record<string, PlanScheduleTime | null> | null;
};
export type CalendarRead = {
  date: string;
  project_id: string;
  skipped: boolean;
};
export type StatisticsRead = {
  id: string;
  title: string;
  completed_days: number;
  month_completed_days: number;
  skipped_days: number;
};
export type getPlansResult = Array<PlanRead>;
export function getPlans(
  signal: AbortSignal,
  query: {
    include_expired?: boolean;
    include_missed?: boolean;
    upcoming_days?: number;
  } = {},
) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query))
    if (v !== undefined) qs.set(k, String(v));
  return requestJson(
    "/me/plan/projects" + (qs.size ? "?" + qs : ""),
    undefined,
    signal,
  );
}
export type getCheckinsResult = Array<CalendarRead>;
export function getCheckins(signal: AbortSignal, query: { month: string }) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query))
    if (v !== undefined) qs.set(k, String(v));
  return requestJson(
    "/me/checkins" + (qs.size ? "?" + qs : ""),
    undefined,
    signal,
  );
}
export type getStatisticsResult = Array<StatisticsRead>;
export function getStatistics(signal: AbortSignal) {
  return requestJson("/me/statistics/projects", undefined, signal);
}

import { AuthHttpError, loadHome, isObject, type Home } from "./auth/api.ts";

import {
  getPlans,
  getCheckins,
  getStatistics,
  type StatisticsRead,
  type PlanRead,
  type CalendarRead,
} from "./sharedReads.ts";
export type Task = {
  id: string;
  title: string;
  status: "pending" | "done" | "skipped";
  start: string | null;
  end: string | null;
  deadline: string | null;
};
export type Day = { date: string; items: Task[] };
export type Agenda = { nickname: string; days: Day[] };

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error("Invalid planning response");
}
function dateKey(value: unknown): string {
  check(
    typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value,
  );
  return value;
}
function time(value: unknown) {
  if (value == null) return null;
  check(typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value));
  return value;
}
function timing(raw: unknown) {
  check(isObject(raw));
  const start = time(raw.start_time),
    end = time(raw.end_time),
    deadline = time(raw.deadline);
  check(
    start === null
      ? end === null
      : end !== null && start < end && deadline === null,
  );
  return { start, end, deadline };
}
function project(raw: unknown) {
  check(isObject(raw));
  const { id, title, upcoming } = raw;
  check(
    typeof id === "string" &&
      id &&
      typeof title === "string" &&
      isObject(upcoming),
  );
  const identity = { id, title } satisfies Pick<PlanRead, "id" | "title">;
  return {
    id,
    on(date: string, status: Task["status"]): Task | null {
      check(Object.hasOwn(upcoming, date));
      const slot = upcoming[date];
      return slot === null ? null : { ...identity, status, ...timing(slot) };
    },
  };
}

function parseRecord(raw: unknown): CalendarRead {
  check(
    isObject(raw) &&
      typeof raw.project_id === "string" &&
      typeof raw.skipped === "boolean",
  );
  return {
    project_id: raw.project_id,
    skipped: raw.skipped,
    date: dateKey(raw.date),
  };
}
export async function loadStatistics(
  signal: AbortSignal,
): Promise<StatisticsRead[]> {
  const data = await getStatistics(signal);
  check(Array.isArray(data));
  const ids = new Set<string>();
  function count(value: unknown) {
    check(
      typeof value === "number" && Number.isSafeInteger(value) && value >= 0,
    );
    return value;
  }
  return data.map((row: unknown) => {
    check(
      isObject(row) &&
        typeof row.id === "string" &&
        row.id &&
        !ids.has(row.id) &&
        typeof row.title === "string",
    );
    ids.add(row.id);
    return {
      id: row.id,
      title: row.title,
      completed_days: count(row.completed_days),
      month_completed_days: count(row.month_completed_days),
      skipped_days: count(row.skipped_days),
    };
  });
}

export function buildWeek(
  plans: unknown,
  records: unknown,
  today: string,
): Day[] {
  check(Array.isArray(plans) && Array.isArray(records));
  const projects = plans.map(project);
  check(new Set(projects.map((p) => p.id)).size === projects.length);
  const states = new Map<string, Task["status"]>();
  for (const record of records.map(parseRecord)) {
    if (record.date !== today) continue;
    if (states.get(record.project_id) !== "done")
      states.set(record.project_id, record.skipped ? "skipped" : "done");
  }
  const start = Date.parse(dateKey(today));
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(start + i * 86400000).toISOString().slice(0, 10);
    const items = projects
      .map((p) =>
        p.on(date, i === 0 ? (states.get(p.id) ?? "pending") : "pending"),
      )
      .filter((t) => t !== null);
    return { date, items };
  });
}

export class SharedReadsUnavailable extends Error {
  constructor(readonlyHome: Home) {
    super("Shared reads unavailable");
    this.home = readonlyHome;
  }
  readonly home: Home;
}
export async function loadAgenda(
  signal: AbortSignal,
  home: Home,
  today: string,
): Promise<Agenda> {
  const month = dateKey(today).slice(0, 7);
  const controller = new AbortController();
  const combined = AbortSignal.any([signal, controller.signal]);
  try {
    const [plans, records] = await Promise.all([
      getPlans(combined),
      getCheckins(combined, { month }),
    ]);
    if (
      Array.isArray(plans) &&
      plans.length &&
      plans.every((p) => isObject(p) && !("upcoming" in p))
    )
      throw new SharedReadsUnavailable(home);
    return { nickname: home.nickname, days: buildWeek(plans, records, today) };
  } catch (error) {
    controller.abort();
    // 旧服务仍可恢复网页会话。只有 home 也返回 401 时才退出。
    if (error instanceof AuthHttpError && [401, 404].includes(error.status)) {
      throw new SharedReadsUnavailable(await loadHome(signal));
    }
    throw error;
  }
}

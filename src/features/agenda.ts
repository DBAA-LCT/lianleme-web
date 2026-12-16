import type { Task, Agenda } from "./planApi.ts";

export function beijing(now: number) {
  const iso = new Date(now + 8 * 3600000).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}
export function minutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}
export function slot(item: Task) {
  return item.start ?? item.deadline ?? "";
}
export function timeline(items: Task[], time: string) {
  const ordered = [...items].sort((a, b) =>
    (slot(a) || "99").localeCompare(slot(b) || "99"),
  );
  const pending = ordered.filter((t) => t.status === "pending");
  const next =
    pending.find(
      (t) => (t.end ? t.end > time : (t.deadline ?? "") >= time) && slot(t),
    ) ?? pending.find((t) => !slot(t));
  return {
    ordered,
    next,
    pending,
    done: items.filter((t) => t.status === "done").length,
  };
}
export function example(now: number): Agenda {
  return {
    nickname: "示例数据",
    days: Array.from({ length: 7 }, (_, i) => ({
      date: beijing(now + i * 86400000).date,
      items: ["晨跑了么", "读书了么", "早睡了么", "冥想了么"]
        .map((title, j): Task => ({
          id: String(j),
          title,
          status: i
            ? "pending"
            : j === 0
              ? "done"
              : j === 3
                ? "skipped"
                : "pending",
          start: ["07:30", "19:00"][j] ?? null,
          end: ["08:00", "19:45"][j] ?? null,
          deadline: j === 2 ? "23:00" : null,
        }))
        .filter((_, j) => j !== 0 || i % 2 === 0),
    })),
  };
}

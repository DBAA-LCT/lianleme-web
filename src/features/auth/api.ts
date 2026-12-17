export type Home = {
  nickname: string;
  projects: { id: string; title: string }[];
};
type ScanStatus = "waiting" | "scanned" | "confirmed" | "cancelled";
type Action = "home" | "start" | "poll" | "exchange" | "logout";

export class AuthHttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Authentication request failed (${status})`);
    this.status = status;
  }
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function requestJson(
  path: string,
  body?: Record<string, string>,
  signal?: AbortSignal,
) {
  const response = await fetch(path, {
    method: body ? "POST" : "GET",
    signal: AbortSignal.any([
      AbortSignal.timeout(20_000),
      ...(signal ? [signal] : []),
    ]),
    headers: { "X-Web-Client": "1", "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) throw new AuthHttpError(response.status);
  return (await response.json()) as unknown;
}
async function request(
  action: Action,
  body?: Record<string, string>,
  signal?: AbortSignal,
) {
  const data = await requestJson("/auth/web/" + action, body, signal);

  if (!isObject(data)) throw new Error("Invalid authentication response");
  return data;
}

export async function probeSession(signal: AbortSignal): Promise<Home | null> {
  const home = await loadHome(signal).catch((error: unknown) => {
    if (error instanceof AuthHttpError && error.status === 401) return null;
    throw error;
  });
  signal.throwIfAborted();
  return home;
}

export async function loadHome(signal: AbortSignal): Promise<Home> {
  const { nickname, projects } = await request("home", undefined, signal);
  if (typeof nickname !== "string" || !Array.isArray(projects))
    throw new Error("Invalid home response");
  return {
    nickname,
    projects: projects.map((item: unknown) => {
      if (
        !isObject(item) ||
        typeof item.id !== "string" ||
        typeof item.title !== "string"
      )
        throw new Error("Invalid project response");
      return { id: item.id, title: item.title };
    }),
  };
}

export async function startScan(signal: AbortSignal) {
  const { key, qr } = await request("start", {}, signal);
  if (
    typeof key !== "string" ||
    !/^[a-zA-Z0-9_-]{43}$/.test(key) ||
    typeof qr !== "string" ||
    !/^data:image\/(jpeg|png);base64,[a-zA-Z0-9+/]+=*$/.test(qr)
  )
    throw new Error("Invalid scan ticket");
  return { key, qr };
}

export async function pollScan(
  key: string,
  signal: AbortSignal,
): Promise<ScanStatus> {
  const { status } = await request("poll", { key }, signal);
  if (
    status !== "waiting" &&
    status !== "scanned" &&
    status !== "confirmed" &&
    status !== "cancelled"
  )
    throw new Error("Invalid scan status");
  return status;
}

export async function exchangeCode(code: string, signal: AbortSignal) {
  const result = await request("exchange", { code }, signal);
  if (result.ok !== true) throw new Error("Invalid exchange response");
}

export async function logout() {
  const result = await request("logout", {});
  if (result.ok !== true) throw new Error("Invalid logout response");
}

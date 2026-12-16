"use client";

// Progress button — a pill button whose action grows a stop button out of its
// right side like a droplet while a soft fill tracks the work. The two shapes
// are drawn on a hidden gooey layer so the stop circle buds off, and melts
// back in, with a liquid neck. When the work ends the label cross-fades to a
// check mark and the pill reads "已下载" before settling back to its idle state.

import * as React from "react";
import { ArrowDown, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ProgressButtonContext {
  /** Aborted when the user presses the stop button or the component unmounts. */
  signal: AbortSignal;
  /** Report progress in 0–1. When never called the bar eases forward on its own. */
  setProgress: (value: number) => void;
}

export interface ProgressButtonProps extends Omit<
  React.HTMLAttributes<HTMLSpanElement>,
  "children"
> {
  /** Idle label. */
  label?: string;
  /** Label while the work is running. */
  busyLabel?: string;
  /** Label once the work has finished. */
  doneLabel?: string;
  /** Accessible name for the stop button. */
  stopLabel?: string;
  /** Async work to run after a click. Without it the run is simulated. */
  onRun?: (context: ProgressButtonContext) => void | Promise<void>;
  /** Simulated run length when `onRun` is omitted. */
  simulateMs?: number;
  /** When true, clicking only shows `unavailableHint` instead of running. */
  unavailable?: boolean;
  /** Hint shown while unavailable. */
  unavailableHint?: string;
  /** How long the finished label stays before settling back to idle. */
  doneResetMs?: number;
  /** Controlled override for the idle label shown while unavailable. */
  ariaLabel?: string;
}

type Phase = "idle" | "running" | "done";

let seed = 0;

export function ProgressButton({
  label = "下载",
  busyLabel = "下载中",
  doneLabel = "已下载",
  stopLabel = "停止",
  onRun,
  simulateMs = 3200,
  unavailable = false,
  unavailableHint = "敬请期待",
  doneResetMs = 3600,
  ariaLabel,
  className,
  style,
  ...rest
}: ProgressButtonProps) {
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [bud, setBud] = React.useState(false);
  const [hintOpen, setHintOpen] = React.useState(false);
  const [status, setStatus] = React.useState("");
  const rootRef = React.useRef<HTMLSpanElement>(null);
  const mainRef = React.useRef<HTMLButtonElement>(null);
  const stopRef = React.useRef<HTMLButtonElement>(null);
  const runId = React.useRef(0);
  const ctlRef = React.useRef<AbortController | null>(null);
  const rafRef = React.useRef(0);
  const timers = React.useRef<number[]>([]);
  const hintTimer = React.useRef(0);
  const filterId = React.useRef("");
  if (!filterId.current) filterId.current = "pb-goo-" + ++seed;

  const later = React.useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  }, []);

  const clearTimers = React.useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);

  const setFill = React.useCallback((value: number) => {
    const clamped = Math.max(0, Math.min(1, value));
    rootRef.current?.style.setProperty("--pb-p", clamped.toFixed(4));
  }, []);

  const announce = React.useCallback((message: string) => {
    setStatus("");
    window.requestAnimationFrame(() => setStatus(message));
  }, []);

  // Track the widest label so the liquid pill and the fill always match the
  // real button box, including while web fonts finish loading.
  React.useLayoutEffect(() => {
    const main = mainRef.current;
    const root = rootRef.current;
    if (!main || !root) return;
    const apply = () => {
      const width = main.getBoundingClientRect().width;
      if (width > 0) root.style.setProperty("--pb-mw", width.toFixed(2) + "px");
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(main);
    document.fonts?.ready.then(apply).catch(() => {});
    return () => observer.disconnect();
  }, []);

  React.useEffect(
    () => () => {
      runId.current += 1;
      ctlRef.current?.abort();
      window.cancelAnimationFrame(rafRef.current);
      clearTimers();
      window.clearTimeout(hintTimer.current);
    },
    [clearTimers],
  );

  const settle = React.useCallback(() => {
    runId.current += 1;
    ctlRef.current?.abort();
    window.cancelAnimationFrame(rafRef.current);
    clearTimers();
    setBud(false);
    setPhase("idle");
  }, [clearTimers]);

  const reset = React.useCallback(() => {
    runId.current += 1;
    window.cancelAnimationFrame(rafRef.current);
    clearTimers();
    setBud(false);
    setPhase("idle");
    setFill(0);
  }, [clearTimers, setFill]);

  const cancel = React.useCallback(
    (byUser: boolean) => {
      settle();
      if (byUser) {
        announce("已取消下载");
        mainRef.current?.focus({ preventScroll: true });
      }
    },
    [announce, settle],
  );

  const start = React.useCallback(() => {
    if (phase === "running") return;
    if (unavailable) {
      setHintOpen(true);
      announce(unavailableHint);
      window.clearTimeout(hintTimer.current);
      hintTimer.current = window.setTimeout(() => setHintOpen(false), 2800);
      return;
    }
    if (phase === "done") {
      reset();
      return;
    }
    const run = ++runId.current;
    const controller = new AbortController();
    ctlRef.current = controller;
    const manual = { current: false };
    const progress = { current: 0 };
    setPhase("running");
    setBud(true);
    setFill(0);
    announce("开始下载");

    const started = performance.now();
    const tick = () => {
      if (run !== runId.current || controller.signal.aborted) return;
      if (!manual.current) {
        const t = (performance.now() - started) / Math.max(1, simulateMs);
        progress.current = Math.min(
          0.93,
          Math.max(progress.current, 1 - Math.exp(-3.1 * t)),
        );
        setFill(progress.current);
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);

    const work = onRun
      ? Promise.resolve().then(() =>
          onRun({
            signal: controller.signal,
            setProgress: (value) => {
              manual.current = true;
              progress.current = Math.max(0, Math.min(1, value));
              setFill(progress.current);
            },
          }),
        )
      : new Promise<void>((resolve) => later(resolve, simulateMs));

    work
      .then(() => {
        if (run !== runId.current || controller.signal.aborted) return;
        window.cancelAnimationFrame(rafRef.current);
        setFill(1);
        later(() => {
          if (run !== runId.current) return;
          setBud(false);
          setPhase("done");
          announce("下载完成");
          later(() => {
            if (run !== runId.current) return;
            reset();
          }, doneResetMs);
        }, 160);
      })
      .catch(() => {
        if (run !== runId.current || controller.signal.aborted) return;
        settle();
        announce("下载失败，请重试");
      });
  }, [
    announce,
    doneResetMs,
    later,
    onRun,
    phase,
    reset,
    setFill,
    settle,
    simulateMs,
    unavailable,
    unavailableHint,
  ]);

  const onMainClick = () => {
    if (phase === "running") return;
    if (phase === "done") {
      reset();
      return;
    }
    start();
  };

  const onRootKeyDown = (event: React.KeyboardEvent<HTMLSpanElement>) => {
    if (event.key === "Escape" && phase === "running") {
      event.preventDefault();
      event.stopPropagation();
      cancel(true);
    }
  };

  const running = phase === "running";

  return (
    <span
      ref={rootRef}
      className={cn("pb", className)}
      style={style}
      data-phase={phase}
      data-bud={bud ? "1" : "0"}
      data-unavailable={unavailable ? "1" : undefined}
      onKeyDown={onRootKeyDown}
      {...rest}
    >
      <svg
        className="pb-defs"
        width="0"
        height="0"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <filter
            id={filterId.current}
            x="-30%"
            y="-80%"
            width="160%"
            height="260%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9"
              result="goo"
            />
          </filter>
        </defs>
      </svg>

      <span
        className="pb-shapes"
        aria-hidden="true"
        style={{
          filter: `url(#${filterId.current}) drop-shadow(0 0 0.55px rgba(17,20,13,.42)) drop-shadow(0 10px 16px rgba(20,30,10,.18))`,
        }}
      >
        <span className="pb-shape pb-shape-pill" />
        <span className="pb-shape pb-shape-stop" />
      </span>

      <span className="pb-fill" aria-hidden="true">
        <span className="pb-fill-bar" />
      </span>

      <button
        ref={mainRef}
        type="button"
        className="pb-main"
        aria-label={
          ariaLabel ??
          (phase === "running"
            ? busyLabel
            : phase === "done"
              ? doneLabel
              : label)
        }
        aria-busy={running || undefined}
        onClick={onMainClick}
      >
        <span className="pb-label pb-label-idle" aria-hidden="true">
          <ArrowDown size={17} strokeWidth={2.4} />
          <span>{label}</span>
        </span>
        <span className="pb-label pb-label-busy" aria-hidden="true">
          <span>{busyLabel}</span>
        </span>
        <span className="pb-label pb-label-done" aria-hidden="true">
          <Check size={17} strokeWidth={2.6} />
          <span>{doneLabel}</span>
        </span>
      </button>

      <span className="pb-tail" aria-hidden="true" />

      <button
        ref={stopRef}
        type="button"
        className="pb-stop"
        aria-label={stopLabel}
        aria-hidden={!bud}
        tabIndex={bud ? 0 : -1}
        onClick={() => cancel(true)}
      >
        <X size={18} strokeWidth={2.3} />
      </button>

      <span
        className={"pb-hint" + (hintOpen ? " is-open" : "")}
        aria-hidden="true"
      >
        {unavailableHint}
      </span>

      <span className="pb-sr" role="status" aria-live="polite">
        {status}
      </span>

      <style>{PB_CSS}</style>
    </span>
  );
}

const PB_CSS = `
.pb {
  --pb-h: 46px;
  --pb-s: 46px;
  --pb-gap: 8px;
  --pb-mw: 100%;
  --pb-p: 0;
  --pb-ink: #11140d;
  --pb-paper: #fffdf7;
  --pb-fill: #d4d4d0;
  position: relative;
  display: inline-flex;
  align-items: center;
  height: var(--pb-h);
  vertical-align: middle;
  font-family: inherit;
  line-height: 1;
  -webkit-tap-highlight-color: transparent;
}
.pb, .pb *, .pb *::before, .pb *::after { box-sizing: border-box; }
.pb-defs { position: absolute; width: 0; height: 0; overflow: hidden; pointer-events: none; }
.pb-shapes {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}
.pb-shape { position: absolute; top: 0; height: 100%; background: var(--pb-paper); border-radius: 999px; }
.pb-shape-pill { left: 0; width: var(--pb-mw); }
.pb-shape-stop { right: 0; width: var(--pb-s); }
.pb-fill {
  position: absolute;
  left: 0;
  top: 0;
  height: 100%;
  width: var(--pb-mw);
  z-index: 1;
  border-radius: 999px;
  overflow: hidden;
  pointer-events: none;
  opacity: 0;
  transition: opacity 320ms ease;
}
.pb[data-phase="running"] .pb-fill { opacity: 1; transition-duration: 120ms; }
.pb[data-phase="done"] .pb-fill { opacity: 0; transition-duration: 240ms; }
.pb-fill-bar {
  display: block;
  height: 100%;
  width: calc(var(--pb-p) * 100%);
  border-radius: 999px;
  background: linear-gradient(90deg, #cdcdc9 0%, var(--pb-fill) 65%, #dcdcd8 100%);
}
.pb-main {
  position: relative;
  z-index: 2;
  display: inline-grid;
  place-items: center;
  height: 100%;
  margin: 0;
  padding: 0 21px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--pb-ink);
  font: inherit;
  font-size: 15.5px;
  font-weight: 560;
  letter-spacing: 0.01em;
  cursor: pointer;
  -webkit-appearance: none;
  appearance: none;
}
.pb-main:focus-visible { outline: 2px solid var(--pb-ink); outline-offset: 4px; }
.pb[data-unavailable="1"] .pb-main { cursor: pointer; }
.pb-main > .pb-label {
  grid-area: 1 / 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  white-space: nowrap;
  transition: opacity 240ms cubic-bezier(0.22, 1, 0.36, 1), transform 300ms cubic-bezier(0.22, 1, 0.36, 1), filter 240ms ease;
}
.pb-label svg { flex: none; }
.pb-label-idle { opacity: 1; }
.pb-label-busy, .pb-label-done { opacity: 0; transform: scale(0.96); filter: blur(3px); }
.pb[data-phase="running"] .pb-label-idle,
.pb[data-phase="done"] .pb-label-idle { opacity: 0; transform: scale(0.96); filter: blur(3px); }
.pb[data-phase="running"] .pb-label-busy { opacity: 1; transform: none; filter: blur(0); transition-delay: 90ms; }
.pb[data-phase="done"] .pb-label-done { opacity: 1; transform: none; filter: blur(0); transition-delay: 80ms; }
.pb-tail {
  display: block;
  width: 0;
  height: 1px;
  transition: width 430ms cubic-bezier(0.55, 0, 0.3, 1);
}
.pb[data-bud="1"] .pb-tail {
  width: calc(var(--pb-gap) + var(--pb-s));
  transition-timing-function: cubic-bezier(0.3, 1.3, 0.5, 1);
}
.pb-stop {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 3;
  display: grid;
  place-items: center;
  width: var(--pb-s);
  height: var(--pb-s);
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--pb-ink);
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transition: opacity 140ms ease;
  -webkit-appearance: none;
  appearance: none;
}
.pb[data-bud="1"] .pb-stop {
  opacity: 1;
  pointer-events: auto;
  transition: opacity 220ms ease 150ms;
}
.pb-stop:hover { color: #000; }
.pb-stop:active svg { transform: scale(0.86); }
.pb-stop svg { transition: transform 160ms ease; }
.pb-stop:focus-visible { outline: 2px solid var(--pb-ink); outline-offset: 3px; }
.pb-hint {
  position: absolute;
  left: 50%;
  top: calc(100% + 10px);
  z-index: 6;
  padding: 7px 13px;
  border-radius: 999px;
  background: var(--pb-ink);
  color: #f5f6f0;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.3;
  letter-spacing: 0.01em;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transform: translate(-50%, -5px) scale(0.96);
  transform-origin: 50% 0;
  transition: opacity 220ms ease, transform 320ms cubic-bezier(0.16, 1, 0.3, 1);
}
.pb-hint.is-open { opacity: 1; transform: translate(-50%, 0) scale(1); }
.pb-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
@media (prefers-reduced-motion: reduce) {
  .pb-tail, .pb-label, .pb-fill, .pb-fill-bar, .pb-hint, .pb-stop { transition-duration: 1ms !important; transition-delay: 0s !important; }
}
`;

export default ProgressButton;

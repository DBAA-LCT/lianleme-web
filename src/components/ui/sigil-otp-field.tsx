"use client";
/**
 * Sigil — Animated OTP Input (Verification Code), a free piece by Code and Chill.
 * Full version: SMS fill, resend timer and error recovery: https://codeandchill.store/components/sigil?utm_source=21st&utm_medium=code
 *
 * Adapted for 你练了么: the real backend verifier can be injected through
 * `verify`, copy is localisable, and the code is checked against `demoCode`
 * only when no verifier is given.
 */

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ClipboardEvent,
  FormEvent,
  KeyboardEvent,
  ReactNode,
} from "react";
import { RotateCcw } from "lucide-react";

/* Sigil: a one-time-code field that seals itself.
   One phase drives the whole look (data-state on the sheet):
     idle → filling → checking → ok   (a wrong code goes to error, then back to filling) */

type Phase = "idle" | "filling" | "checking" | "ok" | "error";
export type SigilTheme = "dark" | "light";

export interface SigilOtpFieldProps {
  /** Number of digits. */
  length?: 4 | 6;
  /** The locally checked code (demo/fallback). Ignored when `verify` is provided. */
  demoCode?: string;
  /** Where the code was "sent", shown in the default subtitle. */
  destination?: string;
  theme?: SigilTheme;
  /** How long the local demo round trip takes, in ms. */
  checkMs?: number;
  /** Real verifier. Return true on success, false for the default error, or an error message. */
  verify?: (code: string) => boolean | string | Promise<boolean | string>;
  /** Accessible label for the whole sheet. */
  ariaLabel?: string;
  title?: ReactNode;
  okTitle?: ReactNode;
  subtitle?: ReactNode;
  okSubtitle?: ReactNode;
  /** Line under the cells while idle. */
  helper?: ReactNode;
  /** Fallback error copy when the verifier returns false. */
  errorMessage?: string;
  againLabel?: string;
  onVerified?: (code: string) => void;
  className?: string;
}

interface DigitAnim {
  i: number;
  prev: string;
  next: string;
  delay: number;
}

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const DEFAULT_ERROR = "验证码错误，请检查后重试。";

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

export default function SigilOtpField({
  length = 4,
  demoCode = "4190",
  destination,
  theme = "light",
  checkMs = 1500,
  verify,
  ariaLabel = "验证码",
  title = "输入验证码",
  okTitle = "验证成功",
  subtitle,
  okSubtitle = "验证成功。",
  helper,
  errorMessage = DEFAULT_ERROR,
  againLabel = "重新输入",
  onVerified,
  className = "",
}: SigilOtpFieldProps) {
  const n = length;
  const expected = useMemo(
    () => demoCode.replace(/\D/g, "").slice(0, n).padEnd(n, "0"),
    [demoCode, n],
  );
  const uid = useId();
  const reduced = usePrefersReducedMotion();

  const [vals, setVals] = useState<string[]>(() =>
    Array.from({ length: n }, () => ""),
  );
  const [phase, setPhaseState] = useState<Phase>("idle");
  const [focused, setFocused] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [errorText, setErrorText] = useState("");

  const valsRef = useRef(vals);
  const phaseRef = useRef<Phase>("idle");
  const pending = useRef<DigitAnim[]>([]);
  const running = useRef<Animation[]>([]);
  const timers = useRef<number[]>([]);
  const redirecting = useRef(false);
  const runId = useRef(0);

  const rowRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const cellRefs = useRef<(HTMLLabelElement | null)[]>([]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const winRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const digitRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const flashRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const sparkRefs = useRef<(SVGSVGElement | null)[]>([]);
  const arcRefs = useRef<(SVGRectElement | null)[]>([]);
  const sealSvgRef = useRef<SVGSVGElement>(null);
  const sealRingRef = useRef<SVGRectElement>(null);
  const sealCheckRef = useRef<SVGPathElement>(null);
  const sealPulseRef = useRef<HTMLSpanElement>(null);
  const againRef = useRef<HTMLButtonElement>(null);

  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  }, []);

  const clearTimers = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }, []);

  const play = useCallback(
    (
      el: Element | null,
      frames: Keyframe[],
      opts: KeyframeAnimationOptions,
    ) => {
      if (!el) return null;
      const a = el.animate(frames, opts);
      running.current.push(a);
      return a;
    },
    [],
  );

  const say = useCallback((msg: string) => {
    setStatus("");
    requestAnimationFrame(() => setStatus(msg));
  }, []);

  /* ---------- the value ---------- */

  const commit = useCallback((next: string[], anims: DigitAnim[]) => {
    valsRef.current = next;
    pending.current.push(...anims);
    setVals(next);
  }, []);

  const firstEmpty = () => {
    const i = valsRef.current.findIndex((v) => !v);
    return i === -1 ? n - 1 : i;
  };

  const focusCell = useCallback(
    (i: number) => {
      const el = inputRefs.current[Math.max(0, Math.min(n - 1, i))];
      if (!el) return;
      el.focus({ preventScroll: true });
      el.select();
    },
    [n],
  );

  /* Digit animations run after React has written the new glyph. */
  useLayoutEffect(() => {
    const list = pending.current;
    pending.current = [];
    if (reduced) return;
    for (const { i, prev, next, delay } of list) {
      const win = winRefs.current[i];
      const digit = digitRefs.current[i];
      if (prev && win && digit) {
        // the outgoing glyph drops out on its own throwaway node
        const ghost = digit.cloneNode(false) as HTMLSpanElement;
        ghost.textContent = prev;
        ghost.setAttribute("data-ghost", "");
        win.appendChild(ghost);
        const out = ghost.animate(
          [
            { transform: "translateY(0)", opacity: 1 },
            { transform: "translateY(26%)", opacity: 0 },
          ],
          {
            duration: 280,
            delay,
            easing: "cubic-bezier(0.4, 0, 1, 1)",
            fill: "backwards",
          },
        );
        const drop = () => ghost.remove();
        out.finished.then(drop, drop);
      }
      if (!next) continue;
      // the glyph drops in from the top and settles, no overshoot
      play(
        digit,
        [
          { transform: "translateY(-30%)", opacity: 0 },
          { transform: "translateY(0)", opacity: 1 },
        ],
        { duration: 440, delay, easing: EASE, fill: "backwards" },
      );
      // the charge runs once round the border
      play(
        arcRefs.current[i],
        [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
        { duration: 720, delay, easing: "cubic-bezier(0.35, 0, 0.15, 1)" },
      );
      play(
        sparkRefs.current[i],
        [
          { opacity: 0, offset: 0 },
          { opacity: 1, offset: 0.12 },
          { opacity: 1, offset: 0.72 },
          { opacity: 0, offset: 1 },
        ],
        { duration: 760, delay, easing: "linear" },
      );
      // and leaves a soft afterglow
      play(
        flashRefs.current[i],
        [
          { transform: "scale(0.92)", opacity: 0 },
          { transform: "scale(1.02)", opacity: 0.7, offset: 0.5 },
          { transform: "scale(1.16)", opacity: 0 },
        ],
        { duration: 900, delay: delay + 120, easing: EASE },
      );
    }
  }, [vals, reduced, play]);

  /* ---------- the ring that travels between cells ---------- */

  const placeCursor = useCallback(
    (i: number, glide: boolean) => {
      const cur = cursorRef.current;
      const cell = cellRefs.current[i];
      if (!cur || !cell || !cell.offsetWidth) return;
      cur.style.width = `${cell.offsetWidth}px`;
      cur.style.height = `${cell.offsetHeight}px`;
      const to = `translate3d(${cell.offsetLeft}px, ${cell.offsetTop}px, 0)`;
      if (glide) {
        cur.style.transform = to;
      } else {
        cur.style.transition = "none";
        cur.style.transform = to;
        void cur.offsetWidth;
        cur.style.transition = "";
      }
      cur.setAttribute("data-moving", "");
      window.setTimeout(
        () => cur.removeAttribute("data-moving"),
        glide && !reduced ? 420 : 0,
      );
    },
    [reduced],
  );

  useEffect(() => {
    if (focused === null) return;
    const onResize = () => placeCursor(focused, false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [focused, placeCursor]);

  /* ---------- verify ---------- */

  const check = useCallback(
    async (entered: string) => {
      const run = ++runId.current;
      setPhase("checking");
      setErrorText("");
      say("正在校验验证码。");
      let result: boolean | string;
      try {
        const pendingVerify: Promise<boolean | string> = verify
          ? Promise.resolve(verify(entered))
          : new Promise<boolean | string>((resolve) =>
              later(() => resolve(entered === expected), checkMs),
            );
        const [value] = await Promise.all([
          pendingVerify,
          new Promise<void>((resolve) => later(resolve, reduced ? 260 : 760)),
        ]);
        result = value;
      } catch {
        result = false;
      }
      if (run !== runId.current) return;
      if (result === true) {
        setPhase("ok");
        say("验证成功。");
        onVerified?.(entered);
      } else {
        const message =
          typeof result === "string" && result ? result : errorMessage;
        setErrorText(message);
        setPhase("error");
        say(message);
      }
    },
    [
      checkMs,
      errorMessage,
      expected,
      later,
      onVerified,
      reduced,
      say,
      setPhase,
      verify,
    ],
  );

  const maybeSubmit = useCallback(() => {
    // a short settle so the last digit lands before the row is taken away
    later(
      () => {
        const p = phaseRef.current;
        if (
          valsRef.current.every(Boolean) &&
          p !== "checking" &&
          p !== "ok" &&
          p !== "error"
        )
          void check(valsRef.current.join(""));
      },
      reduced ? 0 : 320,
    );
  }, [check, later, reduced]);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const p = phaseRef.current;
    if (p === "checking" || p === "ok") return;
    if (!valsRef.current.every(Boolean)) {
      focusCell(firstEmpty());
      return;
    }
    void check(valsRef.current.join(""));
  };

  /* After an outcome, focus follows it. */
  useEffect(() => {
    if (phase === "ok") againRef.current?.focus({ preventScroll: true });
    if (phase === "error") focusCell(0);
  }, [phase, focusCell]);

  /* The seal: the cells fly together and fuse into one verified mark. */
  useEffect(() => {
    if (phase !== "ok" || reduced) return;
    const row = rowRef.current;
    if (!row) return;
    const box = row.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    const mid = (n - 1) / 2;
    cellRefs.current.slice(0, n).forEach((cell, i) => {
      if (!cell) return;
      const r = cell.getBoundingClientRect();
      play(
        cell,
        [
          { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
          {
            transform: `translate3d(${cx - (r.left + r.width / 2)}px, ${cy - (r.top + r.height / 2)}px, 0) scale(0.34)`,
            opacity: 0,
          },
        ],
        {
          duration: 640,
          delay: (mid - Math.abs(i - mid)) * 70,
          easing: "cubic-bezier(0.7, 0, 0.3, 1)",
          fill: "forwards",
        },
      );
    });
    play(
      sealSvgRef.current,
      [
        { transform: "scale(0.4)", opacity: 0 },
        { transform: "scale(1)", opacity: 1 },
      ],
      { duration: 720, delay: 460, easing: EASE, fill: "both" },
    );
    play(
      sealRingRef.current,
      [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
      {
        duration: 700,
        delay: 520,
        easing: "cubic-bezier(0.65, 0, 0.35, 1)",
        fill: "both",
      },
    );
    play(
      sealCheckRef.current,
      [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
      { duration: 420, delay: 1060, easing: EASE, fill: "both" },
    );
    play(
      sealPulseRef.current,
      [
        { transform: "scale(0.86)", opacity: 0.8 },
        { transform: "scale(2.1)", opacity: 0 },
      ],
      { duration: 1250, delay: 1120, easing: EASE },
    );
  }, [phase, reduced, n, play]);

  /* ---------- reset ---------- */

  const reset = useCallback(
    (refocus: boolean) => {
      runId.current += 1;
      clearTimers();
      running.current.forEach((a) => a.cancel());
      running.current = [];
      pending.current = [];
      const empty = Array.from({ length: n }, () => "");
      valsRef.current = empty;
      setVals(empty);
      setErrorText("");
      setPhase("idle");
      setStatus("");
      if (refocus) requestAnimationFrame(() => focusCell(0));
    },
    [clearTimers, focusCell, n, setPhase],
  );

  useEffect(() => {
    reset(false);
  }, [n, expected, reset]);

  useEffect(
    () => () => {
      runId.current += 1;
      timers.current.forEach((t) => window.clearTimeout(t));
      running.current.forEach((a) => a.cancel());
    },
    [],
  );

  /* ---------- typing ---------- */

  /* Typing over a wrong code starts again from an empty row. */
  const leaveError = () => {
    if (phaseRef.current !== "error") return false;
    const empty = Array.from({ length: n }, () => "");
    // Clear the DOM inputs right away: the next keystroke can land before
    // React re-renders, and a stale digit would otherwise be prepended to it.
    inputRefs.current.forEach((el) => {
      if (el) el.value = "";
    });
    commit(empty, []);
    setErrorText("");
    setPhase("filling");
    return true;
  };

  const distribute = (str: string, from: number) => {
    const chars = str.slice(0, n).split("");
    const start = chars.length >= n ? 0 : from;
    const next = [...valsRef.current];
    const anims: DigitAnim[] = [];
    let i = start;
    for (const ch of chars) {
      if (i >= n) break;
      anims.push({ i, prev: next[i], next: ch, delay: (i - start) * 62 });
      next[i] = ch;
      i += 1;
    }
    commit(next, anims);
    setPhase("filling");
    focusCell(Math.min(i, n - 1));
    maybeSubmit();
  };

  const onChange = (i: number, raw: string) => {
    const stale = phaseRef.current === "error" ? valsRef.current[i] : "";
    const wasError = leaveError();
    let typed = raw.replace(/\D/g, "");
    if (wasError && stale && typed.length > stale.length) {
      // The browser kept the wrong digit in the field and inserted the new
      // one before or after it; drop it so the retry starts from a clean row.
      if (typed.startsWith(stale)) typed = typed.slice(stale.length);
      else if (typed.endsWith(stale))
        typed = typed.slice(0, typed.length - stale.length);
      else typed = typed.replace(stale, "");
    }
    const old = wasError ? "" : valsRef.current[i];
    if (!typed) {
      if (old)
        commit(
          valsRef.current.map((v, k) => (k === i ? "" : v)),
          [{ i, prev: old, next: "", delay: 0 }],
        );
      return;
    }
    let ch = typed;
    if (old && typed.length === old.length + 1)
      ch = typed.startsWith(old) ? typed.slice(old.length) : typed.slice(0, 1);
    if (ch.length > 1) {
      distribute(ch, wasError ? 0 : i);
      return;
    }
    const at = wasError ? 0 : i;
    const next = valsRef.current.map((v, k) => (k === at ? ch : v));
    commit(next, [{ i: at, prev: wasError ? "" : old, next: ch, delay: 0 }]);
    setPhase("filling");
    if (at < n - 1) {
      // move on to the next empty cell, or the next cell when the row is full
      const after = next.findIndex((v, k) => k > at && !v);
      const before = next.findIndex((v) => !v);
      focusCell(after !== -1 ? after : before !== -1 ? before : at + 1);
    }
    maybeSubmit();
  };

  const clearAt = (i: number) => {
    const old = valsRef.current[i];
    if (!old) return;
    commit(
      valsRef.current.map((v, k) => (k === i ? "" : v)),
      [{ i, prev: old, next: "", delay: 0 }],
    );
  };

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case "Backspace":
        e.preventDefault();
        if (leaveError()) {
          focusCell(0);
          return;
        }
        if (valsRef.current[i]) clearAt(i);
        else if (i > 0) {
          clearAt(i - 1);
          focusCell(i - 1);
        }
        setPhase("filling");
        break;
      case "Delete":
        e.preventDefault();
        if (leaveError()) {
          focusCell(0);
          return;
        }
        clearAt(i);
        break;
      case "ArrowLeft":
        e.preventDefault();
        focusCell(i - 1);
        break;
      case "ArrowRight":
        e.preventDefault();
        focusCell(i + 1);
        break;
      case "Home":
        e.preventDefault();
        focusCell(0);
        break;
      case "End":
        e.preventDefault();
        focusCell(firstEmpty());
        break;
      default:
        break;
    }
  };

  const onPaste = (i: number, e: ClipboardEvent<HTMLInputElement>) => {
    const only = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!only) return;
    e.preventDefault();
    const wasError = leaveError();
    distribute(only, wasError ? 0 : i);
  };

  /* Clicking into the middle of a half-typed code lands where the next digit goes. */
  const onFocus = (i: number) => {
    inputRefs.current[i]?.select();
    const target = firstEmpty();
    let landed = i;
    if (!redirecting.current && !valsRef.current.every(Boolean) && i > target) {
      redirecting.current = true;
      focusCell(target);
      requestAnimationFrame(() => {
        redirecting.current = false;
      });
      landed = target;
    }
    placeCursor(landed, focused !== null);
    setFocused(landed);
  };

  const onBlur = () => {
    window.setTimeout(() => {
      if (!rowRef.current?.contains(document.activeElement)) setFocused(null);
    }, 0);
  };

  useEffect(() => {
    const onEsc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && phaseRef.current === "ok") reset(true);
    };
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, [reset]);

  const busy = phase === "checking" || phase === "ok";
  const titleId = `${uid}-title`;
  const helpId = `${uid}-help`;
  const errId = `${uid}-err`;

  return (
    <section
      className={`sg sg-sheet relative w-full max-w-[420px] ${className}`}
      data-theme={theme}
      data-state={phase}
      data-reduced={reduced ? "" : undefined}
      aria-label={ariaLabel}
    >
      <style>{CSS}</style>
      <span className="sg-grabber" aria-hidden="true" />
      <span className="sg-flood" aria-hidden="true" />

      <form className="sg-form" onSubmit={onSubmit} noValidate>
        <h2 className="sg-title" id={titleId}>
          <span className="sg-swap sg-swap--idle" aria-hidden={phase === "ok"}>
            {title}
          </span>
          <span className="sg-swap sg-swap--ok" aria-hidden={phase !== "ok"}>
            {okTitle}
          </span>
        </h2>
        <p className="sg-sub">
          <span className="sg-swap sg-swap--idle" aria-hidden={phase === "ok"}>
            {subtitle ?? (
              <>
                {destination ? (
                  <>
                    输入发送至 <b>{destination}</b> 的 {n} 位验证码。
                  </>
                ) : (
                  <>输入 {n} 位验证码。</>
                )}
              </>
            )}
          </span>
          <span className="sg-swap sg-swap--ok" aria-hidden={phase !== "ok"}>
            {okSubtitle}
          </span>
        </p>

        <div className="sg-wrap">
          <div
            ref={rowRef}
            className="sg-row"
            role="group"
            aria-labelledby={titleId}
            aria-describedby={`${helpId} ${errId}`}
          >
            <span
              ref={cursorRef}
              className="sg-cursor"
              data-on={focused !== null && !busy ? "" : undefined}
              data-digit={focused !== null && vals[focused] ? "" : undefined}
              aria-hidden="true"
            />
            {vals.map((v, i) => (
              <label
                key={i}
                ref={(el) => {
                  cellRefs.current[i] = el;
                }}
                className="sg-cell"
                data-filled={v ? "" : undefined}
              >
                <span className="sr-only">
                  第 {i + 1} 位，共 {n} 位
                </span>
                <input
                  ref={(el) => {
                    inputRefs.current[i] = el;
                  }}
                  className="sg-input"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={n}
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  enterKeyHint="done"
                  value={v}
                  disabled={busy}
                  aria-invalid={phase === "error" ? true : undefined}
                  aria-label={`第 ${i + 1} 位`}
                  onChange={(e) => onChange(i, e.target.value)}
                  onKeyDown={(e) => onKeyDown(i, e)}
                  onPaste={(e) => onPaste(i, e)}
                  onFocus={() => onFocus(i)}
                  onBlur={onBlur}
                />
                <span
                  ref={(el) => {
                    winRefs.current[i] = el;
                  }}
                  className="sg-win"
                  aria-hidden="true"
                >
                  <span
                    ref={(el) => {
                      digitRefs.current[i] = el;
                    }}
                    className="sg-digit"
                  >
                    {v}
                  </span>
                </span>
                <span
                  ref={(el) => {
                    flashRefs.current[i] = el;
                  }}
                  className="sg-flash"
                  aria-hidden="true"
                />
                <svg
                  ref={(el) => {
                    sparkRefs.current[i] = el;
                  }}
                  className="sg-spark"
                  viewBox="0 0 60 70"
                  aria-hidden="true"
                  focusable="false"
                >
                  <rect
                    ref={(el) => {
                      arcRefs.current[i] = el;
                    }}
                    className="sg-arc"
                    x="0.9"
                    y="0.9"
                    width="58.2"
                    height="68.2"
                    rx="15.4"
                    pathLength={1}
                    strokeLinecap="round"
                  />
                </svg>
              </label>
            ))}
          </div>

          <span className="sg-scan" aria-hidden="true" />

          <div className="sg-seal" aria-hidden="true">
            <span ref={sealPulseRef} className="sg-pulse" />
            <svg
              ref={sealSvgRef}
              className="sg-seal-svg"
              viewBox="0 0 64 64"
              fill="none"
              focusable="false"
            >
              <rect
                className="sg-plate"
                x="5"
                y="5"
                width="54"
                height="54"
                rx="18"
              />
              <rect
                ref={sealRingRef}
                className="sg-ring"
                x="5"
                y="5"
                width="54"
                height="54"
                rx="18"
                pathLength={1}
                strokeLinecap="round"
              />
              <path
                ref={sealCheckRef}
                className="sg-check"
                d="M20 33 L28.5 41.5 L45 23.5"
                pathLength={1}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        <p className="sg-err" id={errId} role="alert">
          {phase === "error" ? errorText : ""}
        </p>

        <div className="sg-actions">
          <p className="sg-help" id={helpId} aria-hidden={phase === "ok"}>
            {helper !== undefined ? (
              helper
            ) : demoCode ? (
              <span>
                演示验证码 <b>{expected}</b>，可直接输入或粘贴。
              </span>
            ) : null}
          </p>
          <div className="sg-done" inert={phase !== "ok"}>
            <button
              ref={againRef}
              type="button"
              className="sg-again"
              onClick={() => reset(true)}
            >
              <RotateCcw
                className="size-3.5"
                aria-hidden="true"
                strokeWidth={2.4}
              />
              {againLabel}
            </button>
          </div>
        </div>

        <button type="submit" className="sr-only" disabled={busy}>
          验证验证码
        </button>
      </form>

      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>
    </section>
  );
}

const CSS = `
.sg[data-theme="dark"] {
  --sg-card: #141828; --sg-card-2: #0e1120; --sg-sunk: rgba(255,255,255,.035);
  --sg-text: #edf0fb; --sg-muted: rgba(237,240,251,.62); --sg-strong: rgba(237,240,251,.88);
  --sg-line: rgba(237,240,251,.10); --sg-grab: rgba(237,240,251,.16);
  --sg-accent: #8b5cf6; --sg-lift: #b493ff; --sg-glow: rgba(139,92,246,.42);
  --sg-fill-bg: rgba(139,92,246,.07); --sg-fill-line: rgba(139,92,246,.42);
  --sg-ok: #1fe0c8; --sg-ok-glow: rgba(31,224,200,.34); --sg-ok-wash: rgba(31,224,200,.10);
  --sg-bad: #ff4d6d; --sg-bad-bg: rgba(255,77,109,.08); --sg-bad-text: #ff8ea1; --sg-bad-digit: #ffc2cd;
  --sg-plate: rgba(10,20,30,.86); --sg-tick: #ffffff; --sg-cta-text: #04211d;
  --sg-chip: rgba(237,240,251,.06);
  --sg-shadow: inset 0 1px 0 rgba(255,255,255,.07), 0 40px 80px -30px rgba(0,0,0,.9), 0 0 0 1px rgba(255,255,255,.045);
  color-scheme: dark;
}
.sg[data-theme="light"] {
  --sg-card: #ffffff; --sg-card-2: #f7f6fd; --sg-sunk: rgba(20,22,42,.035);
  --sg-text: #14162a; --sg-muted: rgba(20,22,42,.64); --sg-strong: rgba(20,22,42,.9);
  --sg-line: rgba(20,22,42,.12); --sg-grab: rgba(20,22,42,.14);
  --sg-accent: #7c4dea; --sg-lift: #8b5cf6; --sg-glow: rgba(139,92,246,.26);
  --sg-fill-bg: rgba(124,77,234,.06); --sg-fill-line: rgba(124,77,234,.45);
  --sg-ok: #10b3a0; --sg-ok-glow: rgba(16,179,160,.22); --sg-ok-wash: rgba(16,179,160,.08);
  --sg-bad: #e0385a; --sg-bad-bg: rgba(224,56,90,.06); --sg-bad-text: #c0213f; --sg-bad-digit: #c0213f;
  --sg-plate: #ffffff; --sg-tick: #0b8e7f; --sg-cta-text: #03241f;
  --sg-chip: rgba(20,22,42,.05);
  --sg-shadow: inset 0 1px 0 #ffffff, 0 34px 70px -34px rgba(48,32,110,.35), 0 0 0 1px rgba(20,22,42,.07);
  color-scheme: light;
}
.sg {
  --sg-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --sg-display: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;
  padding: 20px 22px 22px; border-radius: 30px; overflow: hidden;
  background: linear-gradient(168deg, var(--sg-card), var(--sg-card-2));
  box-shadow: var(--sg-shadow); color: var(--sg-text);
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  font-size: 16px; line-height: 1.5; -webkit-font-smoothing: antialiased;
}
.sg *, .sg *::before, .sg *::after { box-sizing: border-box; }
.sg-grabber { display: block; width: 42px; height: 4px; margin: 0 auto 22px; border-radius: 99px; background: var(--sg-grab); }
.sg-flood {
  position: absolute; inset: 0; z-index: 0; pointer-events: none; opacity: 0; transition: opacity .8s var(--sg-ease);
  background: radial-gradient(70% 44% at 50% 52%, var(--sg-ok-glow), transparent 72%), radial-gradient(120% 80% at 50% 50%, var(--sg-ok-wash), transparent 70%);
}
.sg[data-state="ok"] .sg-flood { opacity: 1; }
.sg-form { position: relative; z-index: 1; margin: 0; text-align: center; }
.sg-title, .sg-sub { position: relative; display: grid; }
.sg-swap { grid-area: 1 / 1; transition: opacity .5s var(--sg-ease), transform .5s var(--sg-ease); }
.sg-title { margin: 0 0 8px; font-family: var(--sg-display); font-size: 21px; font-weight: 600; letter-spacing: -.014em; line-height: 1.3; }
.sg-sub { margin: 0 0 26px; font-size: 14px; line-height: 1.55; color: var(--sg-muted); text-wrap: balance; }
.sg-sub b, .sg-help b { font-weight: 600; color: var(--sg-strong); }
.sg-swap--ok { opacity: 0; transform: translateY(6px); pointer-events: none; }
.sg[data-state="ok"] .sg-swap--idle { opacity: 0; transform: translateY(-6px); }
.sg[data-state="ok"] .sg-swap--ok { opacity: 1; transform: none; transition-delay: .14s; }

.sg-wrap { position: relative; isolation: isolate; }
.sg-row { position: relative; display: flex; justify-content: center; gap: clamp(7px, 2.4vw, 13px); }
.sg-cell {
  position: relative; flex: 1 1 0; min-width: 0; max-width: 70px; aspect-ratio: 60 / 70; border-radius: 18px;
  background: var(--sg-sunk); box-shadow: inset 0 0 0 1px var(--sg-line); cursor: text;
  transition: box-shadow .28s var(--sg-ease), background-color .28s var(--sg-ease);
}
.sg-cell[data-filled] { background: var(--sg-fill-bg); box-shadow: inset 0 0 0 1px var(--sg-fill-line); }
.sg-input {
  position: absolute; inset: 0; z-index: 3; width: 100%; height: 100%; padding: 0; border: 0; border-radius: inherit;
  background: transparent; font-family: var(--sg-display); font-size: clamp(22px, 6.8vw, 30px); font-weight: 600;
  color: transparent; caret-color: transparent; text-align: center; outline: none; -webkit-tap-highlight-color: transparent;
}
.sg-input::selection { background: transparent; }
.sg-input:disabled { cursor: default; }
/* once sealed the inputs leave the layout, so no browser autofill layer can sit over the seal */
.sg[data-state="ok"] .sg-input { display: none; }
.sg-win { position: absolute; inset: 0; z-index: 2; overflow: hidden; border-radius: inherit; }
.sg-digit {
  position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--sg-display);
  font-size: clamp(22px, 6.8vw, 30px); font-weight: 600; font-variant-numeric: tabular-nums; line-height: 1;
  color: var(--sg-text); transition: color .3s var(--sg-ease);
}
.sg-flash {
  position: absolute; inset: -6%; z-index: 1; pointer-events: none; border-radius: 21px; opacity: 0;
  background: radial-gradient(58% 58% at 50% 50%, var(--sg-glow), transparent 70%);
}
.sg-spark { position: absolute; inset: 0; z-index: 3; width: 100%; height: 100%; overflow: visible; pointer-events: none; opacity: 0; }
.sg-arc { fill: none; stroke: var(--sg-lift); stroke-width: 1.7; stroke-dasharray: .13 .87; stroke-dashoffset: 1; filter: drop-shadow(0 0 4px var(--sg-accent)); }

.sg-cursor {
  position: absolute; left: 0; top: 0; z-index: 4; pointer-events: none; border-radius: 18px; opacity: 0;
  background: var(--sg-fill-bg); box-shadow: inset 0 0 0 1.5px var(--sg-accent), 0 0 0 4px rgba(139,92,246,.14);
  transition: opacity .22s linear, transform .42s var(--sg-ease);
}
.sg-cursor[data-on] { opacity: 1; }
.sg-cursor::before {
  content: ""; position: absolute; inset: -16%; border-radius: 25px;
  background: radial-gradient(60% 60% at 50% 50%, var(--sg-glow), transparent 72%);
}
.sg-cursor::after {
  content: ""; position: absolute; left: 50%; top: 30%; width: 2px; height: 40%; margin-left: -1px; border-radius: 2px;
  background: var(--sg-lift); animation: sg-blink 1.1s steps(1, end) infinite;
}
.sg-cursor[data-moving]::after, .sg-cursor[data-digit]::after { opacity: 0; animation: none; }
@keyframes sg-blink { 0%, 55% { opacity: 1 } 56%, 100% { opacity: 0 } }

.sg-scan {
  position: absolute; inset: -8px -12px; z-index: 4; pointer-events: none; opacity: 0; transform: translate3d(-100%, 0, 0);
  background: linear-gradient(100deg, transparent 34%, rgba(180,147,255,.2) 47%, rgba(180,147,255,.38) 50%, rgba(180,147,255,.2) 53%, transparent 66%);
  -webkit-mask-image: linear-gradient(180deg, transparent, #000 22%, #000 78%, transparent);
  mask-image: linear-gradient(180deg, transparent, #000 22%, #000 78%, transparent);
}
.sg[data-state="checking"] .sg-scan { opacity: 1; animation: sg-sweep .75s cubic-bezier(.5, 0, .5, 1) 2; }
@keyframes sg-sweep { from { transform: translate3d(-100%, 0, 0) } to { transform: translate3d(100%, 0, 0) } }
.sg[data-state="checking"] .sg-cell { background: var(--sg-fill-bg); box-shadow: inset 0 0 0 1px var(--sg-fill-line); }
.sg[data-state="checking"] .sg-digit { color: var(--sg-muted); }

.sg[data-state="error"] .sg-cell { background: var(--sg-bad-bg); box-shadow: inset 0 0 0 1.5px var(--sg-bad); }
.sg[data-state="error"] .sg-cursor { box-shadow: inset 0 0 0 1.5px var(--sg-bad), 0 0 0 4px rgba(255,77,109,.16); background: var(--sg-bad-bg); }
.sg[data-state="error"] .sg-cursor::before { background: radial-gradient(60% 60% at 50% 50%, rgba(255,77,109,.3), transparent 72%); }
.sg[data-state="error"] .sg-cursor::after { background: var(--sg-bad); }
.sg[data-state="error"] .sg-digit { color: var(--sg-bad-digit); }
.sg[data-state="error"] .sg-arc { stroke: var(--sg-bad); }
.sg-err {
  margin: 14px 0 0; min-height: 20px; font-size: 13px; font-weight: 500; line-height: 20px; color: var(--sg-bad-text);
  opacity: 0; transform: translateY(-4px); transition: opacity .35s var(--sg-ease), transform .35s var(--sg-ease);
}
.sg[data-state="error"] .sg-err { opacity: 1; transform: none; }

.sg-seal {
  position: absolute; inset: 0; z-index: 5; display: grid; place-items: center; visibility: hidden; opacity: 0;
  pointer-events: none; transition: opacity .2s linear, visibility 0s linear .2s;
}
.sg[data-state="ok"] .sg-seal { visibility: visible; opacity: 1; transition: opacity .2s linear, visibility 0s; }
.sg[data-state="ok"][data-reduced] .sg-row { opacity: 0; transition: opacity .3s linear; }
.sg-seal-svg { width: 62px; height: 62px; overflow: visible; filter: drop-shadow(0 6px 22px var(--sg-ok-glow)); }
.sg-plate { fill: var(--sg-plate); }
.sg-ring { fill: none; stroke: var(--sg-ok); stroke-width: 2.4; stroke-dasharray: 1; stroke-dashoffset: 1; }
.sg-check { fill: none; stroke: var(--sg-tick); stroke-width: 4.4; stroke-dasharray: 1; stroke-dashoffset: 1; }
.sg[data-reduced] .sg-ring, .sg[data-reduced] .sg-check { stroke-dashoffset: 0; }
.sg-pulse { position: absolute; inset: 0; margin: auto; width: 62px; height: 62px; border-radius: 20px; box-shadow: 0 0 0 1.5px var(--sg-ok); opacity: 0; }

.sg-actions { display: grid; margin-top: 16px; min-height: 44px; }
.sg-help, .sg-done {
  grid-area: 1 / 1; margin: 0; display: flex; align-items: center; justify-content: center; gap: 8px;
  transition: opacity .4s var(--sg-ease), transform .4s var(--sg-ease);
}
.sg-help { font-size: 13px; color: var(--sg-muted); }
.sg-help b { font-family: var(--sg-display); letter-spacing: .08em; padding: 2px 8px; border-radius: 8px; background: var(--sg-chip); }
.sg-done { opacity: 0; transform: translateY(8px); pointer-events: none; }
.sg[data-state="ok"] .sg-help { opacity: 0; transform: translateY(-8px); pointer-events: none; }
.sg[data-state="ok"] .sg-done { opacity: 1; transform: none; pointer-events: auto; transition-delay: 1.05s; }
.sg-again {
  display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 26px; border: 0; border-radius: 99px;
  background: linear-gradient(140deg, #4df0da, var(--sg-ok)); color: var(--sg-cta-text);
  font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; transition: filter .2s, transform .2s var(--sg-ease);
}
.sg-again:hover { filter: brightness(1.06); }
.sg-again:active { transform: scale(.97); }
.sg-again:focus-visible { outline: 2px solid var(--sg-ok); outline-offset: 3px; }
.sg .sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; border: 0; }

@media (prefers-reduced-motion: reduce) {
  .sg *, .sg *::before, .sg *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; }
  .sg .sg-swap, .sg .sg-flood, .sg .sg-err, .sg .sg-help, .sg .sg-done, .sg .sg-row { transition-duration: .2s !important; }
  .sg .sg-done { transition-delay: 0s !important; }
  .sg .sg-cursor::after { opacity: 1; animation: none; }
  .sg .sg-scan { display: none; }
}
`;

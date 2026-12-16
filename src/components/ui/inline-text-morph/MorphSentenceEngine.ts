// Framework-agnostic controller behind <MorphSentence />: a sentence whose key
// words live inside inline pill buttons. Pills cycle values; characters glide
// between layouts (grapheme LCS + FLIP), pill widths settle on a spring and the
// sticker icon swaps with a small cross-rotation. Two or more lines are stacked
// on a fixed-width design stage that scales to the container, like InlineTextMorph.

import { MotionRuntime } from "./motion-runtime";

export interface MorphSentenceItem {
  id: string;
  text: string;
  /** Key into the `icons` markup map. */
  icon: string;
  /** Resting rotation in degrees; defaults to 0. */
  angle?: number;
}

export interface MorphSentenceGroup {
  key: string;
  /** Spoken name, e.g. "客户端". Used in aria-labels. */
  label: string;
  index: number;
  items: MorphSentenceItem[];
}

export type MorphSentencePart =
  { kind: "text"; text: string } | { kind: "pill"; group: string };

export interface MorphSentenceModel {
  lines: MorphSentencePart[][];
  groups: Record<string, MorphSentenceGroup>;
}

export interface MorphSentenceOptions {
  model: MorphSentenceModel;
  /** SVG markup keyed by item.icon. */
  icons: Record<string, string>;
  /** Called with the pill's group key and a relative step (usually ±1). */
  onCycle: (group: string, step: number) => void;
  reducedMotion?: boolean;
}

export interface MorphSentenceUpdate {
  reducedMotion?: boolean;
}

export interface MorphSentenceInstance {
  readonly element: HTMLDivElement;
  setModel(model: MorphSentenceModel): void;
  update(options: MorphSentenceUpdate): void;
  destroy(): void;
}

const DESIGN_W = 760;
const ROW_H = 64;
const FONT_SIZE = 42;
const ICON_SIZE = 48;
const PAD_L = 6;
const PAD_R = 14;
const ICON_GAP = 4;
const FIXED_WIDTH = PAD_L + ICON_SIZE + ICON_GAP + PAD_R;
const TEXT_MS = 200;
const ICON_ENTER_MS = 300;
const ICON_EXIT_MS = 140;
const SPRING_K = 600;
const SPRING_C = 34;
const SPRING_M = 1;
const SPRING_SUBSTEPS = 4;
const MAX_DT = 1 / 30;
const EXIT_DISTANCE = 18;
const FONT_STACK =
  'Inter, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif';

type Ease = (x: number) => number;

function clamp01(value: number) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function easeOutCubic(t: number) {
  const p = 1 - clamp01(t);
  return 1 - p * p * p;
}

function cubicBezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const dx = sampleX(t) - x;
      if (Math.abs(dx) < 1e-6) break;
      const d = sampleDX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= dx / d;
    }
    t = clamp01(t);
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 20 && Math.abs(sampleX(t) - x) > 1e-6; i++) {
      if (sampleX(t) < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return sampleY(t);
  };
}

const easeText = cubicBezier(0.19, 1, 0.22, 1);

function matrixScale(transform: string) {
  if (!transform || transform === "none") return 1;
  const match = /^matrix\(([^)]+)\)$/.exec(transform.trim());
  if (match) {
    const parts = match[1]!.split(",").map(Number);
    if (
      parts.length >= 4 &&
      Number.isFinite(parts[0]) &&
      Number.isFinite(parts[1])
    ) {
      return Math.hypot(parts[0]!, parts[1]!) || 1;
    }
  }
  const match3d = /^matrix3d\(([^)]+)\)$/.exec(transform.trim());
  if (match3d) {
    const parts = match3d[1]!.split(",").map(Number);
    if (
      parts.length >= 16 &&
      Number.isFinite(parts[0]) &&
      Number.isFinite(parts[1])
    ) {
      return Math.hypot(parts[0]!, parts[1]!) || 1;
    }
  }
  return 1;
}

const SEGMENTER: Intl.Segmenter | null =
  typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

function splitGraphemes(value: string): string[] {
  if (SEGMENTER)
    return Array.from(SEGMENTER.segment(value), (part) => part.segment);
  return Array.from(value);
}

/**
 * Longest-common-subsequence pairing of two grapheme arrays.
 * Equal characters are kept; ties prefer the pairing with the smaller total
 * index distance so repeated characters pair up stably and one-to-one.
 */
function pairGraphemes(oldArr: string[], newArr: string[]) {
  const n = oldArr.length;
  const m = newArr.length;
  const length: Int16Array[] = [];
  const cost: Float64Array[] = [];
  for (let i = 0; i <= n; i++) {
    length.push(new Int16Array(m + 1));
    cost.push(new Float64Array(m + 1));
  }
  for (let i = 1; i <= n; i++) {
    const lenRow = length[i]!;
    const lenPrev = length[i - 1]!;
    const costRow = cost[i]!;
    const costPrev = cost[i - 1]!;
    for (let j = 1; j <= m; j++) {
      let bestLen = lenPrev[j]!;
      let bestCost = costPrev[j]!;
      if (
        lenRow[j - 1]! > bestLen ||
        (lenRow[j - 1]! === bestLen && costRow[j - 1]! < bestCost)
      ) {
        bestLen = lenRow[j - 1]!;
        bestCost = costRow[j - 1]!;
      }
      if (oldArr[i - 1] === newArr[j - 1]) {
        const candLen = lenPrev[j - 1]! + 1;
        const candCost = costPrev[j - 1]! + Math.abs(i - j);
        if (candLen > bestLen || (candLen === bestLen && candCost < bestCost)) {
          bestLen = candLen;
          bestCost = candCost;
        }
      }
      lenRow[j] = bestLen;
      costRow[j] = bestCost;
    }
  }
  const newToOld = new Map<number, number>();
  const oldToNew = new Map<number, number>();
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    if (
      oldArr[i - 1] === newArr[j - 1] &&
      length[i]![j] === length[i - 1]![j - 1]! + 1 &&
      cost[i]![j] === cost[i - 1]![j - 1]! + Math.abs(i - j)
    ) {
      newToOld.set(j - 1, i - 1);
      oldToNew.set(i - 1, j - 1);
      i--;
      j--;
    } else if (
      length[i - 1]![j]! > length[i]![j - 1]! ||
      (length[i - 1]![j]! === length[i]![j - 1]! &&
        cost[i - 1]![j]! <= cost[i]![j - 1]!)
    ) {
      i--;
    } else {
      j--;
    }
  }
  return { newToOld, oldToNew };
}

function buildCss(id: string) {
  const font = `${FONT_SIZE}px`;
  return `
#${id} {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: ${DESIGN_W} / ${ROW_H * 2};
  overflow: hidden;
  color: var(--mrf-ink, #1c2416);
  font-family: ${FONT_STACK};
  font-weight: 500;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  isolation: isolate;
}
#${id} *, #${id} *::before, #${id} *::after { box-sizing: border-box; }
#${id} .ms-stage {
  position: absolute;
  left: 50%;
  top: 50%;
  width: ${DESIGN_W}px;
  height: ${ROW_H * 2}px;
  margin-left: -${DESIGN_W / 2}px;
  margin-top: -${ROW_H}px;
  transform-origin: 50% 50%;
  will-change: transform;
}
#${id} .ms-lines { position: relative; z-index: 1; }
#${id} .ms-line {
  display: flex;
  align-items: center;
  justify-content: center;
  height: ${ROW_H}px;
  margin: 0;
  white-space: nowrap;
  font-size: ${font};
  line-height: ${ROW_H}px;
  color: inherit;
}
#${id} .ms-run {
  position: relative;
  display: inline-block;
  flex: none;
  height: ${ROW_H}px;
  line-height: ${ROW_H}px;
  font-size: ${font};
  font-weight: 500;
  letter-spacing: 0;
  white-space: pre;
  color: inherit;
}
#${id} .ms-ch {
  display: inline-block;
  height: ${ROW_H}px;
  line-height: ${ROW_H}px;
  vertical-align: top;
  white-space: pre;
  transform-origin: 50% 50%;
  will-change: transform, opacity;
}
#${id} .ms-pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  flex: none;
  height: ${ROW_H}px;
  margin: 0;
  padding: 0 ${PAD_R}px 0 ${PAD_L}px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  font-family: inherit;
  font-size: ${font};
  font-weight: 500;
  line-height: ${ROW_H}px;
  letter-spacing: 0;
  text-align: left;
  text-transform: none;
  vertical-align: top;
  overflow: visible;
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;
  outline: none;
  touch-action: manipulation;
  -webkit-user-select: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
#${id} .ms-pill::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 50px;
  margin-top: -25px;
  border-radius: 999px;
  background: rgba(255, 253, 247, 0.72);
  box-shadow: inset 0 0 0 1px rgba(17, 20, 13, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.75), 0 10px 22px -16px rgba(20, 30, 10, 0.5);
  transition: background-color 180ms ease, box-shadow 180ms ease;
}
#${id} .ms-pill:hover::before { background: rgba(255, 253, 247, 0.95); }
#${id} .ms-pill:active::before {
  background: #e8e5d8;
  box-shadow: inset 0 0 0 1px rgba(24, 24, 24, 0.06), 0 4px 10px -10px rgba(20, 30, 10, 0.4);
}
#${id} .ms-pill:focus-visible { outline: 2px solid var(--mrf-ink, #1c2416); outline-offset: 4px; }
#${id}[data-reduced="true"] .ms-pill::before { transition: none; }
#${id} .ms-pill-icon {
  position: relative;
  flex: none;
  width: ${ICON_SIZE}px;
  height: ${ICON_SIZE}px;
  margin-right: ${ICON_GAP}px;
  pointer-events: none;
}
#${id} .ms-layer {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  transform-origin: 50% 50%;
  will-change: transform, opacity;
  pointer-events: none;
  filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.14));
}
#${id} .ms-layer svg { display: block; width: ${ICON_SIZE}px; height: ${ICON_SIZE}px; overflow: visible; }
#${id} .ms-pill-text {
  position: relative;
  display: inline-block;
  flex: none;
  height: ${ROW_H}px;
  line-height: ${ROW_H}px;
  font-size: ${font};
  font-weight: 500;
  letter-spacing: 0;
  color: inherit;
  white-space: nowrap;
}
#${id} .ms-exits {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
}
#${id} .ms-ch.is-exit {
  position: absolute;
  left: 0;
  top: 0;
  height: ${ROW_H}px;
  font-size: ${font};
  font-weight: 500;
  line-height: ${ROW_H}px;
  letter-spacing: 0;
  white-space: pre;
  color: inherit;
  pointer-events: none;
}
#${id} .ms-ghost {
  position: absolute;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  height: ${ROW_H}px;
  white-space: nowrap;
  color: inherit;
  pointer-events: none;
  transform-origin: 50% 50%;
}
#${id} .ms-ghost .ms-pill { pointer-events: none; }
#${id} .ms-sr {
  position: absolute !important;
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
`;
}

interface TaskHandle {
  stop: (() => void) | null;
}

interface TextState {
  spans: HTMLSpanElement[];
  text: string;
  textTask: TaskHandle;
  exitEls: HTMLSpanElement[];
}

interface RunRec extends TextState {
  el: HTMLSpanElement;
}

interface IconLayer {
  el: HTMLSpanElement;
  item: MorphSentenceItem;
  angle: number;
  scale: number;
  opacity: number;
  mode: "settled" | "enter" | "exit";
  done: boolean;
  exitFrom?: { angle: number; scale: number; opacity: number };
  exitTo?: { angle: number; scale: number; opacity: number };
  startAt: number;
}

interface SpringState {
  x: number;
  v: number;
  target: number;
  last: number;
  started: boolean;
}

interface PillRec extends TextState {
  groupKey: string;
  group: MorphSentenceGroup;
  index: number;
  item: MorphSentenceItem;
  btn: HTMLButtonElement;
  iconEl: HTMLSpanElement;
  textEl: HTMLSpanElement;
  layers: IconLayer[];
  iconTask: TaskHandle;
  spring: SpringState | null;
  springTask: TaskHandle;
  width: number;
}

type LineSlot = { kind: "run"; rec: RunRec } | { kind: "pill"; rec: PillRec };

interface LineRec {
  el: HTMLDivElement;
  shape: string;
  slots: LineSlot[];
}

let instanceSeed = 0;

/**
 * Mount a morphing sentence into `container`. The caller owns the state: pills
 * only report cycles through `onCycle`, then the next `setModel` animates the
 * difference between the old and new sentence.
 */
export function mountMorphSentence(
  container: HTMLElement,
  initialOptions: MorphSentenceOptions,
): MorphSentenceInstance {
  if (!container || typeof container.appendChild !== "function") {
    throw new TypeError("MorphSentence needs a container element");
  }

  const uid = ++instanceSeed;
  const rootId = `ms-${uid}`;
  const options: { icons: Record<string, string>; reducedMotion?: boolean } = {
    icons: initialOptions.icons,
    reducedMotion: initialOptions.reducedMotion,
  };
  let model = initialOptions.model;

  const root = document.createElement("div");
  root.id = rootId;
  root.className = "ms-root";
  root.setAttribute("data-ms-root", "");
  const styleEl = document.createElement("style");
  styleEl.textContent = buildCss(rootId);
  root.appendChild(styleEl);

  const stage = document.createElement("div");
  stage.className = "ms-stage";
  const linesHost = document.createElement("div");
  linesHost.className = "ms-lines";
  const exitsHost = document.createElement("div");
  exitsHost.className = "ms-exits";
  exitsHost.setAttribute("aria-hidden", "true");
  stage.append(linesHost, exitsHost);

  const sentenceSr = document.createElement("p");
  sentenceSr.className = "ms-sr";
  const live = document.createElement("div");
  live.className = "ms-sr";
  live.setAttribute("role", "status");
  live.setAttribute("aria-live", "polite");
  root.append(stage, sentenceSr, live);

  const controller = new AbortController();
  const lineRecs: LineRec[] = [];
  const pills = new Map<string, PillRec>();
  const pendingDir = new Map<string, number>();
  const ghosts = new Set<HTMLDivElement>();
  const lineCount = () => Math.max(1, model.lines.length);

  let destroyed = false;
  let runtime: MotionRuntime | null = null;
  let stageScale = 1;
  let needsLayoutWidth = false;

  function isReduced() {
    if (typeof options.reducedMotion === "boolean")
      return options.reducedMotion;
    return !!runtime?.prefersReduced;
  }

  function layoutScale() {
    return stageScale > 0 && Number.isFinite(stageScale) ? stageScale : 1;
  }

  function stopTask(task: TaskHandle) {
    if (task.stop) {
      task.stop();
      task.stop = null;
    }
  }

  function stopSpring(rec: PillRec) {
    stopTask(rec.springTask);
    rec.spring = null;
  }

  function removeExitSpans(rec: TextState) {
    for (const el of rec.exitEls) el.remove();
    rec.exitEls = [];
  }

  function makeSpan(char: string) {
    const span = document.createElement("span");
    span.className = "ms-ch";
    span.setAttribute("aria-hidden", "true");
    span.textContent = char;
    return span;
  }

  function rebuildSpans(
    host: HTMLElement,
    rec: TextState,
    value: string,
  ): void {
    host.replaceChildren();
    rec.spans = splitGraphemes(value).map((char) => {
      const span = makeSpan(char);
      host.appendChild(span);
      return span;
    });
    rec.text = value;
  }

  /* ---------- layout ---------- */

  function resize() {
    if (destroyed) return;
    const rawW = root.clientWidth || container.clientWidth || 0;
    const effectiveW = rawW > 0 ? rawW : DESIGN_W;
    let scale = effectiveW / DESIGN_W;
    if (!Number.isFinite(scale) || scale <= 0) scale = 1;
    stageScale = scale;
    stage.style.transform = `scale(${scale})`;
    if (rawW > 0 && needsLayoutWidth) refreshWidths();
  }

  function measurePillWidth(rec: PillRec) {
    const textW = rec.textEl.getBoundingClientRect().width / layoutScale();
    return Number.isFinite(textW) && textW > 0 ? textW + FIXED_WIDTH : 0;
  }

  function settlePillWidth(rec: PillRec) {
    const target = measurePillWidth(rec);
    if (target > FIXED_WIDTH) {
      rec.width = target;
      rec.btn.style.width = `${target}px`;
    } else {
      needsLayoutWidth = true;
    }
  }

  function refreshWidths() {
    if (destroyed) return;
    if ((root.clientWidth || container.clientWidth || 0) <= 0) {
      needsLayoutWidth = true;
      return;
    }
    needsLayoutWidth = false;
    for (const rec of pills.values()) {
      if (rec.textTask.stop) continue;
      const target = measurePillWidth(rec);
      if (!(target > FIXED_WIDTH)) continue;
      if (rec.spring) rec.spring.target = target;
      else {
        rec.width = target;
        rec.btn.style.width = `${target}px`;
      }
    }
  }

  /* ---------- character morph ---------- */

  function morphText(
    host: HTMLElement,
    rec: TextState,
    newText: string,
    reduced: boolean,
  ): number {
    if (reduced) {
      stopTask(rec.textTask);
      removeExitSpans(rec);
      rebuildSpans(host, rec, newText);
      host.style.width = "";
      host.style.height = "";
      return host.getBoundingClientRect().width / layoutScale();
    }

    const oldSpans = rec.spans.slice();
    const oldArr = oldSpans.map((span) => span.textContent || "");
    const oldInfo = oldSpans.map((span) => {
      const rect = span.getBoundingClientRect();
      const computed = getComputedStyle(span);
      const opacity = Number.parseFloat(computed.opacity);
      return {
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
        scale: matrixScale(computed.transform),
        opacity: Number.isFinite(opacity) ? opacity : 1,
      };
    });
    type OldInfo = (typeof oldInfo)[number];
    const computedHost = getComputedStyle(host);
    const stageRect = stage.getBoundingClientRect();
    const scale = layoutScale();
    const hostRect = host.getBoundingClientRect();
    const oldW =
      Number.parseFloat(computedHost.width) || hostRect.width / scale || 0;
    const oldH =
      Number.parseFloat(computedHost.height) ||
      hostRect.height / scale ||
      ROW_H;

    stopTask(rec.textTask);
    removeExitSpans(rec);

    const newArr = splitGraphemes(newText);
    const { newToOld, oldToNew } = pairGraphemes(oldArr, newArr);
    const newSpans: HTMLSpanElement[] = new Array(newArr.length);
    const retained: {
      span: HTMLSpanElement;
      oldIndex: number;
      newIndex: number;
      info: OldInfo;
    }[] = [];
    const exiting: {
      el: HTMLSpanElement;
      info: OldInfo;
    }[] = [];

    for (let j = 0; j < newArr.length; j++) {
      const oldIndex = newToOld.get(j);
      if (oldIndex !== undefined) {
        const span = oldSpans[oldIndex]!;
        span.style.transform = "";
        span.style.opacity = "";
        newSpans[j] = span;
        retained.push({
          span,
          oldIndex,
          newIndex: j,
          info: oldInfo[oldIndex]!,
        });
      } else {
        newSpans[j] = makeSpan(newArr[j]!);
      }
    }

    for (let i = 0; i < oldSpans.length; i++) {
      if (oldToNew.has(i)) continue;
      const span = oldSpans[i]!;
      const info = oldInfo[i]!;
      const localX = (info.cx - stageRect.left) / scale;
      const localY = (info.cy - stageRect.top) / scale;
      span.className = "ms-ch is-exit";
      span.style.transform = `translate(-50%, -50%) scale(${info.scale})`;
      span.style.opacity = String(info.opacity);
      span.style.left = `${localX}px`;
      span.style.top = `${localY}px`;
      exiting.push({ el: span, info });
    }

    host.style.width = "auto";
    host.style.height = "auto";
    host.replaceChildren(...newSpans);
    if (exiting.length) exitsHost.append(...exiting.map((item) => item.el));
    rec.spans = newSpans;
    rec.text = newText;

    const newNaturalW = host.getBoundingClientRect().width / scale;
    const newNaturalH = host.getBoundingClientRect().height / scale;

    // Measure the fresh layout with every in-flow span at rest.
    const newCenters = newSpans.map((span) => {
      const rect = span.getBoundingClientRect();
      return {
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
      };
    });
    const deltaForNew: ({ x: number; y: number } | undefined)[] = new Array(
      newArr.length,
    );
    const entries: {
      el: HTMLSpanElement;
      from: { x: number; y: number; scale: number; opacity: number };
    }[] = [];

    for (const entry of retained) {
      const center = newCenters[entry.newIndex]!;
      const from = {
        x: (entry.info.cx - center.cx) / scale,
        y: (entry.info.cy - center.cy) / scale,
        scale: entry.info.scale,
        opacity: entry.info.opacity,
      };
      deltaForNew[entry.newIndex] = { x: from.x, y: from.y };
      entries.push({ el: entry.span, from });
    }
    for (let j = 0; j < newArr.length; j++) {
      if (newToOld.has(j)) continue;
      let neighbor = { x: 0, y: 0 };
      let bestDistance = Infinity;
      for (let k = 0; k < newArr.length; k++) {
        if (!newToOld.has(k)) continue;
        const delta = deltaForNew[k];
        if (!delta) continue;
        const distance = Math.abs(k - j);
        if (distance < bestDistance) {
          bestDistance = distance;
          neighbor = delta;
        }
      }
      const from = {
        x: neighbor.x,
        y: neighbor.y,
        scale: 0.95,
        opacity: 0,
      };
      deltaForNew[j] = { x: from.x, y: from.y };
      entries.push({ el: newSpans[j]!, from });
    }
    for (const entry of entries) {
      entry.el.style.transform = `translate(${entry.from.x}px, ${entry.from.y}px) scale(${entry.from.scale})`;
      entry.el.style.opacity = String(entry.from.opacity);
    }

    const exitEntries = exiting.map((exit) => {
      let target: { dx: number; dy: number } | null = null;
      let best = Infinity;
      for (const entry of retained) {
        const center = newCenters[entry.newIndex]!;
        const dx = (center.cx - exit.info.cx) / scale;
        const dy = (center.cy - exit.info.cy) / scale;
        const distance = Math.hypot(dx, dy);
        if (distance < best) {
          best = distance;
          target = { dx, dy };
        }
      }
      let toX = 0;
      let toY = 0;
      if (target && best > 0.001) {
        toX = (target.dx / best) * EXIT_DISTANCE;
        toY = (target.dy / best) * EXIT_DISTANCE;
      }
      return {
        el: exit.el,
        from: { scale: exit.info.scale, opacity: exit.info.opacity },
        toX,
        toY,
      };
    });
    rec.exitEls = exitEntries.map((exit) => exit.el);

    host.style.width = `${oldW}px`;
    host.style.height = `${oldH}px`;

    const start = performance.now();
    rec.textTask.stop = runtime!.add((now) => {
      const t = clamp01((now - start) / TEXT_MS);
      const e = easeText(t);
      for (const entry of entries) {
        const x = lerp(entry.from.x, 0, e);
        const y = lerp(entry.from.y, 0, e);
        const sc = lerp(entry.from.scale, 1, e);
        const op = lerp(entry.from.opacity, 1, e);
        entry.el.style.transform = `translate(${x}px, ${y}px) scale(${sc})`;
        entry.el.style.opacity = String(op);
      }
      for (const exit of exitEntries) {
        const x = exit.toX * e;
        const y = exit.toY * e;
        const sc = lerp(exit.from.scale, 0.95, e);
        const op = lerp(exit.from.opacity, 0, e);
        exit.el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${sc})`;
        exit.el.style.opacity = String(op);
      }
      host.style.width = `${lerp(oldW, newNaturalW, e)}px`;
      host.style.height = `${lerp(oldH, newNaturalH, e)}px`;
      if (t >= 1) {
        for (const entry of entries) {
          entry.el.style.transform = "";
          entry.el.style.opacity = "";
        }
        for (const exit of exitEntries) exit.el.remove();
        rec.exitEls = [];
        host.style.width = "";
        host.style.height = "";
        rec.textTask.stop = null;
        return false;
      }
      return true;
    });

    return newNaturalW;
  }

  /* ---------- icon cross-rotation ---------- */

  function makeLayer(item: MorphSentenceItem): IconLayer {
    const el = document.createElement("span");
    el.className = "ms-layer";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = options.icons[item.icon] || "";
    return {
      el,
      item,
      angle: item.angle ?? 0,
      scale: 1,
      opacity: 1,
      mode: "settled",
      done: false,
      startAt: 0,
    };
  }

  function applyLayer(layer: IconLayer) {
    layer.el.style.transform = `rotate(${layer.angle}deg) scale(${layer.scale})`;
    layer.el.style.opacity = String(layer.opacity);
  }

  function setIconInstant(rec: PillRec, item: MorphSentenceItem) {
    stopTask(rec.iconTask);
    for (const layer of rec.layers) layer.el.remove();
    const layer = makeLayer(item);
    applyLayer(layer);
    rec.iconEl.appendChild(layer.el);
    rec.layers = [layer];
  }

  function changeIcon(
    rec: PillRec,
    newItem: MorphSentenceItem,
    direction: number,
    reduced: boolean,
  ) {
    if (reduced) {
      setIconInstant(rec, newItem);
      return;
    }
    stopTask(rec.iconTask);
    const kept: IconLayer[] = [];
    for (const layer of rec.layers) {
      if (layer.mode === "exit") layer.el.remove();
      else kept.push(layer);
    }
    rec.layers = kept;

    const baseAngle = newItem.angle ?? 0;
    const now = performance.now();
    for (const layer of rec.layers) {
      layer.mode = "exit";
      layer.exitFrom = {
        angle: layer.angle,
        scale: layer.scale,
        opacity: layer.opacity,
      };
      layer.exitTo = {
        angle: layer.angle + 5 * direction,
        scale: 0.4,
        opacity: 0,
      };
      layer.startAt = now;
    }

    const enter = makeLayer(newItem);
    enter.mode = "enter";
    enter.angle = baseAngle - 16 * direction;
    enter.scale = 0.4;
    enter.opacity = 0;
    enter.startAt = now;
    applyLayer(enter);
    rec.iconEl.appendChild(enter.el);
    rec.layers.push(enter);

    rec.iconTask.stop = runtime!.add((frameNow) => {
      let active = false;
      for (const layer of rec.layers) {
        if (layer.mode === "exit") {
          const t = clamp01((frameNow - layer.startAt) / ICON_EXIT_MS);
          const e = easeOutCubic(t);
          const from = layer.exitFrom!;
          const to = layer.exitTo!;
          layer.angle = lerp(from.angle, to.angle, e);
          layer.scale = lerp(from.scale, to.scale, e);
          layer.opacity = lerp(from.opacity, to.opacity, e);
          if (t >= 1) {
            layer.el.remove();
            layer.done = true;
          } else {
            applyLayer(layer);
            active = true;
          }
        } else if (layer.mode === "enter") {
          const t = clamp01((frameNow - layer.startAt) / ICON_ENTER_MS);
          const base = layer.item.angle ?? 0;
          if (t < 0.62) {
            const u = easeOutCubic(t / 0.62);
            layer.angle = lerp(base - 16 * direction, base + 5 * direction, u);
            layer.scale = lerp(0.4, 1.1, u);
          } else {
            const u = easeOutCubic((t - 0.62) / 0.38);
            layer.angle = lerp(base + 5 * direction, base, u);
            layer.scale = lerp(1.1, 1, u);
          }
          layer.opacity = easeOutCubic(clamp01(t / 0.45));
          if (t >= 1) {
            layer.angle = base;
            layer.scale = 1;
            layer.opacity = 1;
            layer.mode = "settled";
            applyLayer(layer);
          } else {
            applyLayer(layer);
            active = true;
          }
        }
      }
      rec.layers = rec.layers.filter((layer) => !layer.done);
      if (!active) {
        rec.iconTask.stop = null;
        return false;
      }
      return true;
    });
  }

  /* ---------- pill width spring ---------- */

  function startSpring(rec: PillRec, target: number) {
    stopSpring(rec);
    const current =
      rec.width ||
      Number.parseFloat(rec.btn.style.width) ||
      measurePillWidth(rec) ||
      target + FIXED_WIDTH;
    rec.spring = { x: current, v: 0, target, last: 0, started: false };
    rec.springTask.stop = runtime!.add((now) => {
      const spring = rec.spring;
      if (!spring) return false;
      if (!spring.started) {
        spring.last = now;
        spring.started = true;
      }
      let dt = (now - spring.last) / 1000;
      spring.last = now;
      if (dt <= 0) return true;
      if (dt > MAX_DT) dt = MAX_DT;
      const h = dt / SPRING_SUBSTEPS;
      for (let i = 0; i < SPRING_SUBSTEPS; i++) {
        const accel =
          (-SPRING_K * (spring.x - spring.target) - SPRING_C * spring.v) /
          SPRING_M;
        spring.v += accel * h;
        spring.x += spring.v * h;
      }
      rec.width = spring.x;
      rec.btn.style.width = `${spring.x}px`;
      if (
        Math.abs(spring.x - spring.target) < 0.02 &&
        Math.abs(spring.v) < 0.05
      ) {
        rec.width = spring.target;
        rec.btn.style.width = `${spring.target}px`;
        rec.spring = null;
        rec.springTask.stop = null;
        return false;
      }
      return true;
    });
  }

  function setWidth(rec: PillRec, target: number, instant: boolean) {
    if (instant) {
      stopSpring(rec);
      rec.width = target;
      rec.btn.style.width = `${target}px`;
      return;
    }
    if (rec.spring) {
      // Keep current position and velocity so an interrupted spring continues smoothly.
      rec.spring.target = target;
    } else {
      startSpring(rec, target);
    }
  }

  /* ---------- pills ---------- */

  function updatePillAria(rec: PillRec) {
    const group = rec.group;
    const len = group.items.length;
    if (!len) return;
    const current = rec.item.text;
    if (len <= 1) {
      rec.btn.setAttribute("aria-label", `${group.label}：${current}`);
      return;
    }
    const next = group.items[(rec.index + 1) % len]!.text;
    rec.btn.setAttribute(
      "aria-label",
      `${group.label}：${current}，下一项 ${next}`,
    );
  }

  function cycle(groupKey: string, step: number) {
    if (destroyed || !step) return;
    pendingDir.set(groupKey, step > 0 ? 1 : -1);
    initialOptions.onCycle(groupKey, step);
  }

  function createPill(group: MorphSentenceGroup): PillRec {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ms-pill";
    const iconEl = document.createElement("span");
    iconEl.className = "ms-pill-icon";
    iconEl.setAttribute("aria-hidden", "true");
    const textEl = document.createElement("span");
    textEl.className = "ms-pill-text";
    textEl.setAttribute("aria-hidden", "true");
    btn.append(iconEl, textEl);

    const index = Math.max(0, Math.min(group.items.length - 1, group.index));
    const item = group.items[index]!;
    const rec: PillRec = {
      groupKey: group.key,
      group,
      index,
      item,
      btn,
      iconEl,
      textEl,
      spans: [],
      text: "",
      textTask: { stop: null },
      exitEls: [],
      layers: [],
      iconTask: { stop: null },
      spring: null,
      springTask: { stop: null },
      width: 0,
    };
    rebuildSpans(textEl, rec, item.text);
    setIconInstant(rec, item);
    updatePillAria(rec);

    btn.addEventListener(
      "click",
      () => {
        if (!destroyed) cycle(rec.groupKey, 1);
      },
      { signal: controller.signal },
    );
    btn.addEventListener(
      "keydown",
      (event) => {
        if (destroyed) return;
        const current = model.groups[rec.groupKey];
        if (!current || !current.items.length) return;
        const len = current.items.length;
        const index = current.index;
        const key = event.key;
        if (key === "ArrowRight") {
          event.preventDefault();
          cycle(current.key, 1);
        } else if (key === "ArrowLeft") {
          event.preventDefault();
          cycle(current.key, -1);
        } else if (key === "Home") {
          event.preventDefault();
          if (index !== 0) cycle(current.key, -index);
        } else if (key === "End") {
          event.preventDefault();
          if (index !== len - 1) cycle(current.key, len - 1 - index);
        }
      },
      { signal: controller.signal },
    );
    return rec;
  }

  function syncPill(rec: PillRec, group: MorphSentenceGroup, reduced: boolean) {
    if (!group.items.length) return;
    const oldItem = rec.item;
    const oldIndex = rec.index;
    const index = Math.max(0, Math.min(group.items.length - 1, group.index));
    const newItem = group.items[index]!;
    let direction = 1;
    const pending = pendingDir.get(group.key);
    if (pending !== undefined) {
      direction = pending;
      pendingDir.delete(group.key);
    } else if (index !== oldIndex) {
      direction = index > oldIndex ? 1 : -1;
    }

    const textChanged = oldItem.text !== newItem.text;
    const iconChanged =
      oldItem.id !== newItem.id ||
      oldItem.icon !== newItem.icon ||
      (oldItem.angle ?? 0) !== (newItem.angle ?? 0);

    rec.group = group;
    rec.index = index;
    rec.item = newItem;

    if (textChanged) {
      const natural = morphText(rec.textEl, rec, newItem.text, reduced);
      const target = natural + FIXED_WIDTH;
      if (target > FIXED_WIDTH) setWidth(rec, target, reduced);
    }
    if (iconChanged) changeIcon(rec, newItem, direction, reduced);
    updatePillAria(rec);
  }

  /* ---------- lines ---------- */

  function shapeOf(parts: MorphSentencePart[]) {
    return parts
      .map((part) => (part.kind === "text" ? "t" : `p:${part.group}`))
      .join("|");
  }

  function clearLine(line: LineRec) {
    for (const slot of line.slots) {
      if (slot.kind === "run") {
        stopTask(slot.rec.textTask);
        removeExitSpans(slot.rec);
      } else {
        const rec = slot.rec;
        stopTask(rec.textTask);
        stopTask(rec.iconTask);
        stopSpring(rec);
        removeExitSpans(rec);
        if (pills.get(rec.groupKey) === rec) pills.delete(rec.groupKey);
        for (const layer of rec.layers) layer.el.remove();
        rec.layers = [];
      }
    }
    line.slots = [];
    line.shape = "";
  }

  function clearGhosts() {
    for (const ghost of ghosts) ghost.remove();
    ghosts.clear();
  }

  function dropGhost(ghost: HTMLDivElement) {
    ghosts.delete(ghost);
    ghost.remove();
  }

  function applyLine(
    line: LineRec,
    parts: MorphSentencePart[],
    lineIndex: number,
    reduced: boolean,
  ) {
    const shape = shapeOf(parts);
    if (line.shape === shape) {
      for (let j = 0; j < parts.length; j++) {
        const part = parts[j]!;
        const slot = line.slots[j];
        if (!slot) continue;
        if (part.kind === "text" && slot.kind === "run") {
          if (slot.rec.text !== part.text) {
            if (reduced) {
              stopTask(slot.rec.textTask);
              removeExitSpans(slot.rec);
              rebuildSpans(slot.rec.el, slot.rec, part.text);
              slot.rec.el.style.width = "";
              slot.rec.el.style.height = "";
            } else {
              morphText(slot.rec.el, slot.rec, part.text, false);
            }
          }
        } else if (part.kind === "pill" && slot.kind === "pill") {
          const group = model.groups[part.group];
          if (group) syncPill(slot.rec, group, reduced);
        }
      }
      return;
    }

    // Structure changed: let the old line fade out in an overlay while the new
    // line settles in, so the two never fight over the same flow space.
    const hadOld = line.slots.length > 0 && line.el.childElementCount > 0;
    if (hadOld && !reduced) {
      const ghost = document.createElement("div");
      ghost.className = "ms-ghost";
      ghost.style.top = `${lineIndex * ROW_H}px`;
      ghost.setAttribute("aria-hidden", "true");
      for (const child of Array.from(line.el.children)) {
        const clone = child.cloneNode(true) as HTMLElement;
        clone.setAttribute("tabindex", "-1");
        ghost.appendChild(clone);
      }
      exitsHost.appendChild(ghost);
      ghosts.add(ghost);
      const anim = ghost.animate(
        [
          { opacity: 1, transform: "translateY(0) scale(1)" },
          { opacity: 0, transform: "translateY(-6px) scale(0.985)" },
        ],
        {
          duration: 170,
          easing: "cubic-bezier(0.4, 0, 1, 1)",
          fill: "forwards",
        },
      );
      anim.finished.then(
        () => dropGhost(ghost),
        () => dropGhost(ghost),
      );
    }

    clearLine(line);
    line.el.replaceChildren();
    line.shape = shape;
    const appended: HTMLElement[] = [];

    for (const part of parts) {
      if (part.kind === "text") {
        if (!part.text) continue;
        const el = document.createElement("span");
        el.className = "ms-run";
        el.setAttribute("aria-hidden", "true");
        const rec: RunRec = {
          el,
          spans: [],
          text: "",
          textTask: { stop: null },
          exitEls: [],
        };
        rebuildSpans(el, rec, part.text);
        line.el.appendChild(el);
        line.slots.push({ kind: "run", rec });
        appended.push(el);
      } else {
        const group = model.groups[part.group];
        if (!group || !group.items.length) continue;
        const rec = createPill(group);
        pills.set(group.key, rec);
        line.el.appendChild(rec.btn);
        line.slots.push({ kind: "pill", rec });
        appended.push(rec.btn);
      }
    }

    for (const slot of line.slots) {
      if (slot.kind === "pill") settlePillWidth(slot.rec);
    }

    if (!reduced) {
      appended.forEach((el, index) => {
        el.animate(
          [
            { opacity: 0, transform: "translateY(8px) scale(0.96)" },
            { opacity: 1, transform: "translateY(0) scale(1)" },
          ],
          {
            duration: 300,
            delay: index * 40,
            easing: "cubic-bezier(0.16, 1, 0.3, 1)",
            fill: "backwards",
          },
        );
      });
    }
  }

  /* ---------- screen readers ---------- */

  function refreshSentenceText() {
    let out = "";
    for (const line of model.lines) {
      for (const part of line) {
        if (part.kind === "text") {
          out += part.text;
        } else {
          const group = model.groups[part.group];
          const item = group?.items[group.index];
          if (item) out += item.text;
        }
      }
    }
    sentenceSr.textContent = out;
  }

  function announce() {
    const seen = new Set<string>();
    const words: string[] = [];
    for (const line of model.lines) {
      for (const part of line) {
        if (part.kind !== "pill" || seen.has(part.group)) continue;
        seen.add(part.group);
        const group = model.groups[part.group];
        const item = group?.items[group.index];
        if (item) words.push(item.text);
      }
    }
    live.textContent = words.length ? `当前选择：${words.join("、")}` : "";
  }

  /* ---------- model application ---------- */

  function snapAll() {
    clearGhosts();
    if ((root.clientWidth || container.clientWidth || 0) <= 0)
      needsLayoutWidth = true;
    for (const rec of pills.values()) {
      stopTask(rec.textTask);
      removeExitSpans(rec);
      rebuildSpans(rec.textEl, rec, rec.item.text);
      rec.textEl.style.width = "";
      rec.textEl.style.height = "";
      stopTask(rec.iconTask);
      stopSpring(rec);
      setIconInstant(rec, rec.item);
      const target = measurePillWidth(rec);
      if (target > FIXED_WIDTH) {
        rec.width = target;
        rec.btn.style.width = `${target}px`;
      } else {
        needsLayoutWidth = true;
      }
    }
    for (const line of lineRecs) {
      for (const slot of line.slots) {
        if (slot.kind !== "run") continue;
        const rec = slot.rec;
        stopTask(rec.textTask);
        removeExitSpans(rec);
        rebuildSpans(rec.el, rec, rec.text);
        rec.el.style.width = "";
        rec.el.style.height = "";
      }
    }
  }

  function applyModel() {
    const reduced = isReduced();
    const count = lineCount();
    const stageH = count * ROW_H;
    root.style.aspectRatio = `${DESIGN_W} / ${stageH}`;
    stage.style.height = `${stageH}px`;
    stage.style.marginTop = `${-stageH / 2}px`;

    while (lineRecs.length < count) {
      const el = document.createElement("div");
      el.className = "ms-line";
      linesHost.appendChild(el);
      lineRecs.push({ el, shape: "", slots: [] });
    }
    while (lineRecs.length > count) {
      const rec = lineRecs.pop()!;
      clearLine(rec);
      rec.el.remove();
    }
    for (let i = 0; i < count; i++) {
      applyLine(lineRecs[i]!, model.lines[i] ?? [], i, reduced);
    }
    pendingDir.clear();
    refreshSentenceText();
    announce();
    if ((root.clientWidth || container.clientWidth || 0) <= 0)
      needsLayoutWidth = true;
  }

  function setModel(next: MorphSentenceModel) {
    if (destroyed || !next) return;
    model = next;
    applyModel();
  }

  function update(next: MorphSentenceUpdate = {}) {
    if (destroyed || !next) return;
    if ("reducedMotion" in next) {
      options.reducedMotion = next.reducedMotion;
      const reduced = isReduced();
      root.setAttribute("data-reduced", reduced ? "true" : "false");
      if (reduced) snapAll();
      else refreshWidths();
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    controller.abort();
    pendingDir.clear();
    for (const line of lineRecs) {
      clearLine(line);
      line.el.remove();
    }
    lineRecs.length = 0;
    for (const rec of pills.values()) {
      stopTask(rec.textTask);
      stopTask(rec.iconTask);
      stopSpring(rec);
      removeExitSpans(rec);
      for (const layer of rec.layers) layer.el.remove();
    }
    pills.clear();
    clearGhosts();
    runtime?.dispose();
    runtime = null;
    root.remove();
  }

  container.appendChild(root);
  runtime = new MotionRuntime(root, {
    onResize: () => resize(),
    onFonts: () => refreshWidths(),
    onMotionChange: (reduced) => {
      if (destroyed) return;
      if (typeof options.reducedMotion === "boolean") return;
      root.setAttribute("data-reduced", reduced ? "true" : "false");
      if (reduced) snapAll();
      else refreshWidths();
    },
  });

  root.setAttribute("data-reduced", isReduced() ? "true" : "false");
  resize();
  applyModel();
  resize();

  return {
    element: root,
    setModel,
    update,
    destroy,
  };
}

import { MotionRuntime } from "./motion-runtime";

const DESIGN_W = 1044;
const DESIGN_H = 684;
const FIXED_WIDTH = 90.89; // 4.8 + 64.97 + 7.68 + 13.44
const TEXT_MS = 200;
const ICON_ENTER_MS = 300;
const ICON_EXIT_MS = 140;
const SPRING_K = 600;
const SPRING_C = 34;
const SPRING_M = 1;
const SPRING_SUBSTEPS = 4;
const MAX_DT = 1 / 30;
const FONT_STACK = "Inter, Arial, Helvetica, system-ui, sans-serif";
const EXIT_DISTANCE = 18;

const ICONS = {
  languages: {
    content: `<g stroke="white" stroke-width="7" stroke-linejoin="round"><path d="M6 7Q6 2 12 3L37 5Q44 5 43 12L41 32Q41 38 34 37L22 36 11 44 13 34Q3 34 4 27Z" fill="#ffd334"/><path d="M28 25 51 27Q58 28 57 35L56 51Q55 57 48 56L44 56 43 63 34 55 28 54Q22 54 23 48L24 32Q24 25 28 25Z" fill="#289cf3"/></g><path d="m13 15 21 2m-22 7 14 1" stroke="#b08616" stroke-width="3.5" stroke-linecap="round"/><circle cx="34" cy="39" r="3.8" fill="white"/><path d="m46 36 5 8-10-1Z" fill="white"/>`,
  },
  themes: {
    content: `<g fill="white" stroke="white" stroke-width="7.5" stroke-linejoin="round"><rect x="7" y="6" width="36" height="44" rx="7"/><rect x="24" y="20" width="33" height="37" rx="7"/></g><rect x="7" y="6" width="36" height="44" rx="7" fill="#EFEFED"/><circle cx="15" cy="14" r="2" fill="#A6A6A2"/><circle cx="22" cy="14" r="2" fill="#A6A6A2"/><rect x="13" y="22" width="24" height="8" rx="4" fill="#218FFF"/><rect x="13" y="35" width="18" height="3" rx="1.5" fill="#BDBDB8"/><rect x="24" y="20" width="33" height="37" rx="7" fill="#202020"/><circle cx="40.5" cy="33" r="6" fill="#4AA8FF"/><rect x="30" y="44" width="10" height="6" rx="3" fill="#F6F6F4"/><rect x="43" y="44" width="8" height="6" rx="3" fill="#9ED6FF"/>`,
  },
  systems: {
    content: `<g stroke="white" stroke-width="7" stroke-linejoin="round"><rect x="5" y="4" width="43" height="28" rx="8" fill="#9147fa"/><circle cx="16" cy="47" r="12" fill="#32c9e3"/><rect x="33" y="36" width="22" height="24" rx="7" fill="#ffd94d"/></g><path d="m17 16 20 7" stroke="white" stroke-width="4" stroke-linecap="round"/><circle cx="16" cy="47" r="4" fill="white"/><path d="m40 48 4 4 5-7" fill="none" stroke="white" stroke-width="3.5" stroke-linecap="round"/>`,
  },
  motion: {
    content: `<rect x="6" y="2" width="50" height="59" rx="10" fill="#f0e6fb" stroke="white" stroke-width="7"/><path d="M15 13v37m13-38v38m13-38v38M13 23h36M13 37h36M13 50h36" stroke="#ded2e9" stroke-width="1.2"/><path d="M14 51C14 26 29 10 49 10" fill="none" stroke="#8d2ae8" stroke-width="4"/><path d="M14 51V18M49 10H29" fill="none" stroke="#b673ef" stroke-width="1.5"/><circle cx="14" cy="18" r="3.7" fill="#62d4ef" stroke="white" stroke-width="2"/><circle cx="29" cy="10" r="3.7" fill="#62d4ef" stroke="white" stroke-width="2"/><rect x="10" y="47" width="7" height="7" rx="1.5" fill="white" stroke="#8d2ae8" stroke-width="3"/><rect x="46" y="6" width="7" height="7" rx="1.5" fill="white" stroke="#8d2ae8" stroke-width="3"/>`,
  },
  components: {
    content: `<g transform="rotate(-8 32 32)"><rect x="5" y="17" width="54" height="32" rx="16" fill="#32df54" stroke="white" stroke-width="7"/><circle cx="42" cy="33" r="13" fill="white"/></g>`,
  },
  colors: {
    content: `<defs><linearGradient id="$id-a" x2="0" y2="1"><stop stop-color="#ffb000"/><stop offset="1" stop-color="#ffe35c"/></linearGradient><linearGradient id="$id-b" x2="0" y2="1"><stop stop-color="#ff2377"/><stop offset="1" stop-color="#e78ef5"/></linearGradient><linearGradient id="$id-c"><stop stop-color="#9a8bff"/><stop offset="1" stop-color="#4c28ff"/></linearGradient></defs><g transform="translate(1 -2)" stroke="white" stroke-width="6" stroke-linejoin="round"><rect x="8" y="5" width="19" height="53" rx="5" fill="url(#$id-a)"/><rect x="8" y="5" width="19" height="53" rx="5" transform="rotate(35 18 50)" fill="url(#$id-b)"/><rect x="8" y="5" width="19" height="53" rx="5" transform="rotate(70 18 50)" fill="url(#$id-c)"/></g><circle cx="19" cy="49" r="3" fill="white"/>`,
  },
  type: {
    content: `<text x="4" y="46" font-family="Arial,Helvetica,sans-serif" font-size="43" font-weight="700" letter-spacing="-4" fill="#3bda72" stroke="white" stroke-width="5" paint-order="stroke">Aa</text>`,
  },
  spacing: {
    content: `<g transform="rotate(-30 32 32)"><rect x="6" y="20" width="52" height="24" rx="6" fill="#FFCF3D" stroke="white" stroke-width="7.5" paint-order="stroke fill"/><path d="M16 21v10m8-10v6m8-6v10m8-10v6m8-6v10" fill="none" stroke="#C18112" stroke-width="2.5" stroke-linecap="round"/></g>`,
  },
  icons: {
    content: `<path d="M14 17C4 9-1 25 7 33L23 47 37 31C45 22 32 11 25 20L21 24Z" fill="#f38bb3" stroke="white" stroke-width="5" stroke-linejoin="round"/><path d="M32 7 36 17 47 19 38 26 40 37 30 31 21 37 23 26 15 18 26 17Z" fill="#ffd95a" stroke="white" stroke-width="4" stroke-linejoin="round"/><path d="m41 34 4 8 9 1-7 6 2 10-8-5-8 4 2-9-7-6 10-1Z" fill="#73c9ee" stroke="white" stroke-width="4" stroke-linejoin="round"/>`,
  },
  effects: {
    content: `<path d="M31 6C21 13 13 24 16 35S26 52 37 52 55 42 53 32 40 13 31 6Z" fill="#ffdc77" stroke="white" stroke-width="6"/><path d="M20 9C8 17 1 30 8 42S28 53 31 41 26 18 20 9Z" fill="#f393b0" fill-opacity=".8" stroke="white" stroke-width="5"/><path d="M41 21C30 28 26 43 34 53S53 56 57 45 48 26 41 21Z" fill="#a9cffa" fill-opacity=".8" stroke="white" stroke-width="5"/>`,
  },
  states: {
    content: `<rect x="10" y="12" width="43" height="42" rx="10" fill="#ab75ed" stroke="white" stroke-width="7"/><path d="m21 33 8 8 14-17" fill="none" stroke="white" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  chatgpt: {
    brand: true,
    content: `<svg x="0" y="0" width="64" height="64" viewBox="1.5 1.5 21 21"><title>Codex</title><path d="M9.064 3.344a4.578 4.578 0 012.285-.312c1 .115 1.891.54 2.673 1.275.01.01.024.017.037.021a.09.09 0 00.043 0 4.55 4.55 0 013.046.275l.047.022.116.057a4.581 4.581 0 012.188 2.399c.209.51.313 1.041.315 1.595a4.24 4.24 0 01-.134 1.223.123.123 0 00.03.115c.594.607.988 1.33 1.183 2.17.289 1.425-.007 2.71-.887 3.854l-.136.166a4.548 4.548 0 01-2.201 1.388.123.123 0 00-.081.076c-.191.551-.383 1.023-.74 1.494-.9 1.187-2.222 1.846-3.711 1.838-1.187-.006-2.239-.44-3.157-1.302a.107.107 0 00-.105-.024c-.388.125-.78.143-1.204.138a4.441 4.441 0 01-1.945-.466 4.544 4.544 0 01-1.61-1.335c-.152-.202-.303-.392-.414-.617a5.81 5.81 0 01-.37-.961 4.582 4.582 0 01-.014-2.298.124.124 0 00.006-.056.085.085 0 00-.027-.048 4.467 4.467 0 01-1.034-1.651 3.896 3.896 0 01-.251-1.192 5.189 5.189 0 01.141-1.6c.337-1.112.982-1.985 1.933-2.618.212-.141.413-.251.601-.33.215-.089.43-.164.646-.227a.098.098 0 00.065-.066 4.51 4.51 0 01.829-1.615 4.535 4.535 0 011.837-1.388zm3.482 10.565a.637.637 0 000 1.272h3.636a.637.637 0 100-1.272h-3.636zM8.462 9.23a.637.637 0 00-1.106.631l1.272 2.224-1.266 2.136a.636.636 0 101.095.649l1.454-2.455a.636.636 0 00.005-.64L8.462 9.23z" fill="white" stroke="white" stroke-width="2.25" stroke-linejoin="round"></path><path d="M9.064 3.344a4.578 4.578 0 012.285-.312c1 .115 1.891.54 2.673 1.275.01.01.024.017.037.021a.09.09 0 00.043 0 4.55 4.55 0 013.046.275l.047.022.116.057a4.581 4.581 0 012.188 2.399c.209.51.313 1.041.315 1.595a4.24 4.24 0 01-.134 1.223.123.123 0 00.03.115c.594.607.988 1.33 1.183 2.17.289 1.425-.007 2.71-.887 3.854l-.136.166a4.548 4.548 0 01-2.201 1.388.123.123 0 00-.081.076c-.191.551-.383 1.023-.74 1.494-.9 1.187-2.222 1.846-3.711 1.838-1.187-.006-2.239-.44-3.157-1.302a.107.107 0 00-.105-.024c-.388.125-.78.143-1.204.138a4.441 4.441 0 01-1.945-.466 4.544 4.544 0 01-1.61-1.335c-.152-.202-.303-.392-.414-.617a5.81 5.81 0 01-.37-.961 4.582 4.582 0 01-.014-2.298.124.124 0 00.006-.056.085.085 0 00-.027-.048 4.467 4.467 0 01-1.034-1.651 3.896 3.896 0 01-.251-1.192 5.189 5.189 0 01.141-1.6c.337-1.112.982-1.985 1.933-2.618.212-.141.413-.251.601-.33.215-.089.43-.164.646-.227a.098.098 0 00.065-.066 4.51 4.51 0 01.829-1.615 4.535 4.535 0 011.837-1.388zm3.482 10.565a.637.637 0 000 1.272h3.636a.637.637 0 100-1.272h-3.636zM8.462 9.23a.637.637 0 00-1.106.631l1.272 2.224-1.266 2.136a.636.636 0 101.095.649l1.454-2.455a.636.636 0 00.005-.64L8.462 9.23z" fill="url(#$id-codex)"></path><defs><linearGradient gradientUnits="userSpaceOnUse" id="$id-codex" x1="12" x2="12" y1="3" y2="21"><stop stop-color="#B1A7FF"></stop><stop offset=".5" stop-color="#7A9DFF"></stop><stop offset="1" stop-color="#3941FF"></stop></linearGradient></defs></svg>`,
  },
  claude: {
    brand: true,
    content: `<svg x="0" y="0" width="64" height="64" viewBox="-1.5 -1.5 27 27"><title>Claude</title> <path d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" /> <path d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z" fill="#D97757" fill-rule="nonzero" /></svg>`,
  },
  cursor: {
    brand: true,
    content: `<svg x="0" y="0" width="64" height="64" viewBox="-1.5 -1.5 27 27" fill="currentColor" fill-rule="evenodd"><title>Cursor</title> <path d="M22.106 5.68L12.5.135a.998.998 0 00-.998 0L1.893 5.68a.84.84 0 00-.419.726v11.186c0 .3.16.577.42.727l9.607 5.547a.999.999 0 00.998 0l9.608-5.547a.84.84 0 00.42-.727V6.407a.84.84 0 00-.42-.726z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" /> <path d="M22.106 5.68L12.5.135a.998.998 0 00-.998 0L1.893 5.68a.84.84 0 00-.419.726v11.186c0 .3.16.577.42.727l9.607 5.547a.999.999 0 00.998 0l9.608-5.547a.84.84 0 00.42-.727V6.407a.84.84 0 00-.42-.726zm-.603 1.176L12.228 22.92c-.063.108-.228.064-.228-.061V12.34a.59.59 0 00-.295-.51l-9.11-5.26c-.107-.062-.063-.228.062-.228h18.55c.264 0 .428.286.296.514z" /></svg>`,
  },
  grok: {
    brand: true,
    content: `<svg x="0" y="0" width="64" height="64" viewBox="-9.375 -9.375 168.75 168.75" fill="none"><title>Grok Bot</title> <circle cx="75" cy="75" r="75" fill="#fff" stroke="#fff" stroke-width="18.75" /> <circle cx="75" cy="75" r="75" fill="#000" /> <path d="M76 33C81 31 87 33 90 39L99 56C102 61 99 67 95 69C90 72 85 70 82 65L71 45C68 40 71 35 76 33Z" fill="#fff" /> <path d="M111 20C115 18 119 21 122 25C128 33 132 43 133 49C134 54 131 58 127 57C124 57 122 54 121 51L109 29C107 25 108 22 111 20Z" fill="#fff" /></svg>`,
  },
};

const GROUPS = [
  {
    key: "languages",
    label: "设计语言",
    initial: 0,
    items: [
      { text: "languages", icon: "languages", angle: 7 },
      { text: "themes", icon: "themes", angle: -9 },
      { text: "systems", icon: "systems", angle: 8 },
    ],
  },
  {
    key: "custom",
    label: "自定义项目",
    initial: 7,
    items: [
      { text: "components", icon: "components", angle: -8 },
      { text: "colors", icon: "colors", angle: -8, offsetX: 8 },
      { text: "type", icon: "type", angle: 8 },
      { text: "spacing", icon: "spacing", angle: -13 },
      { text: "icons", icon: "icons", angle: -8 },
      { text: "effects", icon: "effects", angle: 8 },
      { text: "states", icon: "states", angle: -9 },
      { text: "motion", icon: "motion", angle: -8 },
    ],
  },
  {
    key: "model",
    label: "模型",
    initial: 0,
    items: [
      { text: "ChatGPT", icon: "chatgpt", angle: 9 },
      { text: "Claude", icon: "claude", angle: 10 },
      { text: "Cursor", icon: "cursor", angle: -9 },
      { text: "Grok", icon: "grok", angle: -10 },
    ],
  },
];

const SEGMENTER =
  typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

function splitGraphemes(value) {
  if (SEGMENTER)
    return Array.from(SEGMENTER.segment(value), (part) => part.segment);
  return Array.from(value);
}

function clamp01(value) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  const p = 1 - clamp01(t);
  return 1 - p * p * p;
}

function makeCubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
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

// 200ms character morph easing.
const easeText = makeCubicBezier(0.19, 1, 0.22, 1);

function matrixScale(transform) {
  if (!transform || transform === "none") return 1;
  const match = /^matrix\(([^)]+)\)$/.exec(transform.trim());
  if (match) {
    const parts = match[1].split(",").map(Number);
    if (
      parts.length >= 4 &&
      Number.isFinite(parts[0]) &&
      Number.isFinite(parts[1])
    ) {
      return Math.hypot(parts[0], parts[1]) || 1;
    }
  }
  const match3d = /^matrix3d\(([^)]+)\)$/.exec(transform.trim());
  if (match3d) {
    const parts = match3d[1].split(",").map(Number);
    if (
      parts.length >= 16 &&
      Number.isFinite(parts[0]) &&
      Number.isFinite(parts[1])
    ) {
      return Math.hypot(parts[0], parts[1]) || 1;
    }
  }
  return 1;
}

/**
 * Longest-common-subsequence pairing of two grapheme arrays.
 * Same characters are kept; ties prefer the pairing with the smaller total
 * index distance so repeated letters match stably and one-to-one.
 */
function pairGraphemes(oldArr, newArr) {
  const n = oldArr.length;
  const m = newArr.length;
  const length = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
  const cost = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      let bestLen = length[i - 1][j];
      let bestCost = cost[i - 1][j];
      if (
        length[i][j - 1] > bestLen ||
        (length[i][j - 1] === bestLen && cost[i][j - 1] < bestCost)
      ) {
        bestLen = length[i][j - 1];
        bestCost = cost[i][j - 1];
      }
      if (oldArr[i - 1] === newArr[j - 1]) {
        const candLen = length[i - 1][j - 1] + 1;
        const candCost = cost[i - 1][j - 1] + Math.abs(i - 1 - (j - 1));
        if (candLen > bestLen || (candLen === bestLen && candCost < bestCost)) {
          bestLen = candLen;
          bestCost = candCost;
        }
      }
      length[i][j] = bestLen;
      cost[i][j] = bestCost;
    }
  }
  const newToOld = new Map();
  const oldToNew = new Map();
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    if (
      oldArr[i - 1] === newArr[j - 1] &&
      length[i][j] === length[i - 1][j - 1] + 1 &&
      cost[i][j] === cost[i - 1][j - 1] + Math.abs(i - 1 - (j - 1))
    ) {
      newToOld.set(j - 1, i - 1);
      oldToNew.set(i - 1, j - 1);
      i--;
      j--;
    } else if (
      length[i - 1][j] > length[i][j - 1] ||
      (length[i - 1][j] === length[i][j - 1] &&
        cost[i - 1][j] <= cost[i][j - 1])
    ) {
      i--;
    } else {
      j--;
    }
  }
  return { newToOld, oldToNew };
}

function iconMarkup(key, prefix) {
  const def = ICONS[key];
  if (!def) return "";
  const content = def.content.replace(/\$id/g, prefix);
  if (def.brand) return content;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true" focusable="false">${content}</svg>`;
}

function buildCss(id) {
  return `
#${id} {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: ${DESIGN_W} / ${DESIGN_H};
  overflow: hidden;
  background: #ffffff;
  color: #181818;
  font-family: ${FONT_STACK};
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  isolation: isolate;
}
#${id} *, #${id} *::before, #${id} *::after { box-sizing: border-box; }
#${id} .itm-stage {
  position: absolute;
  left: 50%;
  top: 50%;
  width: ${DESIGN_W}px;
  height: ${DESIGN_H}px;
  margin-left: -${DESIGN_W / 2}px;
  margin-top: -${DESIGN_H / 2}px;
  background: #ffffff;
  transform-origin: 50% 50%;
  will-change: transform;
}
#${id} .itm-mark {
  position: absolute;
  left: 380px;
  top: 150px;
  width: 284px;
  height: 96px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 8px solid #000000;
  border-radius: 48px;
  background: #ffffff;
  color: #000000;
  font-family: inherit;
  font-size: 54px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -2.8px;
  white-space: nowrap;
  user-select: none;
}
#${id} .itm-body {
  position: absolute;
  left: 42px;
  top: 342px;
  width: 960px;
}
#${id} .itm-line {
  margin: 0;
  width: 100%;
  height: 64px;
  line-height: 64px;
  color: #181818;
  font-family: inherit;
  font-size: 48px;
  font-weight: 500;
  letter-spacing: -0.024px;
  white-space: nowrap;
  text-align: center;
}
#${id} .itm-fixed {
  display: inline;
  vertical-align: top;
}
#${id} .itm-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  height: 64px;
  margin: 0;
  padding: 0 13.44px 0 4.8px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #181818;
  font-family: inherit;
  font-size: 48px;
  font-weight: 500;
  line-height: 64px;
  letter-spacing: -0.024px;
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
#${id} .itm-btn::before {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 54.8px;
  margin-top: -27.4px;
  transform: translateY(3.16px);
  border-radius: 999px;
  background: #ededea;
  transition: background-color 180ms ease;
}
#${id} .itm-btn:hover::before { background: #e8e8e5; }
#${id} .itm-btn:active::before {
  background: #dededb;
  box-shadow: inset 0 0 0 1px rgba(24, 24, 24, 0.055);
}
#${id} .itm-btn:focus-visible { outline: 2px solid #72726e; outline-offset: 4px; }
#${id}[data-reduced="true"] .itm-btn::before { transition: none; }
#${id} .itm-icon {
  position: relative;
  flex: none;
  width: 64.97px;
  height: 64px;
  margin-right: 7.68px;
  pointer-events: none;
}
#${id} .itm-layer {
  position: absolute;
  left: 0;
  top: 0;
  width: 64.97px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  transform-origin: 50% 50%;
  will-change: transform, opacity;
  pointer-events: none;
  filter: drop-shadow(0 2px 2.5px rgba(0, 0, 0, 0.1));
}
#${id} .itm-layer svg { display: block; width: 64px; height: 64px; overflow: visible; }
#${id} .itm-text {
  position: relative;
  display: inline-block;
  flex: none;
  height: 64px;
  line-height: 64px;
  color: #181818;
  font-family: inherit;
  font-size: 48px;
  font-weight: 500;
  letter-spacing: -0.024px;
  white-space: nowrap;
}
#${id} .itm-ch {
  display: inline-block;
  height: 64px;
  line-height: 64px;
  vertical-align: top;
  white-space: pre;
  transform-origin: 50% 50%;
  will-change: transform, opacity;
}
#${id} .itm-exits {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
}
#${id} .itm-ch.is-exit {
  position: absolute;
  left: 0;
  top: 0;
  height: 64px;
  color: #181818;
  font-family: inherit;
  font-size: 48px;
  font-weight: 500;
  line-height: 64px;
  letter-spacing: -0.024px;
  pointer-events: none;
}
#${id} .itm-sr {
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

let instanceSeed = 0;

/**
 * Mount one isolated InlineTextMorph instance into a container element.
 * @param {HTMLElement} container
 * @param {{ height?: number | string, reducedMotion?: boolean }} [initialOptions]
 */
export function mountInlineTextMorph(container, initialOptions = {}) {
  if (!container || typeof container.appendChild !== "function") {
    throw new TypeError("InlineTextMorph needs a container element");
  }

  const uid = ++instanceSeed;
  const rootId = `itm-${uid}`;
  let layerSeed = 0;
  const nextIconPrefix = () => `${rootId}-i${++layerSeed}`;

  const options = {
    height: initialOptions.height,
    reducedMotion: initialOptions.reducedMotion,
  };

  const root = document.createElement("div");
  root.id = rootId;
  root.className = "itm-root";
  root.setAttribute("data-itm-root", "");
  const styleEl = document.createElement("style");
  styleEl.textContent = buildCss(rootId);
  root.appendChild(styleEl);

  const stage = document.createElement("div");
  stage.className = "itm-stage";
  const mark = document.createElement("div");
  mark.className = "itm-mark";
  mark.textContent = "Graphical";
  const body = document.createElement("div");
  body.className = "itm-body";
  const sentence = document.createElement("p");
  sentence.className = "itm-sr";
  const live = document.createElement("div");
  live.className = "itm-sr";
  live.setAttribute("role", "status");
  live.setAttribute("aria-live", "polite");
  const exitsHost = document.createElement("div");
  exitsHost.className = "itm-exits";
  exitsHost.setAttribute("aria-hidden", "true");
  stage.append(mark, body, sentence, live, exitsHost);
  root.appendChild(stage);

  let destroyed = false;
  let runtime = null;
  let stageScale = 1;
  let needsLayoutWidth = false;
  const records = [];
  const controller = new AbortController();

  function isReduced() {
    if (typeof options.reducedMotion === "boolean")
      return options.reducedMotion;
    return !!runtime?.prefersReduced;
  }

  function applyHeight() {
    const h = options.height;
    if (h === undefined || h === null || h === "") {
      root.style.aspectRatio = `${DESIGN_W} / ${DESIGN_H}`;
      root.style.height = "";
      root.removeAttribute("data-height");
      return;
    }
    root.style.aspectRatio = "auto";
    root.style.height = typeof h === "number" ? `${h}px` : String(h);
    root.setAttribute("data-height", "");
  }

  function layoutScale() {
    return stageScale > 0 && Number.isFinite(stageScale) ? stageScale : 1;
  }

  // Fractional text width in design px; the stage transform is divided out.
  function measureLayoutWidth(rec) {
    const width = rec.text.getBoundingClientRect().width / layoutScale();
    return Number.isFinite(width) && width > 0 ? width : 0;
  }

  function refreshWidths() {
    if (destroyed) return;
    if ((root.clientWidth || container.clientWidth || 0) <= 0) {
      needsLayoutWidth = true;
      return;
    }
    needsLayoutWidth = false;
    for (const rec of records) {
      // Mid-morph the text container animates its own width; leave that tween alone.
      if (rec.textTask.stop) continue;
      const target = measureLayoutWidth(rec) + FIXED_WIDTH;
      if (!(target > FIXED_WIDTH)) continue;
      if (rec.spring) rec.spring.target = target;
      else {
        rec.width = target;
        rec.btn.style.width = `${target}px`;
      }
    }
  }

  function resize() {
    if (destroyed) return;
    const rawW = root.clientWidth || container.clientWidth || 0;
    const effectiveW = rawW > 0 ? rawW : DESIGN_W;
    let scale;
    if (
      options.height !== undefined &&
      options.height !== null &&
      options.height !== ""
    ) {
      const rawH = root.clientHeight || 0;
      const effectiveH = rawH > 0 ? rawH : DESIGN_H;
      scale = Math.min(effectiveW / DESIGN_W, effectiveH / DESIGN_H);
    } else {
      scale = effectiveW / DESIGN_W;
    }
    if (!Number.isFinite(scale) || scale <= 0) scale = 1;
    stageScale = scale;
    stage.style.transform = `scale(${scale})`;
    if (rawW > 0 && needsLayoutWidth) refreshWidths();
  }

  function stopTask(stopRef) {
    if (stopRef.stop) {
      stopRef.stop();
      stopRef.stop = null;
    }
  }

  function stopTextTask(rec) {
    stopTask(rec.textTask);
  }

  function stopSpring(rec) {
    stopTask(rec.springTask);
    rec.spring = null;
  }

  function stopIconTask(rec) {
    stopTask(rec.iconTask);
  }

  function removeExitSpans(rec) {
    for (const el of rec.exitEls) el.remove();
    rec.exitEls = [];
  }

  function makeSpan(char) {
    const span = document.createElement("span");
    span.className = "itm-ch";
    span.setAttribute("aria-hidden", "true");
    span.textContent = char;
    return span;
  }

  function rebuildSpans(rec, value) {
    rec.text.replaceChildren();
    rec.spans = splitGraphemes(value).map((char) => {
      const span = makeSpan(char);
      rec.text.appendChild(span);
      return span;
    });
  }

  function itemOf(rec, index = rec.index) {
    return rec.group.items[index];
  }

  function refreshA11y(rec) {
    const items = rec.group.items;
    const current = items[rec.index].text;
    const next = items[(rec.index + 1) % items.length].text;
    rec.btn.setAttribute(
      "aria-label",
      `${rec.group.label}：${current}，下一项 ${next}`,
    );
  }

  function currentWords() {
    if (records.length < 3) return [];
    return records.map((rec) => itemOf(rec).text);
  }

  function refreshSentence() {
    const words = currentWords();
    if (words.length < 3) return;
    sentence.textContent = `A tool to create visual ${words[0]}, customize ${words[1]}, and build interfaces with ${words[2]}.`;
  }

  function announce() {
    const words = currentWords();
    if (words.length < 3) return;
    live.textContent = `当前选择：${words[0]}、${words[1]}、${words[2]}`;
  }

  function applyIconLayer(layer) {
    const offsetX = layer.item.offsetX || 0;
    layer.el.style.transform = `translate(${offsetX}px, 2.16px) rotate(${layer.angle}deg) scale(${layer.scale})`;
    layer.el.style.opacity = String(layer.opacity);
  }

  function makeIconLayer(item) {
    const el = document.createElement("div");
    el.className = "itm-layer";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = iconMarkup(item.icon, nextIconPrefix());
    return {
      el,
      item,
      angle: item.angle,
      scale: 1,
      opacity: 1,
      mode: "settled",
      done: false,
    };
  }

  function setIconInstant(rec, index) {
    stopIconTask(rec);
    for (const layer of rec.layers) layer.el.remove();
    const layer = makeIconLayer(itemOf(rec, index));
    applyIconLayer(layer);
    rec.icon.appendChild(layer.el);
    rec.layers = [layer];
  }

  function changeIcon(rec, targetIndex, direction, reduced) {
    if (reduced) {
      setIconInstant(rec, targetIndex);
      return;
    }
    stopIconTask(rec);
    // Drop earlier exit layers; only the current layer plus the new one remain.
    const kept = [];
    for (const layer of rec.layers) {
      if (layer.mode === "exit") layer.el.remove();
      else kept.push(layer);
    }
    rec.layers = kept;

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

    const newItem = itemOf(rec, targetIndex);
    const enter = makeIconLayer(newItem);
    enter.mode = "enter";
    enter.angle = newItem.angle - 16 * direction;
    enter.scale = 0.4;
    enter.opacity = 0;
    enter.startAt = now;
    applyIconLayer(enter);
    rec.icon.appendChild(enter.el);
    rec.layers.push(enter);

    const task = rec.iconTask;
    task.stop = runtime.add((frameNow) => {
      let active = false;
      for (const layer of rec.layers) {
        if (layer.mode === "exit") {
          const t = clamp01((frameNow - layer.startAt) / ICON_EXIT_MS);
          const e = easeOutCubic(t);
          layer.angle = lerp(layer.exitFrom.angle, layer.exitTo.angle, e);
          layer.scale = lerp(layer.exitFrom.scale, layer.exitTo.scale, e);
          layer.opacity = lerp(layer.exitFrom.opacity, layer.exitTo.opacity, e);
          if (t >= 1) {
            layer.el.remove();
            layer.done = true;
          } else {
            applyIconLayer(layer);
            active = true;
          }
        } else if (layer.mode === "enter") {
          const t = clamp01((frameNow - layer.startAt) / ICON_ENTER_MS);
          const base = layer.item.angle;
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
            applyIconLayer(layer);
          } else {
            applyIconLayer(layer);
            active = true;
          }
        }
      }
      rec.layers = rec.layers.filter((layer) => !layer.done);
      if (!active) {
        task.stop = null;
        return false;
      }
      return true;
    });
  }

  function startSpring(rec, target) {
    stopSpring(rec);
    const current =
      rec.width ||
      Number.parseFloat(rec.btn.style.width) ||
      measureLayoutWidth(rec) + FIXED_WIDTH;
    rec.spring = { x: current, v: 0, target, last: 0, started: false };
    const task = rec.springTask;
    task.stop = runtime.add((now) => {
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
        task.stop = null;
        return false;
      }
      return true;
    });
  }

  function setWidth(rec, target, instant) {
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

  function changeText(rec, reduced) {
    const newValue = itemOf(rec).text;
    if (reduced) {
      stopTextTask(rec);
      removeExitSpans(rec);
      rebuildSpans(rec, newValue);
      rec.text.style.width = "";
      rec.text.style.height = "";
      const target = measureLayoutWidth(rec) + FIXED_WIDTH;
      setWidth(rec, target, true);
      return;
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
    const computedText = getComputedStyle(rec.text);
    const stageRect = stage.getBoundingClientRect();
    const scale = layoutScale();
    const oldW =
      Number.parseFloat(computedText.width) || measureLayoutWidth(rec) || 0;
    const oldH =
      Number.parseFloat(computedText.height) ||
      rec.text.getBoundingClientRect().height / scale;

    stopTextTask(rec);
    removeExitSpans(rec);

    const newArr = splitGraphemes(newValue);
    const { newToOld, oldToNew } = pairGraphemes(oldArr, newArr);
    const newSpans = new Array(newArr.length);
    const retained = [];
    const exiting = [];

    for (let j = 0; j < newArr.length; j++) {
      if (newToOld.has(j)) {
        const i = newToOld.get(j);
        const span = oldSpans[i];
        span.style.transform = "";
        span.style.opacity = "";
        newSpans[j] = span;
        retained.push({ span, oldIndex: i, newIndex: j, info: oldInfo[i] });
      } else {
        newSpans[j] = makeSpan(newArr[j]);
      }
    }

    for (let i = 0; i < oldSpans.length; i++) {
      if (oldToNew.has(i)) continue;
      const span = oldSpans[i];
      const info = oldInfo[i];
      const localX = (info.cx - stageRect.left) / scale;
      const localY = (info.cy - stageRect.top) / scale;
      span.className = "itm-ch is-exit";
      span.style.transform = `translate(-50%, -50%) scale(${info.scale})`;
      span.style.opacity = String(info.opacity);
      span.style.left = `${localX}px`;
      span.style.top = `${localY}px`;
      exiting.push({ el: span, info, localX, localY });
    }

    rec.text.style.width = "auto";
    rec.text.style.height = "auto";
    rec.text.replaceChildren(...newSpans);
    if (exiting.length) exitsHost.append(...exiting.map((item) => item.el));
    rec.spans = newSpans;

    const newNaturalW = measureLayoutWidth(rec);
    const newNaturalH = rec.text.getBoundingClientRect().height / scale;

    // Measure the fresh layout with all in-flow spans at rest.
    const newCenters = newSpans.map((span) => {
      const rect = span.getBoundingClientRect();
      return { cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2 };
    });
    const deltaForNew = new Array(newArr.length);
    const entries = [];
    for (let j = 0; j < newArr.length; j++) {
      const retainedEntry = retained.find((entry) => entry.newIndex === j);
      if (retainedEntry) {
        const from = {
          x: (retainedEntry.info.cx - newCenters[j].cx) / scale,
          y: (retainedEntry.info.cy - newCenters[j].cy) / scale,
          scale: retainedEntry.info.scale,
          opacity: retainedEntry.info.opacity,
        };
        deltaForNew[j] = { x: from.x, y: from.y };
        entries.push({ el: newSpans[j], from });
      }
    }
    for (let j = 0; j < newArr.length; j++) {
      if (newToOld.has(j)) continue;
      let neighborDelta = { x: 0, y: 0 };
      let bestDistance = Infinity;
      for (let k = 0; k < newArr.length; k++) {
        if (!newToOld.has(k) || deltaForNew[k] === undefined) continue;
        const distance = Math.abs(k - j);
        if (distance < bestDistance) {
          bestDistance = distance;
          neighborDelta = deltaForNew[k];
        }
      }
      const from = {
        x: neighborDelta.x,
        y: neighborDelta.y,
        scale: 0.95,
        opacity: 0,
      };
      deltaForNew[j] = { x: from.x, y: from.y };
      entries.push({ el: newSpans[j], from });
    }

    for (const entry of entries) {
      entry.el.style.transform = `translate(${entry.from.x}px, ${entry.from.y}px) scale(${entry.from.scale})`;
      entry.el.style.opacity = String(entry.from.opacity);
    }

    // Exit letters drift toward the nearest retained node while shrinking to 0.95.
    const exitEntries = exiting.map((exit) => {
      let target = null;
      let best = Infinity;
      for (const entry of retained) {
        const center = newCenters[entry.newIndex];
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

    rec.text.style.width = `${oldW}px`;
    rec.text.style.height = `${oldH}px`;

    const start = performance.now();
    const task = rec.textTask;
    task.stop = runtime.add((now) => {
      const t = clamp01((now - start) / TEXT_MS);
      const e = easeText(t);
      for (const entry of entries) {
        const x = lerp(entry.from.x, 0, e);
        const y = lerp(entry.from.y, 0, e);
        const sc = lerp(entry.from.scale, 1, e);
        const op = lerp(entry.from.opacity, 1, e);
        entry.el.style.transform = `translate(${x}px, ${y}px) scale(${sc})`;
        entry.el.style.opacity = `${op}`;
      }
      for (const exit of exitEntries) {
        const x = exit.toX * e;
        const y = exit.toY * e;
        const sc = lerp(exit.from.scale, 0.95, e);
        const op = lerp(exit.from.opacity, 0, e);
        exit.el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${sc})`;
        exit.el.style.opacity = `${op}`;
      }
      rec.text.style.width = `${lerp(oldW, newNaturalW, e)}px`;
      rec.text.style.height = `${lerp(oldH, newNaturalH, e)}px`;
      if (t >= 1) {
        for (const entry of entries) {
          entry.el.style.transform = "";
          entry.el.style.opacity = "";
        }
        for (const exit of exitEntries) exit.el.remove();
        rec.exitEls = [];
        rec.text.style.width = "";
        rec.text.style.height = "";
        task.stop = null;
        return false;
      }
      return true;
    });

    const targetWidth = newNaturalW + FIXED_WIDTH;
    setWidth(rec, targetWidth, false);
  }

  function go(rec, targetIndex, direction) {
    if (destroyed || targetIndex === rec.index) return;
    rec.index = targetIndex;
    const reduced = isReduced();
    changeText(rec, reduced);
    changeIcon(rec, targetIndex, direction, reduced);
    refreshA11y(rec);
    refreshSentence();
    announce();
  }

  function buildRecord(groupIndex) {
    const group = GROUPS[groupIndex];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "itm-btn";
    const icon = document.createElement("span");
    icon.className = "itm-icon";
    icon.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.className = "itm-text";
    text.setAttribute("aria-hidden", "true");
    btn.append(icon, text);

    const rec = {
      groupIndex,
      group,
      index: group.initial,
      btn,
      icon,
      text,
      spans: [],
      layers: [],
      exitEls: [],
      width: 0,
      spring: null,
      springTask: { stop: null },
      textTask: { stop: null },
      iconTask: { stop: null },
    };

    btn.addEventListener(
      "click",
      () => {
        if (destroyed) return;
        const len = rec.group.items.length;
        go(rec, (rec.index + 1) % len, 1);
      },
      { signal: controller.signal },
    );
    btn.addEventListener(
      "keydown",
      (event) => {
        if (destroyed) return;
        const len = rec.group.items.length;
        const key = event.key;
        if (key === "ArrowRight") {
          event.preventDefault();
          go(rec, (rec.index + 1) % len, 1);
        } else if (key === "ArrowLeft") {
          event.preventDefault();
          go(rec, (rec.index - 1 + len) % len, -1);
        } else if (key === "Home") {
          event.preventDefault();
          if (rec.index !== 0) go(rec, 0, -1);
        } else if (key === "End") {
          event.preventDefault();
          if (rec.index !== len - 1) go(rec, len - 1, 1);
        }
      },
      { signal: controller.signal },
    );
    return rec;
  }

  function addLine(beforeText, groupIndex, afterText) {
    const line = document.createElement("p");
    line.className = "itm-line";
    const before = document.createElement("span");
    before.className = "itm-fixed";
    before.setAttribute("aria-hidden", "true");
    before.textContent = beforeText;
    line.appendChild(before);
    const rec = buildRecord(groupIndex);
    line.appendChild(rec.btn);
    if (afterText) {
      const after = document.createElement("span");
      after.className = "itm-fixed";
      after.setAttribute("aria-hidden", "true");
      after.textContent = afterText;
      line.appendChild(after);
    }
    body.appendChild(line);
    records.push(rec);
  }

  addLine("A tool to create visual ", 0, ",");
  addLine("customize ", 1, ", and build");
  addLine("interfaces with ", 2, ".");

  container.appendChild(root);

  runtime = new MotionRuntime(root, {
    onResize: () => resize(),
    onFonts: () => handleFonts(),
    onMotionChange: (reduced) => {
      if (destroyed) return;
      if (typeof options.reducedMotion === "boolean") return;
      root.setAttribute("data-reduced", reduced ? "true" : "false");
      if (reduced) snapAll();
    },
  });

  function snapAll() {
    for (const rec of records) {
      stopTextTask(rec);
      removeExitSpans(rec);
      rebuildSpans(rec, itemOf(rec).text);
      rec.text.style.width = "";
      rec.text.style.height = "";
      stopSpring(rec);
      const measured = measureLayoutWidth(rec);
      if (measured > 0) {
        const width = measured + FIXED_WIDTH;
        rec.width = width;
        rec.btn.style.width = `${width}px`;
      } else {
        needsLayoutWidth = true;
      }
      setIconInstant(rec, rec.index);
    }
  }

  function handleFonts() {
    refreshWidths();
  }

  applyHeight();
  root.setAttribute("data-reduced", isReduced() ? "true" : "false");
  resize();

  for (const rec of records) {
    rebuildSpans(rec, itemOf(rec).text);
    rec.index = rec.group.initial;
    setIconInstant(rec, rec.index);
    const width = measureLayoutWidth(rec) + FIXED_WIDTH;
    rec.width = width;
    rec.btn.style.width = `${width}px`;
    refreshA11y(rec);
  }
  if ((root.clientWidth || container.clientWidth || 0) <= 0) {
    needsLayoutWidth = true;
  }
  refreshSentence();

  function update(nextOptions = {}) {
    if (destroyed || !nextOptions) return;
    if ("height" in nextOptions) {
      options.height = nextOptions.height;
      applyHeight();
      resize();
    }
    if ("reducedMotion" in nextOptions) {
      options.reducedMotion = nextOptions.reducedMotion;
      const reduced = isReduced();
      root.setAttribute("data-reduced", reduced ? "true" : "false");
      if (reduced) snapAll();
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    controller.abort();
    for (const rec of records) {
      stopTextTask(rec);
      stopSpring(rec);
      stopIconTask(rec);
    }
    runtime?.dispose();
    runtime = null;
    root.remove();
    records.length = 0;
  }

  return { element: root, update, destroy };
}

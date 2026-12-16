// 首页「流光」背景：虚化的绿蓝光斑与暖白光池，指针移动时折射光层并唤醒星光涟漪。
const W = 1600;
const H = 1000;
const TAU = Math.PI * 2;

type Brush = CanvasRenderingContext2D;
type Random = () => number;
type Stop = [number, string];

function seeded(seed: number): Random {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function surface(width = W, height = H) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, brush: canvas.getContext("2d")! };
}

function glow(
  g: Brush,
  x: number,
  y: number,
  rx: number,
  ry: number,
  stops: Stop[],
  angle = 0,
) {
  g.save();
  g.translate(x, y);
  if (angle) g.rotate(angle);
  g.scale(1, ry / rx);
  const fill = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  for (const [at, color] of stops) fill.addColorStop(at, color);
  g.fillStyle = fill;
  g.beginPath();
  g.arc(0, 0, rx, 0, TAU);
  g.fill();
  g.restore();
}

function paintBase(r: Random) {
  const { canvas, brush: g } = surface();
  const wash = g.createLinearGradient(0, 0, W, 0);
  wash.addColorStop(0, "#c9dcb5");
  wash.addColorStop(0.24, "#dbe5c8");
  wash.addColorStop(0.46, "#edf0dd");
  wash.addColorStop(0.62, "#dbe7de");
  wash.addColorStop(0.82, "#bdd4b5");
  wash.addColorStop(1, "#a9c5a5");
  g.fillStyle = wash;
  g.fillRect(0, 0, W, H);

  // 中央偏右的淡蓝水光柱，底部与边缘被暖光冲淡。
  const column = g.createLinearGradient(W * 0.38, 0, W * 0.74, 0);
  column.addColorStop(0, "rgba(176,211,234,0)");
  column.addColorStop(0.3, "rgba(173,208,232,.5)");
  column.addColorStop(0.52, "rgba(148,196,229,.72)");
  column.addColorStop(0.74, "rgba(186,217,237,.4)");
  column.addColorStop(1, "rgba(186,217,237,0)");
  g.fillStyle = column;
  g.fillRect(W * 0.38, 0, W * 0.36, H);

  for (let i = 0; i < 17; i++) {
    glow(
      g,
      W * (0.47 + r() * 0.17),
      H * (0.08 + r() * 0.8),
      2.5 + r() * 5,
      30 + r() * 140,
      [
        [0, `rgba(244,251,255,${0.16 + r() * 0.2})`],
        [1, "rgba(244,251,255,0)"],
      ],
    );
  }

  glow(g, W * 0.33, H * 0.53, W * 0.3, H * 0.5, [
    [0, "rgba(252,246,214,.92)"],
    [0.45, "rgba(250,243,211,.55)"],
    [1, "rgba(250,243,211,0)"],
  ]);
  glow(g, W * 0.3, H * 0.27, W * 0.19, H * 0.3, [
    [0, "rgba(255,251,232,.7)"],
    [1, "rgba(255,251,232,0)"],
  ]);
  for (const [x, y, rx, ry, alpha] of [
    [0.84, 0.4, 0.25, 0.36, 0.55],
    [0.78, 0.75, 0.3, 0.32, 0.42],
    [0.08, 0.16, 0.2, 0.3, 0.5],
  ] as const) {
    glow(g, W * x, H * y, W * rx, H * ry, [
      [0, `rgba(158,188,138,${alpha})`],
      [1, "rgba(158,188,138,0)"],
    ]);
  }

  for (let i = 0; i < 4; i++) {
    glow(
      g,
      W * (0.4 + i * 0.06),
      H * (0.42 + i * 0.04),
      W * 0.3,
      H * 0.06,
      [
        [0, "rgba(255,255,245,.18)"],
        [1, "rgba(255,255,245,0)"],
      ],
      -0.9 + i * 0.12,
    );
  }

  for (const [x, y, rx, ry, angle, color, alpha] of [
    [0.46, 0.42, 0.085, 0.03, -0.7, "154,182,130", 0.42],
    [0.7, 0.36, 0.09, 0.038, -0.3, "150,178,126", 0.4],
    [0.75, 0.57, 0.07, 0.028, 0.5, "147,173,124", 0.4],
    [0.24, 0.33, 0.08, 0.028, -0.5, "166,191,142", 0.34],
    [0.62, 0.72, 0.075, 0.026, -0.35, "164,189,140", 0.3],
    [0.9, 0.62, 0.09, 0.035, 0.7, "140,168,120", 0.4],
  ] as const) {
    glow(
      g,
      W * x,
      H * y,
      W * rx,
      W * ry,
      [
        [0, `rgba(${color},${alpha})`],
        [0.55, `rgba(${color},${alpha * 0.72})`],
        [1, `rgba(${color},0)`],
      ],
      angle,
    );
  }

  for (const [x, y, rad, alpha, tint] of [
    [0.565, 0.535, 0.028, 0.95, "255,255,250"],
    [0.522, 0.478, 0.013, 0.7, "255,255,250"],
    [0.612, 0.6, 0.036, 0.55, "255,255,250"],
    [0.588, 0.405, 0.014, 0.55, "255,252,236"],
    [0.555, 0.65, 0.02, 0.35, "250,252,255"],
    [0.635, 0.44, 0.012, 0.45, "255,250,228"],
    [0.3, 0.62, 0.02, 0.3, "255,252,232"],
    [0.42, 0.3, 0.012, 0.35, "255,252,235"],
    [0.73, 0.48, 0.016, 0.22, "245,250,238"],
    [0.2, 0.48, 0.015, 0.25, "255,250,230"],
  ] as const) {
    glow(g, W * x, H * y, W * rad, W * rad, [
      [0, `rgba(${tint},${alpha})`],
      [0.5, `rgba(${tint},${alpha * 0.5})`],
      [1, `rgba(${tint},0)`],
    ]);
  }

  const mist = g.createLinearGradient(0, H * 0.62, 0, H);
  mist.addColorStop(0, "rgba(243,247,236,0)");
  mist.addColorStop(1, "rgba(243,247,236,.7)");
  g.fillStyle = mist;
  g.fillRect(0, H * 0.62, W, H * 0.38);

  // 细颗粒抵消大面积渐变的色带。
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.05)" : "rgba(92,116,96,.035)";
    g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2);
  }
  return canvas;
}

function paintMid(r: Random) {
  const { canvas, brush: g } = surface();
  for (let i = 0; i < 26; i++) {
    const rad = 4 + r() ** 2 * 34;
    const bright = 0.12 + r() * 0.3;
    const tone =
      r() > 0.72 ? "226,243,252" : r() > 0.4 ? "255,246,210" : "255,255,250";
    glow(g, W * (0.12 + r() * 0.78), H * (0.12 + r() * 0.76), rad, rad, [
      [0, `rgba(${tone},${bright})`],
      [0.55, `rgba(${tone},${bright * 0.55})`],
      [1, `rgba(${tone},0)`],
    ]);
  }
  for (const [x, y, rx, ry, angle, alpha] of [
    [0.47, 0.42, 0.07, 0.024, -0.7, 0.32],
    [0.71, 0.37, 0.075, 0.03, -0.3, 0.28],
  ] as const) {
    glow(
      g,
      W * x,
      H * y,
      W * rx,
      W * ry,
      [
        [0, `rgba(140,170,118,${alpha})`],
        [0.6, `rgba(140,170,118,${alpha * 0.6})`],
        [1, "rgba(140,170,118,0)"],
      ],
      angle,
    );
  }
  for (let i = 0; i < 8; i++) {
    glow(
      g,
      W * (0.49 + r() * 0.13),
      H * (0.12 + r() * 0.55),
      3 + r() * 4,
      50 + r() * 120,
      [
        [0, `rgba(248,252,255,${0.2 + r() * 0.22})`],
        [1, "rgba(248,252,255,0)"],
      ],
    );
  }
  return canvas;
}

function sparkSprite(tint: string) {
  const { canvas, brush: g } = surface(64, 64);
  const fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fill.addColorStop(0, `rgba(${tint},1)`);
  fill.addColorStop(0.22, `rgba(${tint},.6)`);
  fill.addColorStop(0.55, `rgba(${tint},.16)`);
  fill.addColorStop(1, `rgba(${tint},0)`);
  g.fillStyle = fill;
  g.fillRect(0, 0, 64, 64);
  return canvas;
}

type Spark = {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  alpha: number;
  sprite: number;
};

const TINTS = ["255,254,244", "255,247,214", "226,242,254", "235,249,232"];

function paintSparks(r: Random): Spark[] {
  return Array.from({ length: 64 }, () => {
    const depth = r();
    return {
      x: W * (0.06 + r() * 0.88),
      y: H * (0.08 + r() * 0.84),
      r: 2.2 + depth ** 2.2 * 20,
      phase: r() * TAU,
      speed: 0.5 + r() * 1.1,
      alpha: 0.12 + r() * 0.34,
      sprite: Math.floor(r() * TINTS.length),
    };
  });
}

export function mountScene(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  const brush: Brush = context;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const base = paintBase(seeded(20261216));
  const mid = paintMid(seeded(776));
  const sparks = paintSparks(seeded(4242));
  const sprites = TINTS.map(sparkSprite);

  let width = 0;
  let height = 0;
  let ratio = 1;
  let clock = 0;
  let presence = 0;
  let hovering = false;
  let frame = 0;
  let last = 0;
  let paintedAt = 0;
  let alive = true;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  function paint(t: number) {
    const vw = width;
    const vh = height;
    brush.setTransform(ratio, 0, 0, ratio, 0, 0);
    brush.globalCompositeOperation = "source-over";
    brush.globalAlpha = 1;
    const scale = Math.max(vw / W, vh / H) * 1.08;
    const dw = W * scale;
    const dh = H * scale;
    const ox = (vw - dw) / 2;
    const oy = (vh - dh) / 2;
    brush.drawImage(base, ox + pointer.x * 5, oy + pointer.y * 4, dw, dh);
    brush.drawImage(mid, ox - pointer.x * 12, oy - pointer.y * 8, dw, dh);

    const cx = (pointer.x * 0.5 + 0.5) * vw;
    const cy = (pointer.y * 0.5 + 0.5) * vh;
    const unit = Math.min(vw, vh);
    const reach = unit * 0.34;

    // 星光微粒：靠近指针时被轻轻牵引、变亮并微微摆动。
    brush.globalCompositeOperation = "screen";
    for (const s of sparks) {
      const sx = ox + s.x * scale - pointer.x * 18;
      const sy = oy + s.y * scale - pointer.y * 12;
      const dx = sx - cx;
      const dy = sy - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const near = Math.max(0, 1 - dist / reach);
      const twinkle = 0.62 + 0.38 * Math.sin(t * s.speed + s.phase);
      const pull = near * near * 14;
      const wobbleX = Math.sin(t * s.speed * 0.7 + s.phase) * (1 + near * 4);
      const wobbleY =
        Math.cos(t * s.speed * 0.9 + s.phase * 1.3) * (1 + near * 4);
      const px = sx - (dx / dist) * pull + wobbleX;
      const py = sy - (dy / dist) * pull + wobbleY;
      const size = s.r * scale * (1 + near * 0.35);
      brush.globalAlpha = Math.min(
        1,
        s.alpha * twinkle * (0.55 + presence * 0.45) +
          near * near * 0.5 * presence,
      );
      if (brush.globalAlpha <= 0.005) continue;
      brush.drawImage(
        sprites[s.sprite],
        px - size,
        py - size,
        size * 2,
        size * 2,
      );
    }
    brush.globalAlpha = 1;

    if (presence > 0.01) {
      glow(brush, cx, cy, unit * 0.34, unit * 0.28, [
        [0, `rgba(255,251,228,${0.3 * presence})`],
        [0.45, `rgba(255,249,222,${0.12 * presence})`],
        [1, "rgba(255,249,222,0)"],
      ]);
      // 水面涟漪：几圈随指针浮动的光圈，边缘融入背景。
      const stroke = brush.createRadialGradient(
        cx,
        cy,
        unit * 0.02,
        cx,
        cy,
        unit * 0.33,
      );
      stroke.addColorStop(0, `rgba(255,255,246,${0.26 * presence})`);
      stroke.addColorStop(0.5, `rgba(255,255,242,${0.14 * presence})`);
      stroke.addColorStop(1, "rgba(255,255,242,0)");
      brush.strokeStyle = stroke;
      brush.lineCap = "round";
      for (let i = 0; i < 5; i++) {
        const k = (i + 0.6) / 5;
        const rx = unit * 0.33 * k;
        const ry = rx * (0.32 + 0.05 * Math.sin(t * 0.8 + i * 1.4));
        brush.lineWidth = 1.1 + (1 - k) * 1.5;
        brush.beginPath();
        for (let a = 0; a <= 48; a++) {
          const ang = (a / 48) * TAU;
          const wobble =
            1 +
            0.05 * Math.sin(ang * 3 + t * 1.4 + i * 1.3) +
            0.028 * Math.sin(ang * 5 - t * 0.9 + i * 0.7);
          const x = cx + Math.cos(ang) * rx * wobble + pointer.x * 5 * k;
          const y = cy + Math.sin(ang) * ry * wobble;
          if (a === 0) brush.moveTo(x, y);
          else brush.lineTo(x, y);
        }
        brush.closePath();
        brush.stroke();
      }
    }
    brush.globalCompositeOperation = "source-over";
  }

  function tick(now: number) {
    frame = 0;
    if (!alive) return;
    const dt = Math.min(48, now - (last || now)) || 16.7;
    last = now;
    clock += dt / 1000;
    const ease = 1 - Math.pow(0.002, dt / 1000);
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;
    presence +=
      ((hovering ? 1 : 0) - presence) * (1 - Math.pow(0.01, dt / 1000));
    const moving =
      Math.abs(pointer.tx - pointer.x) > 0.0015 ||
      Math.abs(pointer.ty - pointer.y) > 0.0015 ||
      Math.abs((hovering ? 1 : 0) - presence) > 0.01;
    if (now - paintedAt >= 28 || !moving) {
      paintedAt = now;
      paint(clock);
    }
    if ((hovering || moving) && !document.hidden)
      frame = requestAnimationFrame(tick);
  }

  function wake() {
    if (!alive || reduce || frame || document.hidden) return;
    frame = requestAnimationFrame(tick);
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    if (!frame) paint(clock);
  }

  function move(event: PointerEvent) {
    pointer.tx = Math.max(-1.2, Math.min(1.2, (event.clientX / width) * 2 - 1));
    pointer.ty = Math.max(
      -1.2,
      Math.min(1.2, (event.clientY / height) * 2 - 1),
    );
    hovering = true;
    wake();
  }

  function leave() {
    hovering = false;
    pointer.tx = 0;
    pointer.ty = 0;
    wake();
  }

  function release(event: PointerEvent) {
    if (event.pointerType === "touch") leave();
  }

  function out(event: PointerEvent) {
    if (!event.relatedTarget) leave();
  }

  function visibility() {
    if (document.hidden && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (!document.hidden && hovering) wake();
  }

  resize();
  window.addEventListener("resize", resize);
  if (!reduce) {
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", release);
    window.addEventListener("blur", leave);
    document.addEventListener("pointerout", out);
    document.addEventListener("visibilitychange", visibility);
  }

  return () => {
    alive = false;
    if (frame) cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", release);
    window.removeEventListener("blur", leave);
    document.removeEventListener("pointerout", out);
    document.removeEventListener("visibilitychange", visibility);
  };
}

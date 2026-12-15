// Seeded alpine landscape reflected one scanline at a time.
export function landscape(index = 0) {
  let seed = 1224;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const c = document.createElement("canvas");
  c.width = 1800;
  c.height = 1100;
  const g = c.getContext("2d")!;
  const draw = [null, coast, meadow, aurora][index];
  if (draw) draw(g, random);
  else {
    const sky = g.createLinearGradient(0, 0, 0, 1100);
    [
      "#315786",
      "#8298c4",
      "#f9adac",
      "#ffdfb9",
      "#feada1",
      "#586f9a",
      "#213d61",
    ].forEach((color, i) => sky.addColorStop(i / 6, color));
    g.fillStyle = sky;
    g.fillRect(0, 0, 1800, 1100);
    const sun = g.createRadialGradient(706, 385, 45, 706, 385, 360);
    sun.addColorStop(0, "#fff4b8");
    sun.addColorStop(1, "#ffc79e00");
    g.fillStyle = sun;
    g.fillRect(0, 0, 1800, 700);
    g.fillStyle = "#fffbd8";
    g.beginPath();
    g.arc(706, 385, 48, 0, 7);
    g.fill();
    ["#eea696", "#ce8c99", "#977e9e", "#646d94", "#34577c", "#173e62"].forEach(
      (fill, i) => {
        g.fillStyle = fill;
        g.beginPath();
        g.moveTo(0, 650);
        let rough = 0;
        for (let x = 0; x <= 1800; x++) {
          rough = rough * 0.98 + (random() - 0.5) * 3;
          const y =
            433 +
            i * 46 -
            Math.abs(x - 715) / 5.6 +
            50 * Math.sin(x / 188 + i * 2) +
            17 * Math.cos(x / 67 + i) +
            rough +
            8 * Math.cos(x / 28);
          g.lineTo(
            x,
            Math.min(650, y - (i >= 4 && y < 644 ? random() * (i - 3) * 8 : 0)),
          );
        }
        g.lineTo(1800, 650);
        g.fill();
      },
    );
    for (let y = 0; y < 450; y++) {
      g.globalAlpha = 0.8 - y / 960;
      const dx = (random() - 0.5) * (4 + y * 0.12);
      g.drawImage(c, 0, 649 - y, 1800, 1, dx - 18, 650 + y, 1836, 1);
      for (let i = 0; i < 7; i++) {
        const x = random() * 1800,
          gold = Math.abs(x - 706) < random() * (40 + y * 0.45);
        g.fillStyle = gold ? "#fff7bb" : "#fbd7ca48";
        g.fillRect(x, 650 + y, random() * (10 + y * 0.13), gold ? 2 : 1);
      }
    }
    g.globalAlpha = 1;
    function shape(color: string, path: string) {
      g.fillStyle = color;
      g.fill(new Path2D(path));
    }
    shape(
      "#344562",
      "M749 220q12 -3 19 4q3 -10 21 -15q-17 8 -19 20q-10 -9 -21 -9M802 183q10 0 15 6q6 -8 15 -7q-9 3 -15 11q-6 -7 -15 -10M853 229q7 -1 10 3q4 -6 12 -7l-12 11Z",
    );
    g.translate(816, 742);
    shape("#fff5dc", "M0 0V-75L-34 0Z M4 -57V0H23Z");
    shape("#263c57", "M-39 4H30L19 12H-28Z");
    shape("#fff5dc88", "M-32 18H14L-2 23H-22ZM-21 28H4L-14 32Z");
  }
  const pixels = g.getImageData(0, 0, 1800, 1100);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const noise = (random() - 0.5) * 13;
    for (let k = 0; k < 3; k++) pixels.data[i + k] += noise;
  }
  g.putImageData(pixels, 0, 0);
  return c.toDataURL("image/jpeg", 0.94);
}

export const scenes = ["山湖日落", "晴海灯塔", "风吹麦浪", "极光松林"];
type Brush = CanvasRenderingContext2D;
type Random = () => number;

function wash(g: Brush, top: number, bottom: number, ...colors: string[]) {
  const grad = g.createLinearGradient(0, top, 0, bottom);
  colors.forEach((color, i) =>
    grad.addColorStop(i / (colors.length - 1), color),
  );
  g.fillStyle = grad;
  g.fillRect(0, top, 1800, bottom - top);
}
function paint(g: Brush, color: string, path: string) {
  g.fillStyle = color;
  g.fill(new Path2D(path));
}
function disc(g: Brush, x: number, y: number, r: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}
function clouds(g: Brush, r: Random) {
  for (const [x, y, w] of [
    [130, 173, 220],
    [620, 255, 167],
    [1120, 223, 300],
    [1550, 115, 185],
    [238, 404, 130],
    [990, 430, 90],
  ]) {
    for (let i = 0; i < 115; i++) {
      const dx = r() * 2 - 1;
      g.fillStyle = "rgba(255,253,244,.085)";
      g.beginPath();
      g.ellipse(
        x + w * dx,
        y - r() * w * 0.18 * (1 - dx * dx),
        w * (0.06 + r() * 0.29),
        w * (0.01 + 0.1 * r() * (1 - dx * dx)),
        0,
        0,
        7,
      );
      g.fill();
    }
  }
}
function coast(g: Brush, r: Random) {
  wash(g, 0, 602, "#235493", "#60b9df", "#e6fbf2");
  clouds(g, r);
  wash(g, 600, 1100, "#206994", "#25aeb6", "#85e6cd", "#09718c");
  paint(
    g,
    "#6a9bad",
    "M0 506Q150 522 260 566T560 600H0Z M1000 600Q1240 476 1480 520T1800 420V600Z",
  );
  for (let i = 0; i < 6400; i++) {
    const x = r() * 1800,
      y = 600 + r() * 500;
    g.fillStyle = r() > 0.47 ? "#ddfff737" : "#07558f20";
    g.fillRect(x, y, 3 + r() * (y - 530) * 0.14, 1 + r() * 2);
  }
  paint(
    g,
    "#254967",
    "M0 570L320 621 543 592 770 551 902 594 916 664 988 688 1003 724 1060 751 680 784 390 900 0 922Z",
  );
  paint(
    g,
    "#43747a",
    "M0 570L320 611 543 582 770 543 902 588 855 641 772 633 677 709 476 763 0 778Z",
  );
  paint(g, "#85aa68", "M0 538Q290 626 550 568T912 595Q770 574 583 654T0 751Z");
  paint(g, "#fff5dc", "M728 566L748 361H790L811 566Z");
  paint(
    g,
    "#ce4839",
    "M743 411H795L799 452H739Z M734 500H804L808 538H730Z M730 336L769 304L808 336Z",
  );
  paint(g, "#082c5155", "M773 361H790L811 566H776Z");
  paint(
    g,
    "#1d384c",
    "M735 354H803V366H735Z M741 334H797V357H741Z M766 285H771V323H766Z M762 468H772V486H762Z M760 545H773V566H760Z",
  );
  g.fillStyle = "#ffe9a5";
  g.fillRect(748, 337, 18, 16);
  g.fillRect(771, 337, 18, 16);
  for (let i = 0; i < 5; i++) {
    g.save();
    g.translate(890 + r() * 180, 310 + r() * 117);
    g.rotate(r() - 0.6);
    paint(g, "#204963", "M-23 0Q-7 -2 0 6Q6 -4 22 -4Q8 0 0 11Q-6 3 -23 0");
    g.restore();
  }
  for (let i = 0; i < 4; i++) {
    g.strokeStyle = "#e0ffff88";
    g.lineWidth = 3 + i * 2;
    g.beginPath();
    for (let x = 0; x < 1800; x += 3)
      g.lineTo(
        x,
        1080 + i * 31 - x * 0.21 + 18 * Math.sin(x / 90 + i) + r() * 6,
      );
    g.stroke();
  }
}
function meadow(g: Brush, r: Random) {
  wash(g, 0, 720, "#496fa1", "#94bfd3", "#ffe8b2");
  clouds(g, r);
  for (const [x, y, s, color] of [
    [565, 340, 0.36, "#fbb25c"],
    [969, 305, 0.48, "#6b838d"],
    [759, 208, 1, "#d85439"],
  ] as const) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    paint(
      g,
      color,
      "M-83 0C-83 -104 83 -104 83 0Q83 41 15 107H-15Q-83 41 -83 0",
    );
    paint(
      g,
      "#fff2c7",
      "M0 -78Q-101 -72 -11 107H-5Q-47 -66 0 -78M0 -78Q101 -72 11 107H5Q47 -66 0 -78",
    );
    paint(g, "#7b431b36", "M-46 -62Q-108 8 39 80L15 107H-15Q-132 -11 -46 -62");
    paint(g, "#644335", "M-15 106H15L10 113H-10Z M-11 121H11L8 137H-8Z");
    g.restore();
  }
  ["#8fa999", "#638a74", "#a3ac57", "#e5af47", "#c48932", "#f5c359"].forEach(
    (color, i) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, 1100);
      for (let x = 0; x <= 1800; x += 2) {
        const y =
          572 +
          i * 67 +
          65 * Math.sin(x / 280 + i * 1.7) +
          25 * Math.cos(x / 144 + i) +
          r() * 5;
        g.lineTo(x, y);
      }
      g.lineTo(1800, 1100);
      g.fill();
    },
  );
  for (let i = 0; i < 2800; i++) {
    const x = r() * 1800,
      y = 934 + r() * 250;
    g.save();
    g.translate(x, y);
    g.rotate(0.14 + r() * 0.56);
    const s = 0.35 + (y - 925) / 210;
    g.scale(s, s);
    g.fillStyle = ["#ffdd7b", "#8f5429", "#bc7626", "#f4bb44"][i % 4];
    g.fillRect(0, -60, 1.4, 65);
    for (let j = 0; j < 9; j++) {
      g.beginPath();
      g.ellipse(j % 2 ? 3 : -2, -54 - j * 3, 2, 7, j % 2 ? 0.54 : -0.54, 0, 7);
      g.fill();
    }
    g.restore();
  }
}
function aurora(g: Brush, r: Random) {
  wash(g, 0, 1100, "#081333", "#1c3366", "#7774a5", "#ffb7c2");
  for (let i = 0; i < 1400; i++)
    disc(g, r() * 1800, r() * 650, r() ** 4 * 1.65 + 0.24, "#ebffffbc");
  g.globalCompositeOperation = "screen";
  for (let i = 0; i < 3; i++) {
    for (let x = 0; x < 1800; x++) {
      const y =
        310 +
        100 * i +
        125 * Math.sin(x / 305 + i * 0.4) +
        55 * Math.sin(x / 123 + i * 0.5);
      const grad = g.createLinearGradient(x, y - 360, x, y + 60);
      grad.addColorStop(0, "#5260ff00");
      grad.addColorStop(0.42, "#7050f628");
      grad.addColorStop(0.8, i === 1 ? "#58ffc5bd" : "#4cf6f373");
      grad.addColorStop(1, "#28d98a00");
      g.globalAlpha = 0.48 + 0.19 * Math.sin(x / 24) + r() * 0.23;
      g.fillStyle = grad;
      g.fillRect(x, y - 360, 1, 420);
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  disc(g, 772, 203, 45, "#fffce4");
  paint(
    g,
    "#9eadd7",
    "M0 689L205 521L422 672L580 607L667 633L827 440L1050 629L1200 551L1480 657L1800 418V1100H0Z",
  );
  paint(
    g,
    "#435684",
    "M0 710L205 521L171 607L211 585L156 665L422 672L580 607L542 668L663 640L827 440L783 548L825 526L768 620L873 584L1050 629L1200 551L1130 675L1480 657L1800 418V1100H0Z",
  );
  ["#313e6c", "#192b50", "#0c1a37", "#05132a"].forEach((color, i) => {
    const hill = (x: number) => 742 + i * 92 + 72 * Math.sin(x / 300 + i * 2);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, 1100);
    for (let x = 0; x <= 1800; x += 5) g.lineTo(x, hill(x));
    g.lineTo(1800, 1100);
    g.fill();
    for (let x = 0; x < 1800; x += 5 + i * 6) {
      const y = hill(x) + 12,
        h = (0.3 + r()) * (33 + 15 * i * i);
      for (let j = 0; j < 6; j++) {
        const w = h * (0.045 + j * 0.022),
          t = y - h + j * h * 0.123;
        g.beginPath();
        g.moveTo(x, t);
        g.lineTo(x - w, t + h * 0.39);
        g.lineTo(x + w, t + h * 0.39);
        g.fill();
      }
    }
  });
}

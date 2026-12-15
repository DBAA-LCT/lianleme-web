// Seeded alpine landscape reflected one scanline at a time.
export function landscape() {
  let seed = 1224;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const c = document.createElement("canvas");
  c.width = 1800;
  c.height = 1100;
  const g = c.getContext("2d")!;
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
  const pixels = g.getImageData(0, 0, 1800, 1100);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const noise = (random() - 0.5) * 13;
    for (let k = 0; k < 3; k++) pixels.data[i + k] += noise;
  }
  g.putImageData(pixels, 0, 0);
  return c.toDataURL("image/jpeg", 0.94);
}

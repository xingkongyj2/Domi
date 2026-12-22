import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { silhouettes, pigments } from "../src/components/tuanzi/artwork.ts";
import { TUANZI_COLORS } from "../shared/tuanzi-bodies.ts";
const { createCanvas: surface, Path2D } = createRequire(import.meta.url)("@napi-rs/canvas");
const { min, max, abs, round, floor, exp } = Math;
const mix = (a, b, q) => a + (b - a) * q,
  clamp = (x, a = 0, b = 1) => min(b, max(x, a));
const hex = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
function blur(source, n, rad) {
  const tmp = new Float32Array(source),
    dest = new Float32Array(source.length);
  const box = (a, b) => {
    const q = 1 / (2 * rad + 1);
    for (let y = 0; y < n; y++) {
      let s = 0,
        of = y * n;
      for (let x = 0; x < rad; x++) s += a[of + x];
      for (let x = 0; x < n; x++) {
        if (x + rad < n) s += a[of + x + rad];
        if (x > rad) s -= a[of + x - rad - 1];
        b[x * n + y] = s * q;
      }
    }
  };
  for (let i = 0; i < 3; i++) {
    box(tmp, dest);
    box(dest, tmp);
  }
  return tmp;
}
function flock(ctx, pixels, mask, normal, n, random) {
  ctx.resetTransform();
  ctx.lineCap = "round";
  const step = round(n / 64);
  for (let i = 0; i < n * n * 0.74; i++) {
    const x = floor(random() * n);
    const y = floor(random() * n);
    const k = x + y * n;
    if (mask[k] < 0.75) continue;
    const nx = normal[k - step] - normal[k + step];
    const ny = normal[k - step * n] - normal[k + step * n];
    const curl = Math.sin(y * 0.18 + Math.cos(x * 0.37)) + 0.6 * Math.cos(x * 0.23 + y * 0.11);
    const angle = Math.atan2(ny + 0.2, nx + 0.19 * curl) + (random() - 0.5) * 2.1;
    const length = (0.7 + 3.1 * random() ** 2) * n / 256;
    const dx = length * Math.cos(angle), dy = length * Math.sin(angle);
    const light = (random() + random() - 0.92) * 102 + (dy < 0 ? 10 : 0);
    const channel = (i) => round(clamp(pixels[4 * k + i] + light, 0, 255));
    ctx.strokeStyle = `rgba(${channel(0)},${channel(1)},${channel(2)},${0.24 + random() * 0.42})`;
    ctx.lineWidth = 0.41 + random() * 0.63;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + dx * 0.5 + 0.53, y + dy * 0.5 - 0.56, x + dx, y + dy);
    ctx.stroke();
  }
}

function skin(ch, n, fur) {
  const cv = surface(n, n),
    g = cv.getContext("2d"),
    d = n / 256;
  g.translate(n / 2, n / 2);
  g.scale(d, d);
  g.fill(new Path2D(ch.form));
  const data = g.getImageData(0, 0, n, n),
    buf = data.data,
    mask = new Float32Array(n * n),
    palette = ch.colors.map(hex);
  for (let i = 0; i < mask.length; i++) mask[i] = buf[i * 4 + 3] / 255;
  const fine = blur(mask, n, round(4 * d)),
    med = blur(mask, n, round(17 * d)),
    diff = blur(mask, n, round(38 * d));
  let seed = 58495;
  function noise() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const m = round(4 * d),
    b = round(14 * d),
    l = round(22 * d);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      if (!mask[k]) continue;
      const x = (i - n * 0.5) / (d * 100),
        y = (j - n * 0.5) / (d * 100);
      const nx =
        0.24 * (fine[k + m] - fine[k - m]) + 0.52 * (med[k + b] - med[k - b]) + 0.59 * (diff[k + l] - diff[k - l]);
      const ny =
        0.24 * (fine[k + n * m] - fine[k - n * m]) +
        0.52 * (med[k + n * b] - med[k - n * b]) +
        0.59 * (diff[min(n * n - 1, k + n * l)] - diff[max(0, k - n * l)]);
      const lum = nx * 0.48 + ny * 0.87,
        shade = clamp(
          1.92 +
            x * 0.265 +
            y * 0.72 -
            lum * 1.46 +
            0.5 * (1 - med[k]) -
            0.26 * exp(-((x + 0.32) ** 2 + (y + 0.36) ** 2) * 4),
          0.04,
          3.97,
        );
      const a = floor(shade),
        w = shade - a,
        flank = clamp(1 - fine[k]) * 1.13;
      const bounce = (1 - med[k]) * max(0, y * 0.6 + x * 0.4);
      const grains = (noise() + noise() + noise() - 1.5) * (ch.polished ? 5 + 6 * abs(lum) : 12 + 13 * abs(lum));
      const refl = clamp((0.7 * flank + bounce * 0.82) * max(0, x * 0.88 + y * 0.32 + 0.15));
      for (let i = 0; i < 3; i++) {
        let base = mix(palette[a][i], palette[a + 1][i], w);
        base = mix(base, palette[5][i], refl);
        base = mix(base, palette[0][i], flank * (0.24 + max(lum, 0) * 0.5));
        if (fur) base = mix(base, 255, 0.024 + 0.21 * flank + 0.065 * max(lum, 0));
        buf[k * 4 + i] = base + grains;
      }
    }
  g.putImageData(data, 0, 0);
  if (fur) flock(g, buf, mask, fine, n, noise);
  return cv;
}

function atlasFor(shape, form, fur) {
  const size = fur ? 304 : 240;
  const atlas = surface(size * 5, size * 2);
  const ctx = atlas.getContext("2d");
  TUANZI_COLORS.forEach((key, i) => {
    const tile = skin({ form, colors: pigments[key], polished: shape === "spark" || shape === "mochi" }, size, fur);
    ctx.drawImage(tile, (i % 5) * size, Math.floor(i / 5) * size);
  });
  writeFileSync(
    new URL("../src/components/tuanzi/skins/" + shape + (fur ? "-fur.webp" : ".webp"), import.meta.url),
    atlas.toBuffer("image/webp", fur ? 89 : 92),
  );
}

for (const [shape, form] of Object.entries(silhouettes)) {
  if (!process.argv.includes("--fur-only")) atlasFor(shape, form, false);
  atlasFor(shape, form, true);
}

// Generates public/icon-192.png and public/icon-512.png — a pink rounded
// square with a white heart — using only Node built-ins (zlib PNG encoder).
// Run: node scripts/gen-icons.mjs

import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// ── Minimal PNG encoder ───────────────────────────────────────────────────────

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type RGBA
  // Raw scanlines: filter byte 0 + RGBA row
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ── Art: pink rounded square + white heart ───────────────────────────────────

const PINK_TOP = [0xf4, 0x72, 0xb6]; // #f472b6
const PINK_BOTTOM = [0xe1, 0x1d, 0x8f]; // deeper pink
const WHITE = [0xff, 0xff, 0xff];

/** Rounded-square coverage: signed distance to a rounded-rect of half-size s. */
function roundedRectAlpha(x, y, size) {
  const half = size / 2;
  const radius = size * 0.18;
  const qx = Math.abs(x - half);
  const qy = Math.abs(y - half);
  const dx = Math.max(qx - (half - radius), 0);
  const dy = Math.max(qy - (half - radius), 0);
  const dist = Math.hypot(dx, dy);
  return dist <= radius ? 1 : 0; // inside → opaque background
}

/** Heart implicit curve: (x²+y²−1)³ − x²·y³ ≤ 0 (y flipped for image space). */
function heartAlpha(u, v) {
  const x = u;
  const y = -v;
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0 ? 1 : 0;
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  // Heart occupies ~58% of the icon, centered slightly above middle.
  const heartScale = (size * 0.58) / 1.6; // curve spans roughly [-1.6, 1.6]
  const cy = size * 0.53;

  const SS = 3; // 3×3 supersampling for smooth edges
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let heartHits = 0;
      let bgHits = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = px + (sx + 0.5) / SS;
          const y = py + (sy + 0.5) / SS;
          bgHits += roundedRectAlpha(x, y, size);
          heartHits += heartAlpha((x - size / 2) / heartScale, (y - cy) / heartScale);
        }
      }
      const samples = SS * SS;
      const heartA = heartHits / samples;
      const bgA = bgHits / samples;

      const t = py / (size - 1);
      const bg = [
        Math.round(PINK_TOP[0] + (PINK_BOTTOM[0] - PINK_TOP[0]) * t),
        Math.round(PINK_TOP[1] + (PINK_BOTTOM[1] - PINK_TOP[1]) * t),
        Math.round(PINK_TOP[2] + (PINK_BOTTOM[2] - PINK_TOP[2]) * t),
      ];

      // Composite white heart over pink background over transparency.
      const outA = Math.max(bgA, heartA);
      let r = 0, g = 0, b = 0;
      if (outA > 0) {
        const heartW = outA > 0 ? heartA / outA : 0;
        r = Math.round(WHITE[0] * heartW + bg[0] * (1 - heartW));
        g = Math.round(WHITE[1] * heartW + bg[1] * (1 - heartW));
        b = Math.round(WHITE[2] * heartW + bg[2] * (1 - heartW));
      }
      const i = (py * size + px) * 4;
      rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b;
      rgba[i + 3] = Math.round(outA * 255);
    }
  }
  return rgba;
}

mkdirSync(join(root, "public"), { recursive: true });
for (const size of [192, 512]) {
  const png = encodePng(size, size, renderIcon(size));
  const out = join(root, "public", `icon-${size}.png`);
  writeFileSync(out, png);
  console.log(`wrote ${out} (${png.length} bytes)`);
}

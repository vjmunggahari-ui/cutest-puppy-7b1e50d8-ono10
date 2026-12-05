// Draw the Cutest Puppy — make.fun program/v1 entry.
// Draws ONE cute puppy (1024x1024 PNG) entirely with code: a golden puppy
// sitting on a soft pink blanket, head tilted, big glossy eyes, floppy ears,
// one front paw raised in a little wave. No dependencies, no network.
// Writes to process.env.MAKEFUN_OUTPUT_DIR when set, else ./output.

import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { join } from "node:path";

const W = 1024;
const H = 1024;
const img = new Uint8Array(W * H * 4);

// ---------- pixel helpers ----------
function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

// Source-over blend of one pixel (colour 0-255, alpha 0-1).
function px(x: number, y: number, r: number, g: number, b: number, a: number): void {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  const i = (y * W + x) * 4;
  const ia = 1 - a;
  img[i] = r * a + img[i] * ia;
  img[i + 1] = g * a + img[i + 1] * ia;
  img[i + 2] = b * a + img[i + 2] * ia;
  img[i + 3] = 255;
}

// Filled ellipse (optionally rotated), ~1.5px antialiased edge.
function ellipse(
  cx: number, cy: number, rx: number, ry: number, rotDeg: number,
  r: number, g: number, b: number, a = 1,
): void {
  const rot = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const rad = Math.max(rx, ry) + 3;
  const x0 = Math.max(0, Math.floor(cx - rad));
  const x1 = Math.min(W - 1, Math.ceil(cx + rad));
  const y0 = Math.max(0, Math.floor(cy - rad));
  const y1 = Math.min(H - 1, Math.ceil(cy + rad));
  const fall = Math.min(rx, ry) / 1.5;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const lx = dx * cos + dy * sin;
      const ly = -dx * sin + dy * cos;
      const d = Math.sqrt((lx / rx) * (lx / rx) + (ly / ry) * (ly / ry));
      const cov = clamp(1 - (d - 1) * fall, 0, 1) * a;
      if (cov > 0) px(x, y, r, g, b, cov);
    }
  }
}

// Soft radial glow: alpha falls off smoothly from the centre.
function glow(
  cx: number, cy: number, rx: number, ry: number,
  r: number, g: number, b: number, a: number,
): void {
  const rad = Math.max(rx, ry) * 2 + 3;
  const x0 = Math.max(0, Math.floor(cx - rad));
  const x1 = Math.min(W - 1, Math.ceil(cx + rad));
  const y0 = Math.max(0, Math.floor(cy - rad));
  const y1 = Math.min(H - 1, Math.ceil(cy + rad));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const d2 = dx * dx + dy * dy;
      if (d2 > 9) continue;
      const cov = Math.exp(-d2 * 1.6) * a;
      if (cov > 0.004) px(x, y, r, g, b, cov);
    }
  }
}

// Circular arc stroke. Angles in degrees, 0 = east, 90 = south (y down).
function arc(
  cx: number, cy: number, radius: number, a0deg: number, a1deg: number,
  thick: number, r: number, g: number, b: number, a = 1,
): void {
  const rad = radius + thick + 2;
  const x0 = Math.max(0, Math.floor(cx - rad));
  const x1 = Math.min(W - 1, Math.ceil(cx + rad));
  const y0 = Math.max(0, Math.floor(cy - rad));
  const y1 = Math.min(H - 1, Math.ceil(cy + rad));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      let ang = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (ang < 0) ang += 360;
      if (ang < a0deg || ang > a1deg) continue;
      const cov = clamp(thick / 2 + 1 - Math.abs(dist - radius), 0, 1) * a;
      if (cov > 0) px(x, y, r, g, b, cov);
    }
  }
}

// ---------- palette ----------
const GOLD = [234, 182, 118] as const; // body / head fur
const CREAM = [247, 220, 174] as const; // muzzle, belly, paws
const HEAD = [242, 192, 120] as const; // head fur
const EAR = [169, 111, 53] as const; // floppy ears
const EAR_IN = [201, 138, 78] as const; // inner ear
const DARK = [46, 27, 14] as const; // eyes, nose
const NOSE_LINE = [90, 58, 34] as const;
const BLUSH = [242, 160, 160] as const;
const TONGUE = [242, 160, 168] as const;
const COLLAR = [217, 106, 122] as const;
const BLANKET = [243, 183, 200] as const;
const BLANKET_STRIPE = [253, 235, 215] as const;

// ---------- background: warm sunlit gradient + glow + floor ----------
for (let y = 0; y < H; y++) {
  const t = y / (H - 1);
  const r = 253 + (246 - 253) * t;
  const g = 238 + (211 - 238) * t;
  const b = 211 + (164 - 211) * t;
  for (let x = 0; x < W; x++) px(x, y, r, g, b, 1);
}
glow(512, 420, 430, 400, 255, 248, 234, 0.55);
// soft floor
ellipse(512, 1420, 950, 430, 0, 239, 210, 166, 1);
// shadow under the puppy
ellipse(512, 968, 320, 46, 0, 120, 70, 30, 0.16);

// ---------- blanket ----------
ellipse(512, 908, 312, 88, 0, BLANKET[0], BLANKET[1], BLANKET[2], 1);
ellipse(512, 876, 298, 15, 0, BLANKET_STRIPE[0], BLANKET_STRIPE[1], BLANKET_STRIPE[2], 0.95);
ellipse(512, 940, 298, 15, 0, BLANKET_STRIPE[0], BLANKET_STRIPE[1], BLANKET_STRIPE[2], 0.95);

// ---------- tail peeking out on the left ----------
ellipse(272, 838, 56, 52, -20, GOLD[0], GOLD[1], GOLD[2], 1);
ellipse(238, 796, 46, 44, -25, GOLD[0], GOLD[1], GOLD[2], 1);
ellipse(212, 752, 38, 36, -25, CREAM[0], CREAM[1], CREAM[2], 1);

// ---------- body (sitting) + belly + haunches ----------
ellipse(512, 800, 255, 195, 0, GOLD[0], GOLD[1], GOLD[2], 1);
ellipse(512, 838, 150, 122, 0, CREAM[0], CREAM[1], CREAM[2], 1);
ellipse(335, 898, 95, 72, 0, GOLD[0], GOLD[1], GOLD[2], 1);
ellipse(689, 898, 95, 72, 0, GOLD[0], GOLD[1], GOLD[2], 1);

// ---------- collar + tag (under the chin) ----------
arc(512, 470, 235, 35, 145, 36, COLLAR[0], COLLAR[1], COLLAR[2], 1);
ellipse(512, 706, 24, 24, 0, 242, 193, 78, 1);
ellipse(505, 701, 8, 8, 0, 232, 93, 117, 1);
ellipse(519, 701, 8, 8, 0, 232, 93, 117, 1);
ellipse(512, 709, 10, 8, 0, 232, 93, 117, 1);

// ---------- floppy ears (behind the head) ----------
ellipse(280, 510, 100, 190, -30, EAR[0], EAR[1], EAR[2], 1);
ellipse(292, 512, 58, 128, -30, EAR_IN[0], EAR_IN[1], EAR_IN[2], 1);
ellipse(744, 502, 100, 190, 30, EAR[0], EAR[1], EAR[2], 1);
ellipse(732, 504, 58, 128, 30, EAR_IN[0], EAR_IN[1], EAR_IN[2], 1);
// darker ear tips
ellipse(252, 640, 46, 60, -30, 143, 90, 40, 0.55);
ellipse(772, 632, 46, 60, 30, 143, 90, 40, 0.55);

// ---------- head (tilted -6 deg) + forehead highlight + tuft ----------
ellipse(512, 430, 252, 232, -6, HEAD[0], HEAD[1], HEAD[2], 1);
ellipse(478, 332, 120, 68, -6, 248, 217, 168, 0.7);
ellipse(470, 206, 18, 30, -20, GOLD[0], GOLD[1], GOLD[2], 1);
ellipse(512, 196, 18, 34, 0, GOLD[0], GOLD[1], GOLD[2], 1);
ellipse(554, 206, 18, 30, 20, GOLD[0], GOLD[1], GOLD[2], 1);
// soft shading under the chin
ellipse(512, 604, 160, 58, -6, 223, 160, 92, 0.35);

// ---------- eyes: big, round, glossy (left slightly lower = head tilt) ----------
function eye(cx: number, cy: number): void {
  ellipse(cx, cy, 57, 57, 0, DARK[0], DARK[1], DARK[2], 1);
  ellipse(cx, cy, 40, 40, 0, 30, 18, 8, 1);
  ellipse(cx - 19, cy - 21, 18, 18, 0, 255, 255, 255, 0.98);
  ellipse(cx + 17, cy + 15, 8, 8, 0, 255, 255, 255, 0.9);
}
eye(438, 412);
eye(590, 388);

// ---------- blush ----------
ellipse(372, 522, 42, 26, -6, BLUSH[0], BLUSH[1], BLUSH[2], 0.45);
ellipse(652, 508, 42, 26, -6, BLUSH[0], BLUSH[1], BLUSH[2], 0.45);

// ---------- muzzle, tongue, nose, mouth ----------
ellipse(512, 528, 135, 92, -6, CREAM[0], CREAM[1], CREAM[2], 1);
// tongue peeking out
ellipse(514, 578, 27, 36, -6, TONGUE[0], TONGUE[1], TONGUE[2], 1);
ellipse(514, 578, 2.5, 26, -6, 217, 106, 122, 0.8);
// nose
ellipse(514, 486, 44, 30, -6, DARK[0], DARK[1], DARK[2], 1);
ellipse(500, 476, 12, 7, -6, 255, 255, 255, 0.85);
// bridge line nose -> mouth
ellipse(514, 512, 3, 14, -6, DARK[0], DARK[1], DARK[2], 0.7);
// little "w" mouth
arc(492, 540, 26, 15, 165, 5, NOSE_LINE[0], NOSE_LINE[1], NOSE_LINE[2], 1);
arc(536, 540, 26, 15, 165, 5, NOSE_LINE[0], NOSE_LINE[1], NOSE_LINE[2], 1);

// ---------- paws: left resting, right raised waving ----------
// left front paw resting on the blanket (gold rim so it reads as a paw)
ellipse(428, 882, 78, 62, 0, 216, 154, 85, 1);
ellipse(428, 882, 72, 56, 0, CREAM[0], CREAM[1], CREAM[2], 1);
arc(408, 896, 20, 200, 340, 4, NOSE_LINE[0], NOSE_LINE[1], NOSE_LINE[2], 0.55);
arc(448, 896, 20, 200, 340, 4, NOSE_LINE[0], NOSE_LINE[1], NOSE_LINE[2], 0.55);
// right front paw raised in a wave, clear of the body silhouette, pads showing
ellipse(770, 715, 66, 54, 35, 216, 154, 85, 1);
ellipse(770, 715, 60, 48, 35, CREAM[0], CREAM[1], CREAM[2], 1);
ellipse(752, 692, 11, 11, 0, TONGUE[0], TONGUE[1], TONGUE[2], 1);
ellipse(774, 684, 11, 11, 0, TONGUE[0], TONGUE[1], TONGUE[2], 1);
ellipse(796, 696, 11, 11, 0, TONGUE[0], TONGUE[1], TONGUE[2], 1);
ellipse(774, 712, 16, 13, 35, TONGUE[0], TONGUE[1], TONGUE[2], 1);
// two tiny sparkles by the waving paw
ellipse(858, 640, 14, 3.5, 0, 255, 255, 255, 0.85);
ellipse(858, 640, 3.5, 14, 0, 255, 255, 255, 0.85);
ellipse(890, 700, 10, 2.5, 0, 255, 255, 255, 0.8);
ellipse(890, 700, 2.5, 10, 0, 255, 255, 255, 0.8);

// ---------- PNG encode (RGBA, 8-bit, Up filter, zlib level 9) ----------
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  const rowOff = y * (1 + W * 4);
  raw[rowOff] = 2; // Up filter
  for (let x = 0; x < W * 4; x++) {
    const src = (y * W * 4 + x) | 0;
    const above = y === 0 ? 0 : img[((y - 1) * W * 4 + x) | 0];
    raw[rowOff + 1 + x] = (img[src] - above) & 0xff;
  }
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // colour type RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
console.log(`wrote ${join(outDir, "entry.png")} (${png.length} bytes, ${W}x${H})`);

// Draw the Cutest Puppy — make.fun program/v1 entry (v2: the mischievous puppy).
// Draws ONE cute puppy (1024x1024 PNG) entirely with code: a golden puppy
// LEANING into a big close-up wave, one ear flipped up, a lopsided grin,
// and a stolen striped sock dangling from the waving paw — the tiny story
// of a pup caught mid-mischief. Huge glossy eyes, rose-pink collar with a
// gold heart tag, warm sunlit room with a window edge and a soft toy ball
// out of focus behind. No dependencies, no network.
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
const SOCK = [250, 236, 214] as const; // stolen sock, cream
const SOCK_STRIPE = [226, 120, 138] as const; // sock stripes, rose-pink
const SOCK_HEEL = [190, 140, 110] as const; // sock heel / toe

// ---------- background: warm sunlit gradient + glow + floor ----------
for (let y = 0; y < H; y++) {
  const t = y / (H - 1);
  const r = 253 + (246 - 253) * t;
  const g = 238 + (211 - 238) * t;
  const b = 211 + (164 - 211) * t;
  for (let x = 0; x < W; x++) px(x, y, r, g, b, 1);
}
glow(512, 420, 430, 400, 255, 248, 234, 0.55);

// ---------- DEPTH LAYER (soft, out of focus, behind the puppy) ----------
// Sunlit window edge, top right: a wash of daylight + a faint frame.
glow(920, 130, 300, 230, 255, 252, 240, 0.55);
ellipse(812, 150, 10, 230, 0, 250, 226, 192, 0.4);
ellipse(912, 296, 220, 9, 0, 250, 226, 192, 0.32);
// A toy ball, soft and out of focus, bottom-left corner.
ellipse(128, 928, 66, 66, 0, 226, 148, 138, 0.5);
ellipse(128, 928, 66, 22, -18, 250, 222, 200, 0.35);
ellipse(128, 928, 40, 40, 0, 240, 178, 168, 0.35);

// soft floor
ellipse(512, 1420, 950, 430, 0, 239, 210, 166, 1);
// shadow under the puppy
ellipse(500, 968, 320, 46, 0, 120, 70, 30, 0.16);

// ---------- blanket ----------
ellipse(512, 908, 312, 88, 0, BLANKET[0], BLANKET[1], BLANKET[2], 1);
ellipse(512, 876, 298, 15, 0, BLANKET_STRIPE[0], BLANKET_STRIPE[1], BLANKET_STRIPE[2], 0.95);
ellipse(512, 940, 298, 15, 0, BLANKET_STRIPE[0], BLANKET_STRIPE[1], BLANKET_STRIPE[2], 0.95);

// ---------- tail peeking out on the left ----------
ellipse(272, 838, 56, 52, -20, GOLD[0], GOLD[1], GOLD[2], 1);
ellipse(238, 796, 46, 44, -25, GOLD[0], GOLD[1], GOLD[2], 1);
ellipse(212, 752, 38, 36, -25, CREAM[0], CREAM[1], CREAM[2], 1);

// ---------- body (sitting, LEANING into the wave, angled -8 deg) ----------
ellipse(528, 806, 252, 192, -8, GOLD[0], GOLD[1], GOLD[2], 1);
ellipse(524, 842, 148, 120, -8, CREAM[0], CREAM[1], CREAM[2], 1);
ellipse(340, 900, 92, 70, -8, GOLD[0], GOLD[1], GOLD[2], 1);
ellipse(700, 896, 92, 70, -8, GOLD[0], GOLD[1], GOLD[2], 1);

// ---------- collar + tag (under the chin): a short band hugging the neck ----------
arc(505, 470, 225, 55, 125, 34, COLLAR[0], COLLAR[1], COLLAR[2], 1);
ellipse(508, 704, 24, 24, 0, 242, 193, 78, 1);
ellipse(501, 699, 8, 8, 0, 232, 93, 117, 1);
ellipse(515, 699, 8, 8, 0, 232, 93, 117, 1);
ellipse(508, 707, 10, 8, 0, 232, 93, 117, 1);

// ---------- ears: left floppy, RIGHT FLIPPED UP (mischief) ----------
// left ear, floppy, slightly lifted with the lean
ellipse(278, 512, 100, 190, -28, EAR[0], EAR[1], EAR[2], 1);
ellipse(290, 514, 58, 128, -28, EAR_IN[0], EAR_IN[1], EAR_IN[2], 1);
ellipse(262, 612, 38, 46, -28, 143, 90, 40, 0.45);
// right ear FLIPPED up and out: inner ear faces the viewer, tip curls over
ellipse(768, 296, 74, 138, 52, EAR[0], EAR[1], EAR[2], 1);
ellipse(772, 292, 50, 104, 52, EAR_IN[0], EAR_IN[1], EAR_IN[2], 1);
ellipse(812, 196, 40, 52, 52, EAR_IN[0], EAR_IN[1], EAR_IN[2], 1);
ellipse(822, 182, 22, 18, 52, EAR[0], EAR[1], EAR[2], 0.75);
// fold crease where the ear flips
ellipse(724, 356, 34, 14, 52, 143, 90, 40, 0.5);

// ---------- head (tilted -12 deg, leaning toward the wave) ----------
ellipse(502, 424, 252, 232, -12, HEAD[0], HEAD[1], HEAD[2], 1);
ellipse(468, 326, 120, 68, -12, 248, 217, 168, 0.7);
ellipse(460, 200, 18, 30, -20, GOLD[0], GOLD[1], GOLD[2], 1);
ellipse(502, 190, 18, 34, 0, GOLD[0], GOLD[1], GOLD[2], 1);
ellipse(544, 200, 18, 30, 20, GOLD[0], GOLD[1], GOLD[2], 1);
// soft shading under the chin
ellipse(502, 598, 160, 58, -12, 223, 160, 92, 0.35);

// ---------- eyes: big, round, glossy (right eye a touch higher = the lean) ----------
function eye(cx: number, cy: number): void {
  ellipse(cx, cy, 57, 57, 0, DARK[0], DARK[1], DARK[2], 1);
  ellipse(cx, cy, 40, 40, 0, 30, 18, 8, 1);
  ellipse(cx - 19, cy - 21, 18, 18, 0, 255, 255, 255, 0.98);
  ellipse(cx + 17, cy + 15, 8, 8, 0, 255, 255, 255, 0.9);
}
eye(428, 408);
eye(582, 382);

// ---------- blush ----------
ellipse(362, 518, 42, 26, -12, BLUSH[0], BLUSH[1], BLUSH[2], 0.45);
ellipse(644, 502, 42, 26, -12, BLUSH[0], BLUSH[1], BLUSH[2], 0.45);

// ---------- muzzle, LOPSIDED GRIN, tongue out to one side, nose ----------
// muzzle, shifted with the lean
ellipse(504, 524, 135, 92, -12, CREAM[0], CREAM[1], CREAM[2], 1);
// tongue sticking out to the puppy's left (viewer right) — the grin side
ellipse(544, 580, 26, 36, -28, TONGUE[0], TONGUE[1], TONGUE[2], 1);
ellipse(540, 576, 2.5, 26, -28, 217, 106, 122, 0.8);
// nose
ellipse(506, 482, 44, 30, -12, DARK[0], DARK[1], DARK[2], 1);
ellipse(492, 472, 12, 7, -12, 255, 255, 255, 0.85);
// bridge line nose -> mouth
ellipse(506, 508, 3, 14, -12, DARK[0], DARK[1], DARK[2], 0.7);
// lopsided "w" mouth: left side low and wide, right side kicked UP (a smirk)
arc(484, 538, 26, 15, 165, 5, NOSE_LINE[0], NOSE_LINE[1], NOSE_LINE[2], 1);
arc(528, 532, 20, 15, 150, 5, NOSE_LINE[0], NOSE_LINE[1], NOSE_LINE[2], 1);
// little upward flick at the grin end
arc(552, 528, 13, 285, 360, 4, NOSE_LINE[0], NOSE_LINE[1], NOSE_LINE[2], 1);

// ---------- paws ----------
// left front paw resting on the blanket
ellipse(420, 884, 78, 62, 0, 216, 154, 85, 1);
ellipse(420, 884, 72, 56, 0, CREAM[0], CREAM[1], CREAM[2], 1);
arc(400, 898, 20, 200, 340, 4, NOSE_LINE[0], NOSE_LINE[1], NOSE_LINE[2], 0.55);
arc(440, 898, 20, 200, 340, 4, NOSE_LINE[0], NOSE_LINE[1], NOSE_LINE[2], 0.55);

// ---------- THE WAVE: right paw CLOSE to the viewer, BIG, pads prominent ----------
// soft drop shadow under the close paw (it floats toward the viewer)
ellipse(812, 875, 115, 22, 0, 120, 70, 30, 0.12);
// the paw itself: large, overlapping the body edge, coming at the viewer
ellipse(800, 762, 108, 88, 28, 216, 154, 85, 1);
ellipse(800, 762, 100, 80, 28, CREAM[0], CREAM[1], CREAM[2], 1);
// big pink pads: three toe beans on top, one big central pad below
ellipse(758, 716, 19, 19, 0, TONGUE[0], TONGUE[1], TONGUE[2], 1);
ellipse(792, 700, 19, 19, 0, TONGUE[0], TONGUE[1], TONGUE[2], 1);
ellipse(826, 716, 19, 19, 0, TONGUE[0], TONGUE[1], TONGUE[2], 1);
ellipse(792, 752, 30, 24, 28, TONGUE[0], TONGUE[1], TONGUE[2], 1);
// toe separations
arc(776, 730, 14, 200, 340, 3, NOSE_LINE[0], NOSE_LINE[1], NOSE_LINE[2], 0.5);
arc(810, 730, 14, 200, 340, 3, NOSE_LINE[0], NOSE_LINE[1], NOSE_LINE[2], 0.5);

// ---------- THE STOLEN SOCK: draped over the waving paw, caught mid-theft ----------
// A real sock shape: ribbed cuff at the top, a straight leg, and a foot
// with the toe pointing down-left — not a round candy. A soft tan outline
// sits behind the sock so it separates from the cream paw.
// outline behind the cuff + leg
ellipse(878, 690, 46, 26, 10, 214, 178, 140, 0.9);
ellipse(884, 758, 36, 60, 8, 214, 178, 140, 0.9);
// sock cuff (ribbed, slightly wider than the leg)
ellipse(878, 690, 42, 22, 10, SOCK[0], SOCK[1], SOCK[2], 1);
ellipse(878, 682, 42, 9, 10, SOCK_STRIPE[0], SOCK_STRIPE[1], SOCK_STRIPE[2], 1);
ellipse(878, 700, 42, 7, 10, SOCK_STRIPE[0], SOCK_STRIPE[1], SOCK_STRIPE[2], 1);
// sock leg, hanging straight down the paw's outer edge
ellipse(884, 758, 32, 56, 8, SOCK[0], SOCK[1], SOCK[2], 1);
// stripes across the leg
ellipse(882, 738, 32, 8, 8, SOCK_STRIPE[0], SOCK_STRIPE[1], SOCK_STRIPE[2], 1);
ellipse(884, 768, 32, 8, 8, SOCK_STRIPE[0], SOCK_STRIPE[1], SOCK_STRIPE[2], 1);
// sock foot: the toe points down-left (an L, not a ball)
ellipse(862, 820, 34, 20, -28, SOCK_HEEL[0], SOCK_HEEL[1], SOCK_HEEL[2], 1);
// a soft crease where the sock bends over the paw
ellipse(880, 718, 28, 7, 8, 210, 180, 150, 0.5);

// two tiny sparkles by the waving paw
ellipse(916, 612, 14, 3.5, 0, 255, 255, 255, 0.85);
ellipse(916, 612, 3.5, 14, 0, 255, 255, 255, 0.85);
ellipse(700, 640, 10, 2.5, 0, 255, 255, 255, 0.8);
ellipse(700, 640, 2.5, 10, 0, 255, 255, 255, 0.8);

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

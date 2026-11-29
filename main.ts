// news-image-20261128 — draws one broadsheet image summing up the world news
// of Saturday 28 November 2026. Node stdlib only (fs, path, url, zlib):
// no network, no clock, no randomness — two runs write byte-identical PNGs.
// Writes ONLY to MAKEFUN_OUTPUT_DIR (or /output); never deletes the dir.

import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const OUT = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- 5x7 font
// Each glyph: 7 rows of 5 bits ("1" = ink). Uppercase, digits, punctuation.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "\u2022": ["00000", "00000", "01100", "01100", "01100", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "\u00d7": ["00000", "10001", "01010", "00100", "01010", "10001", "00000"],
};
// Map lookalikes onto the glyphs above.
const CHARMAP: Record<string, string> = {
  "\u2019": "'", "\u2018": "'", "\u2014": "-", "\u2013": "-", "\u00b7": "\u2022",
};

function glyph(ch: string): string[] {
  const g = FONT[CHARMAP[ch] ?? ch];
  return g ?? FONT[" "];
}

// ------------------------------------------------------------------- canvas
const PAPER: [number, number, number] = [246, 241, 231];
const INK: [number, number, number] = [26, 26, 26];
const NAVY: [number, number, number] = [20, 33, 61];
const GOLD: [number, number, number] = [201, 162, 39];
const WHITE: [number, number, number] = [255, 255, 255];

const px = new Uint8Array(W * H * 3);
function fill(r: number, g: number, b: number): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = r; px[i * 3 + 1] = g; px[i * 3 + 2] = b;
  }
}
function rect(x: number, y: number, w: number, h: number, c: [number, number, number]): void {
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 3;
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
    }
  }
}
function hline(x: number, y: number, w: number, c: [number, number, number]): void {
  rect(x, y, w, 2, c);
}
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(s: string, x: number, y: number, scale: number, c: [number, number, number]): void {
  let cx = x;
  for (const ch of s) {
    const g = glyph(ch);
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] === "1") rect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}
function centerText(s: string, y: number, scale: number, c: [number, number, number], x0 = 0, x1 = W): void {
  drawText(s, x0 + Math.floor((x1 - x0 - textWidth(s, scale)) / 2), y, scale, c);
}
// Greedy word wrap to maxWidth px; returns lines (never splits a word).
function wrap(s: string, maxWidth: number, scale: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur === "" ? w : cur + " " + w;
    if (textWidth(next, scale) <= maxWidth) {
      cur = next;
    } else {
      if (cur !== "") lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}
// Simple globe: circle outline + meridians, top-right of the masthead.
function globe(cx: number, cy: number, r: number, c: [number, number, number]): void {
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    const x = Math.round(cx + r * Math.cos(rad));
    const y = Math.round(cy + r * Math.sin(rad));
    rect(x, y, 2, 2, c);
  }
  for (let a = -70; a <= 70; a += 3) {
    const rad = (a * Math.PI) / 180;
    const x = Math.round(cx + r * 0.55 * Math.cos(rad));
    const y = Math.round(cy + r * Math.sin(rad));
    rect(x, y, 2, 2, c);
    const x2 = Math.round(cx - r * 0.55 * Math.cos(rad));
    rect(x2, y, 2, 2, c);
  }
  rect(cx - r, cy - 1, r * 2, 2, c);
  rect(cx - 1, cy - r, 2, r * 2, c);
}

// -------------------------------------------------------------------- PNG
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: None
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------------ content
type Section = { title: string; color: [number, number, number]; stories: string[] };
const SECTIONS: Section[] = [
  { title: "NORTH AMERICA", color: [31, 58, 95], stories: [
    "PENTAGON DENIES AIR FORCE CLOUD HACK",
    "OPENAI COUNTERSUES APPLE",
    "MEDICARE DRUG-LESS PLANS HIT 640K",
    "PUERTO RICO: DAY OF OUTRAGE PROTEST",
    "9 UKRAINIAN CHILDREN RETURN HOME",
  ] },
  { title: "SOUTH AMERICA", color: [140, 47, 57], stories: [
    "PERU HELICOPTER CRASH KILLS 8",
    "EL NINO FLOODS: 34 DEAD IN ECUADOR",
    "ARGENTINA BANS GAMBLING ADS",
    "ARGENTINA AXES OPEN PRIMARIES 43-29",
  ] },
  { title: "WESTERN EUROPE", color: [47, 93, 58], stories: [
    "GERMANY PASSES EUR 556BN BUDGET",
    "S&P KEEPS FRANCE A+, CUTS OUTLOOK",
    "FRANCE Q3 SLUMP WORSE THAN THOUGHT",
    "SPAIN VOTES SUNDAY; PP LEADS POLLS",
    "POLAND DEFENDS $300M PALANTIR DEAL",
  ] },
  { title: "RUSSIA & UKRAINE", color: [154, 107, 31], stories: [
    "ZELENSKY HITS TRUMP-PUTIN FRIENDSHIP",
    "MOSCOW CLAIMS RECORD DRONE HAUL",
    "DRONE OVER LATVIA, NATO SCRAMBLES",
    "PUTIN UNVEILS NEW NUCLEAR SUBMARINE",
  ] },
  { title: "MIDDLE EAST", color: [32, 96, 90], stories: [
    "GAZA STRIKE KILLS 2 MSF STAFF",
    "HOUTHI MISSILE AT RIYADH SHOT DOWN",
    "US DISABLES SHIP DEFYING BLOCKADE",
    "IRAN STEPS UP HORMUZ OIL ATTACKS",
  ] },
  { title: "AFRICA", color: [93, 47, 77], stories: [
    "KENYA CULT CHIEF GUILTY, 123 DEAD",
    "MALI: JIHADISTS BLOCKADE TONKA",
    "UGANDA QUITS LUBERO IN DR CONGO",
    "IVORY COAST FREES 234 DETAINEES",
    "GABON ROLLS OUT 200 VACCINE CLINICS",
  ] },
  { title: "EAST ASIA", color: [61, 74, 92], stories: [
    "TAIWAN VOTES AS CHINA SENDS JETS",
    "NVIDIA CHIPS FOUND ON CHINA AI SITE",
    "JAPAN EYES MORE ANIME, GAMES AID",
  ] },
  { title: "SOUTH & SOUTHEAST ASIA", color: [163, 74, 36], stories: [
    "KUNAR BLAST KILLS 7 PUPILS, HURTS 99",
    "INDIA FREEZES LOK SABHA SEATS TO 2051",
    "BRANDS SHIFT $254M ORDERS TO INDIA",
    "MAE SAI WATER 30X ARSENIC LIMIT",
  ] },
  { title: "OCEANIA & PACIFIC", color: [92, 102, 80], stories: [
    "VICTORIA: CONSERVATIVES WIN BIG",
    "ASIA PACT EYES UAE, PH, INDONESIA",
  ] },
  { title: "MARKETS, TECH & SPORT", color: [51, 51, 51], stories: [
    "STOCKS UP; BRENT -3.98%; GOLD +3.75%",
    "CRYPTO DOWN: BTC $59,643, ETH $1,654",
    "BEPICOLOMBO ORBITS MERCURY, GLITCHED",
    "BRENTFORD STUN MAN UTD 4-0; ALAVES WIN 2-1 AT REAL MADRID",
  ] },
];
const HERO: Array<{ tag: string; head: string; sub: string }> = [
  { tag: "KENYA", head: "CULT LEADER GUILTY OF 123 DEATHS", sub: "SHAKAHOLA FASTING CULT VERDICT" },
  { tag: "TAIWAN", head: "TAIWAN VOTES AS CHINA SENDS JETS", sub: "NUCLEAR REFERENDUM ON THE BALLOT" },
  { tag: "AFGHANISTAN", head: "7 PUPILS KILLED IN AFGHAN BLAST", sub: "UP TO 99 HURT AT EXPLOSIVES DEPOT" },
];

// ------------------------------------------------------------------- layout
const M = 24; // margin
function drawMasthead(): void {
  rect(M, M, W - 2 * M, 100, NAVY);
  drawText("SATURDAY 28 NOVEMBER 2026", M + 20, M + 14, 3, GOLD);
  drawText("THE WORLD IN ONE DAY", M + 20, M + 46, 5, WHITE);
  globe(W - M - 62, M + 50, 34, GOLD);
  centerText("40 STORIES  ·  10 REGIONS  —  EVERY STORY REPORTED ON 28 NOVEMBER 2026", 134, 2, INK);
  hline(M, 158, W - 2 * M, INK);
}
function drawHero(): void {
  const y = 166, h = 78, gap = 16;
  const bw = Math.floor((W - 2 * M - 2 * gap) / 3);
  HERO.forEach((box, i) => {
    const x = M + i * (bw + gap);
    rect(x, y, bw, h, WHITE);
    rect(x, y, bw, 4, GOLD);
    rect(x, y, 1, h, INK); rect(x + bw - 1, y, 1, h, INK);
    rect(x, y + h - 1, bw, 1, INK);
    drawText(box.tag, x + 12, y + 12, 2, GOLD);
    const headLines = wrap(box.head, bw - 24, 2);
    let ly = y + 32;
    for (const ln of headLines) { drawText(ln, x + 12, ly, 2, INK); ly += 17; }
  });
}
function drawGrid(): void {
  const y0 = 252, gap = 16;
  const cw = Math.floor((W - 2 * M - gap) / 2);
  const ch = 128;
  SECTIONS.forEach((sec, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = M + col * (cw + gap);
    const y = y0 + row * (ch + gap);
    rect(x, y, cw, ch, WHITE);
    rect(x, y, cw, 26, sec.color);
    drawText(sec.title, x + 12, y + 3, 3, WHITE);
    let ly = y + 34;
    let used = 0;
    for (const story of sec.stories) {
      const lines = wrap("\u2022 " + story, cw - 24, 2);
      if (used + lines.length > 5) throw new Error(`section ${sec.title}: story overflows cell: ${story}`);
      for (const ln of lines) { drawText(ln, x + 12, ly, 2, INK); ly += 17; used++; }
    }
  });
}
function drawFooter(): void {
  centerText("SOURCES: AP, REUTERS, BBC, LE MONDE, FRANCE 24, POLITICO, SCMP, LIVESCORE", 962, 2, [90, 90, 90]);
  centerText("MAKE.FUN NEWS-IMAGE-20261128  ·  DRAWN BY CODE  ·  NO PHOTOS", 982, 2, [90, 90, 90]);
}

fill(PAPER[0], PAPER[1], PAPER[2]);
drawMasthead();
drawHero();
drawGrid();
drawFooter();

// NOTE: never delete OUT. On the grader OUT is a grader-owned dir in a
// sticky /tmp, so rmSync(OUT, {recursive:true}) throws EPERM and the
// grade run dies. Just create it and write the file in place.
mkdirSync(OUT, { recursive: true });
const png = encodePNG();
writeFileSync(OUT + "/entry.png", png);
console.log("wrote " + OUT + "/entry.png (" + png.length + " bytes)");

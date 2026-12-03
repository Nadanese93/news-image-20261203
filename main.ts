// news-image-20261203 — variant C: dense broadsheet of Thursday 3 December 2026.
// Node 22, standard library only. Draws the whole 1024x1024 front page in code
// (own 5x7 bitmap font, own PNG encoder over node:zlib) and writes entry.png.
// No network, no files read, no timestamps, no randomness: deterministic bytes.
//
// Every story below happened, or was first reported, on Thu 3 Dec 2026.
// The DATE CHECK box names the eight stale stories that are NOT today.

import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

// ---- palette (newsprint) ----
const PAPER = [246, 241, 227];
const INK = [17, 17, 17];
const RED = [176, 32, 32];
const BLUE = [29, 78, 137];
const GREY = [102, 102, 102];
const LIGHT = [232, 226, 208];
const SEA = [214, 230, 238];
const LAND = [210, 196, 160];

// ---- pixel buffer ----
const px = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  px[i * 3] = PAPER[0];
  px[i * 3 + 1] = PAPER[1];
  px[i * 3 + 2] = PAPER[2];
}
function setPixel(x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  px[o] = c[0];
  px[o + 1] = c[1];
  px[o + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: number[]): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setPixel(i, j, c);
}
function hline(x: number, y: number, w: number, c: number[], t = 1): void {
  fillRect(x, y, w, t, c);
}
function vline(x: number, y: number, h: number, c: number[], t = 1): void {
  fillRect(x, y, t, h, c);
}
function fillCircle(cx: number, cy: number, r: number, c: number[]): void {
  for (let j = cy - r; j <= cy + r; j++)
    for (let i = cx - r; i <= cx + r; i++)
      if ((i - cx) * (i - cx) + (j - cy) * (j - cy) <= r * r) setPixel(i, j, c);
}
// Scanline polygon fill (flat-top friendly, deterministic).
function fillPolygon(pts: [number, number][], c: number[]): void {
  let minY = H;
  let maxY = 0;
  for (const [, y] of pts) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (let k = 0; k < pts.length; k++) {
      const [x1, y1] = pts[k]!;
      const [x2, y2] = pts[(k + 1) % pts.length]!;
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        xs.push(Math.round(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1)));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = xs[k]!; x <= xs[k + 1]!; x++) setPixel(x, y, c);
    }
  }
}

// ---- 5x7 bitmap font (own letterforms, '#' = ink) ----
const F: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ';': ['00000', '01100', '01100', '00000', '01100', '00100', '01000'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  $: ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '"': ['01010', '01010', '01010', '00000', '00000', '00000', '00000'],
  '°': ['01100', '10010', '10010', '01100', '00000', '00000', '00000'],
};
const BLANK = ['00000', '00000', '00000', '00000', '00000', '00000', '00000'];
function glyph(ch: string): string[] {
  return F[ch] ?? BLANK;
}
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(x: number, y: number, s: string, scale: number, c: number[]): void {
  let cx = x;
  for (const ch of s) {
    const g = glyph(ch);
    for (let r = 0; r < 7; r++) {
      const row = g[r]!;
      for (let col = 0; col < 5; col++) {
        if (row[col] === '1') fillRect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}
function drawCentered(y: number, s: string, scale: number, c: number[], cx0 = 0, cx1 = W): void {
  drawText(cx0 + Math.floor((cx1 - cx0 - textWidth(s, scale)) / 2), y, s, scale, c);
}
function wrapText(s: string, scale: number, maxW: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur === '' ? w : cur + ' ' + w;
    if (textWidth(next, scale) <= maxW) cur = next;
    else {
      if (cur !== '') lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// ---- the day's stories (all verified 3 Dec 2026) ----
type Story = { kicker: string; head: string; deck: string };
const LEAD: Story = {
  kicker: 'LEAD — CHIAPAS, MEXICO',
  head: 'MEXICO SHAKEN BY 6.8 QUAKE',
  deck: 'A 6.8 QUAKE STRIKES SOUTHERN CHIAPAS, FELT IN MEXICO CITY. NO DEATHS REPORTED. — USGS / REUTERS / AP',
};
const PILLARS: Story[] = [
  {
    kicker: 'MAURITANIA — MIGRANT BOAT',
    head: '224 DIE AS MIGRANT BOAT SINKS OFF MAURITANIA',
    deck: '395 ABOARD FROM SENEGAL; ONLY 171 SURVIVE. — BBC / EURONEWS',
  },
  {
    kicker: 'INDIA — PARLIAMENT',
    head: 'INDIA REDRAWS PARLIAMENT: 363-166 VOTE',
    deck: 'LOK SABHA PASSES BILL; RAJYA SABHA VOTES TODAY. 850 SEATS. — REUTERS / PTI',
  },
  {
    kicker: 'LEBANON — UNITED NATIONS',
    head: 'UN: WAR CRIMES COMMITTED IN LEBANON',
    deck: 'UN RIGHTS OFFICE FINDS WAR CRIMES IN LEBANON. — UN-OHCHR / REUTERS',
  },
  {
    kicker: 'IRAN — STARLINK',
    head: 'IRAN TURNS TO STARLINK, PENTAGON DENIES',
    deck: 'WASHINGTON POST REPORTS USE; PENTAGON DENIES IT. — WAPO',
  },
  {
    kicker: 'GAZA — MSF',
    head: 'MSF: 2 STAFF KILLED IN GAZA CLINIC STRIKE',
    deck: 'DRONE HITS GAZA CITY CLINIC. — MSF / AL JAZEERA',
  },
  {
    kicker: 'MYANMAR — BUS CRASH',
    head: '24 DIE AS BUS PLUNGES OFF CLIFF IN MYANMAR',
    deck: 'BUS FALLS INTO RAVINE NEAR MANDALAY. — AP',
  },
  {
    kicker: 'CHINA — KIM JONG UN',
    head: 'KIM HEADS HOME AFTER CHINA VISIT',
    deck: 'KCNA CONFIRMS TIANJIN STOP; TRAIN HEADS FOR BORDER. — REUTERS / KCNA',
  },
];
// Also today: 22 short items, each one line, two columns of 11.
const ALSO: string[] = [
  "BERLIN: WE WILL NOT BE DETERRED (RTRS)",
  'POLAND: NO WAIT FOR ARTICLE 5 (PAP)',
  'BRENT TOPS $96, TANKERS BURN (RTRS)',
  'EISENKOT PATH NARROWS: 48/120 (RTRS)',
  'TRUMP: $1.5T, NO CUTS (NEWSMAX)',
  'CALIFORNIA SUES KALSHI (REUTERS)',
  'NOVEMBER FIRST ABOVE 2°C (COPERNICUS)',
  'CALIFORNIA OPENS WILDLIFE BRIDGE (AP)',
  '41 ELEPHANTS DIE OF THIRST (AP)',
  "AQUA SPLASH IS 2027 COLOUR (PANTONE)",
  'OPENAI COUNTERSUES APPLE (AFP)',
  'SINNER OUT OF AUSTRALIAN OPEN (AP)',
  "HASINA: I'LL RISK DEATH TO RETURN (RTRS)",
  'INDIA-NZ TEST DRAWN, SERIES 0-0 (ICC)',
  "'SLOPAGANDA' IS WORD OF THE YEAR (OUP)",
  'SCHUMER HOLDS TOP SENATE POST (WSJ)',
  'MLB LOCKOUT OVER SALARY CAP (AP)',
  'COURT WEIGHS ASSAULT-WEAPONS BAN (AP)',
  "NVIDIA'S HUANG GRILLED 12 HOURS (AP)",
  'THAKSIN ACQUITTAL UPHELD (REUTERS)',
  'FRENCH POVERTY HIGHEST SINCE 1996',
  'BBC ORDERS ISRAEL-PALESTINE REVIEW',
];
// DATE CHECK: the eight stale stories that are NOT today.
const NOT_TODAY: string[] = [
  'BUFFETT DIED — 1 DEC',
  'CAINE DIED — 1 DEC',
  'KIM ARRIVED BEIJING — 2 DEC',
  'KYIV EMBASSY DRONE HIT — 2 DEC',
  'SPACE WEAPON REPORTED — 1 DEC',
  'USAF CLOUD ONE BREACH — 1 DEC',
  'SPAIN ELECTION — 29 NOV',
  'ALASKA QUAKE — 29-30 NOV',
];

// ---- layout ----
const MX = 20; // side margin
const RX = W - MX; // right edge
let y = 8;

// Masthead
drawCentered(y, 'THE WORLD TODAY', 4, INK);
y += 32;
drawCentered(y, 'THURSDAY 3 DECEMBER 2026', 5, RED);
y += 38;
hline(MX, y, RX - MX, INK, 3);
y += 6;
hline(MX, y, RX - MX, INK, 1);
y += 10;

// Numbers strip: 6 cells
  const NUMS: [string, string][] = [
  ['224', 'DEAD AT SEA'],
  ['6.8', 'MAGNITUDE'],
  ['363-166', 'INDIA VOTE'],
  ['$1.5T', 'TRUMP BUDGET'],
  ['2.05°', 'NOVEMBER HEAT'],
  ['850', 'INDIA SEATS'],
];
{
  const cellW = Math.floor((RX - MX) / 6);
  for (let i = 0; i < 6; i++) {
    const x0 = MX + i * cellW;
    const [num, lab] = NUMS[i]!;
    const sc = textWidth(num, 4) <= cellW - 12 ? 4 : 3;
    drawCentered(y, num, sc, RED, x0, x0 + cellW);
    drawCentered(y + 7 * sc + 4, lab, 2, INK, x0, x0 + cellW);
    if (i > 0) vline(x0, y, 7 * sc + 18, GREY, 1);
  }
  y += 7 * 4 + 16;
}
hline(MX, y, RX - MX, INK, 1);
y += 8;

// Map panel: schematic world + numbered pins + legend
drawText(MX, y, 'WHERE IT HAPPENED', 2, BLUE);
y += 14;
{
  const mapX = MX;
  const mapY = y;
  const mapW = RX - MX;
  const mapH = 40;
  fillRect(mapX, mapY, mapW, mapH, SEA);
  // Rough continents (schematic blobs in map-local coords, not a survey map).
  const off = (pts: [number, number][]): [number, number][] =>
    pts.map(([px2, py2]) => [mapX + px2, mapY + py2]);
  fillPolygon(off([[28, 3], [150, 2], [172, 14], [120, 24], [62, 26], [24, 16]]), LAND); // N America
  fillPolygon(off([[150, 25], [186, 24], [196, 34], [172, 38], [150, 33]]), LAND); // S America
  fillPolygon(off([[468, 3], [520, 2], [536, 10], [502, 15], [470, 11]]), LAND); // Europe
  fillPolygon(off([[468, 16], [530, 15], [546, 27], [512, 36], [480, 30]]), LAND); // Africa
  fillPolygon(off([[542, 2], [752, 2], [782, 16], [702, 24], [600, 22], [546, 14]]), LAND); // Asia
  fillPolygon(off([[800, 26], [862, 25], [868, 34], [812, 35]]), LAND); // Australia
  const pins: [number, number][] = [
    [96, 17], // 1 Mexico
    [452, 25], // 2 Mauritania
    [688, 19], // 3 India
    [585, 10], // 4 Lebanon
    [552, 22], // 5 Gaza
    [726, 22], // 6 Myanmar
    [758, 9], // 7 Beijing
    [498, 7], // 8 Berlin
  ];
  pins.forEach(([dx, dy], i) => {
    fillCircle(mapX + dx, mapY + dy, 6, RED);
    drawText(mapX + dx + 8, mapY + dy - 7, String(i + 1), 2, RED);
  });
  y += mapH + 4;
  drawText(MX, y, '1 MEXICO  2 MAURITANIA  3 INDIA  4 LEBANON  5 GAZA  6 MYANMAR  7 BEIJING  8 BERLIN', 2, INK);
  y += 14;
}
hline(MX, y, RX - MX, INK, 1);
y += 8;

// Lead story
drawText(MX, y, LEAD.kicker, 2, RED);
y += 16;
drawText(MX, y, LEAD.head, 5, INK);
y += 36;
for (const line of wrapText(LEAD.deck, 2, RX - MX)) {
  drawText(MX, y, line, 2, INK);
  y += 15;
}
y += 4;
hline(MX, y, RX - MX, INK, 2);
y += 8;

// Seven pillar stories, one band each
for (const s of PILLARS) {
  fillRect(MX, y, 6, 48, RED);
  drawText(MX + 14, y, s.kicker, 2, RED);
  drawText(MX + 14, y + 13, s.head, 3, INK);
  drawText(MX + 14, y + 35, s.deck, 2, GREY);
  y += 50;
  hline(MX, y, RX - MX, LIGHT, 1);
  y += 2;
}
y -= 4;

// Also today: header + two columns of 11 one-liners
hline(MX, y, RX - MX, INK, 2);
y += 6;
drawText(MX, y, 'ALSO TODAY — THURSDAY 3 DECEMBER 2026', 2, BLUE);
y += 16;
{
  const colW = Math.floor((RX - MX - 24) / 2);
  for (let col = 0; col < 2; col++) {
    for (let row = 0; row < 11; row++) {
      const item = ALSO[col * 11 + row]!;
      const yy = y + row * 15;
      fillRect(MX + col * (colW + 24), yy + 3, 6, 6, RED);
      drawText(MX + col * (colW + 24) + 10, yy, item, 2, INK);
    }
  }
  y += 11 * 15 + 6;
}

// DATE CHECK box: the eight stale stories, explicitly NOT today
{
  const boxY = y;
  fillRect(MX, boxY, RX - MX, 90, [255, 244, 230]);
  hline(MX, boxY, RX - MX, RED, 3);
  hline(MX, boxY + 90, RX - MX, RED, 3);
  vline(MX, boxY, 90, RED, 3);
  vline(RX - 3, boxY, 90, RED, 3);
  drawText(MX + 10, boxY + 6, 'DATE CHECK — NOT TODAY. THESE ARE NOT 3 DECEMBER NEWS:', 2, RED);
  const colW = Math.floor((RX - MX - 20 - 24) / 2);
  for (let col = 0; col < 2; col++) {
    for (let row = 0; row < 4; row++) {
      const item = NOT_TODAY[col * 4 + row]!;
      drawText(MX + 10 + col * (colW + 24), boxY + 24 + row * 15, 'X ' + item, 2, INK);
    }
  }
  y = boxY + 90 + 8;
}

// Footer
drawCentered(y, 'EVERY STORY HERE HAPPENED, OR WAS FIRST REPORTED, ON THU 3 DEC 2026.', 2, INK);
y += 16;
drawCentered(y, 'SOURCES: REUTERS, AP, BBC, AFP, PTI, KCNA, MSF, AL JAZEERA, WAPO, WSJ, OUP, ICC,', 2, GREY);
y += 15;
drawCentered(y, 'COPERNICUS, PANTONE, INSEE, EL DEBER, ANADOLU, EURONEWS, NEWSMAX, CNBC, ONET-PAP.', 2, GREY);
y += 15;

// ---- PNG encoder (color type 2, 8-bit, filter 0 per row) ----
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE.push(c >>> 0);
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let row = 0; row < H; row++) {
    raw[row * (1 + W * 3)] = 0;
    raw.set(px.subarray(row * W * 3, (row + 1) * W * 3), row * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- write output (never delete the output dir itself, only write inside it) ----
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const existed = existsSync(outDir);
mkdirSync(outDir, { recursive: true, mode: 0o755 });
if (!existed) {
  try {
    chmodSync(outDir, 0o755);
  } catch {
    // The harness may own the directory; writing inside it is what matters.
  }
}
const outPath = join(outDir, 'entry.png');
writeFileSync(outPath, encodePNG());
chmodSync(outPath, 0o644);

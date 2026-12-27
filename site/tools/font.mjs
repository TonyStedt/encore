/**
 * Makes "Encore Tile", the games' own 8x8 letters as a font file, for the arcade
 * page and the management page. Run it again after changing a letter:
 *   npm run font -w site
 */
import fs from 'node:fs';

const FONT_SOURCE = new URL('../../games/escapade/src/gfx/font.ts', import.meta.url);
const OUTPUTS = [
  new URL('../src/encore-tile.ttf', import.meta.url),
  new URL('../../score-server/manage/page/encore-tile.ttf', import.meta.url),
];

/** Signs the games don't have, drawn to match. */
const EXTRA = {
  ',': ['.......', '.......', '.......', '.......', '.......', '..##...', '.##....'],
  '+': ['.......', '...##..', '...##..', '.######', '...##..', '...##..', '.......'],
  '&': ['.###...', '##.##..', '.###...', '.###.##', '##.###.', '##..##.', '.###.##'],
  '←': ['...#...', '..##...', '.######', '#######', '.######', '..##...', '...#...'],
  '→': ['...#...', '...##..', '######.', '#######', '######.', '...##..', '...#...'],
  '↑': ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..', '..###..'],
  '↓': ['..###..', '..###..', '..###..', '#######', '.#####.', '..###..', '...#...'],
  '▶': ['##.....', '####...', '######.', '#######', '######.', '####...', '##.....'],
  '×': ['##...##', '.##.##.', '..###..', '...#...', '..###..', '.##.##.', '##...##'],
  '(': ['...##..', '..##...', '.##....', '.##....', '.##....', '..##...', '...##..'],
  ')': ['.##....', '..##...', '...##..', '...##..', '...##..', '..##...', '.##....'],
  "'": ['..##...', '..##...', '.##....', '.......', '.......', '.......', '.......'],
};

/** Font units per pixel of a letter. An 8-pixel tile is 1024 units, which is the font size. */
const PIXEL = 128;
const EM = 8 * PIXEL;
const ASCENT = 7 * PIXEL;
const DESCENT = -PIXEL;

/** Collects big-endian numbers, as font files have them. */
class Bytes {
  data = [];
  u8(...values) {
    for (const v of values) this.data.push(v & 255);
    return this;
  }
  u16(...values) {
    for (const v of values) this.u8(v >> 8, v);
    return this;
  }
  u32(...values) {
    for (const v of values) this.u16(Math.floor(v / 65536), v & 65535);
    return this;
  }
  text(text) {
    for (const c of text) this.u8(c.charCodeAt(0));
    return this;
  }
  get length() {
    return this.data.length;
  }
}

function readLetters() {
  const source = fs.readFileSync(FONT_SOURCE, 'utf8');
  // The table in font.ts is a plain object of quoted rows, and is this repo's own code.
  const table = source.slice(source.indexOf('= {') + 2, source.indexOf('};') + 1);
  const letters = { ...EXTRA, ...new Function(`return (${table})`)() };
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') letters[c.toLowerCase()] = letters[c];
  letters['’'] = letters["'"];
  letters['–'] = letters['-'];
  return letters;
}

/** A letter as few rectangles [left, bottom, right, top]: runs of pixels, joined with equal runs below them. */
function outline(rows) {
  const rects = [];
  rows.forEach((row, y) => {
    for (const run of row.matchAll(/#+/g)) {
      const [left, right] = [run.index * PIXEL, (run.index + run[0].length) * PIXEL];
      const top = (7 - y) * PIXEL;
      const above = rects.find((r) => r[0] === left && r[2] === right && r[1] === top);
      if (above) above[1] -= PIXEL;
      else rects.push([left, top - PIXEL, right, top]);
    }
  });
  return rects;
}

function makeFont(letters) {
  const chars = Object.keys(letters).sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
  // Glyph 0 is what shows for a missing character: nothing.
  const glyphs = [[], ...chars.map((c) => outline(letters[c]))];
  const most = Math.max(...glyphs.map((g) => g.length));

  const glyf = new Bytes();
  const loca = new Bytes();
  for (const rects of glyphs) {
    loca.u32(glyf.length);
    if (!rects.length) continue;
    const points = rects.flatMap(([l, b, r, t]) => [[l, b], [l, t], [r, t], [r, b]]);
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    glyf.u16(rects.length, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
    rects.forEach((_, i) => glyf.u16(i * 4 + 3));
    glyf.u16(0);
    points.forEach(() => glyf.u8(1));
    for (const values of [xs, ys]) values.forEach((v, i) => glyf.u16(v - (values[i - 1] ?? 0)));
    while (glyf.length % 4) glyf.u8(0);
  }
  loca.u32(glyf.length);

  const head = new Bytes()
    .u32(0x10000, 0x10000, 0, 0x5f0f3cf5)
    .u16(3, EM)
    .u32(0, 0, 0, 0)
    .u16(0, 0, ASCENT, ASCENT, 0, 8, 2, 1, 0);
  const hhea = new Bytes()
    .u32(0x10000)
    .u16(ASCENT, DESCENT, 0, EM, 0, 0, ASCENT, 1, 0, 0, 0, 0, 0, 0, 0, glyphs.length);
  const maxp = new Bytes().u32(0x10000).u16(glyphs.length, most * 4, most, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0);
  const hmtx = new Bytes();
  for (const rects of glyphs) hmtx.u16(EM, rects.length ? Math.min(...rects.map((r) => r[0])) : 0);

  // One segment for each character, and the closing one.
  const codes = chars.map((c) => c.codePointAt(0));
  const segments = codes.length + 1;
  const power = Math.floor(Math.log2(segments));
  const range = 2 * 2 ** power;
  const map = new Bytes()
    .u16(4, 16 + segments * 8, 0, segments * 2, range, power, segments * 2 - range)
    .u16(...codes, 0xffff, 0)
    .u16(...codes, 0xffff)
    .u16(...codes.map((code, i) => i + 1 - code), 1)
    .u16(...Array(segments).fill(0));
  const cmap = new Bytes().u16(0, 1, 3, 1).u32(12).u8(...map.data);

  const names = [
    [1, 'Encore Tile'], [2, 'Regular'], [3, 'Encore Tile 1'],
    [4, 'Encore Tile'], [5, 'Version 1.0'], [6, 'EncoreTile-Regular'],
  ];
  const name = new Bytes().u16(0, names.length, 6 + 12 * names.length);
  let at = 0;
  for (const [id, text] of names) {
    name.u16(3, 1, 0x409, id, text.length * 2, at);
    at += text.length * 2;
  }
  for (const [, text] of names) for (const c of text) name.u16(c.charCodeAt(0));

  const post = new Bytes().u32(0x30000, 0).u16(-PIXEL, 64).u32(1, 0, 0, 0, 0);
  const os2 = new Bytes()
    .u16(4, EM, 400, 5, 0)
    .u16(...Array(8).fill(EM / 2), 64, 300, 0)
    .u8(...Array(10).fill(0))
    .u32(1, 0, 0, 0)
    .text('ENCR')
    .u16(64, 32, codes.at(-1), ASCENT, DESCENT, 0, ASCENT, -DESCENT)
    .u32(1, 0)
    .u16(ASCENT, ASCENT, 0, 32, 1);
  return packTables({ 'OS/2': os2, cmap, glyf, head, hhea, hmtx, loca, maxp, name, post });
}

/** The tables, which must be in order of name, behind a directory with their places and checksums. */
function packTables(tables) {
  const count = Object.keys(tables).length;
  const power = Math.floor(Math.log2(count));
  const directory = new Bytes().u32(0x10000).u16(count, 16 * 2 ** power, power, 16 * (count - 2 ** power));
  const body = new Bytes();
  const start = 12 + 16 * count;
  let headAt = 0;
  for (const [tag, table] of Object.entries(tables)) {
    if (tag === 'head') headAt = start + body.length;
    directory.text(tag).u32(checksum(table.data), start + body.length, table.length);
    for (const v of table.data) body.data.push(v);
    while (body.length % 4) body.u8(0);
  }
  const file = Buffer.from([...directory.data, ...body.data]);
  file.writeUInt32BE((0xb1b0afba - checksum(file) + 2 ** 32) % 2 ** 32, headAt + 8);
  return file;
}

function checksum(data) {
  let sum = 0;
  for (let i = 0; i < data.length; i++) sum = (sum + data[i] * 256 ** (3 - (i % 4))) % 2 ** 32;
  return sum;
}

const font = makeFont(readLetters());
for (const output of OUTPUTS) fs.writeFileSync(output, font);
console.log(`Encore Tile: ${font.length} bytes`);

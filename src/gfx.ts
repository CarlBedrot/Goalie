// Tiny 4-colour pixel renderer: sprites from strings, cached as canvases, and a 5x7 bitmap font.

/** UI colours (HUD, text boxes, buttons, menus): 0 = lightest ... 3 = ink. Sprites carry their own palettes. */
export const PALETTE = ['#f8f8f8', '#a8c0d8', '#506888', '#283040'] as const;
export const SCREEN_W = 160;
export const SCREEN_H = 144;

/** Maps a character in sprite art to a CSS colour. Characters not in the map are transparent. */
export type Pal = Record<string, string>;
/** Pixels are indices into a shared colour table; -1 is transparent. */
export type Sprite = { w: number; h: number; px: Int16Array; pal: Pal };

const COLORS: string[] = [];
const colorIds = new Map<string, number>();
function colorId(css: string): number {
  let id = colorIds.get(css);
  if (id === undefined) {
    id = COLORS.length;
    COLORS.push(css);
    colorIds.set(css, id);
  }
  return id;
}

/** Build a sprite from rows of characters, coloured by `pal`. */
export function sprite(name: string, rows: string[], pal: Pal): Sprite {
  const h = rows.length;
  const w = rows[0].length;
  const px = new Int16Array(w * h).fill(-1);
  rows.forEach((r, y) => {
    if (r.length !== w) throw new Error(`sprite "${name}": row ${y} is ${r.length} wide, expected ${w}`);
    for (let x = 0; x < w; x++) {
      const css = pal[r[x]];
      if (css) px[y * w + x] = colorId(css);
    }
  });
  return { w, h, px, pal };
}

/** Copy of `base` with patches drawn on top, using base's palette. In a patch '.' keeps the pixel and ' ' clears it. */
export function patch(base: Sprite, ...patches: [x: number, y: number, rows: string[]][]): Sprite {
  const px = base.px.slice();
  for (const [ox, oy, rows] of patches) {
    rows.forEach((r, y) => {
      for (let x = 0; x < r.length; x++) {
        const i = (oy + y) * base.w + ox + x;
        const ch = r[x];
        if (ch === ' ') px[i] = -1;
        else if (base.pal[ch]) px[i] = colorId(base.pal[ch]);
      }
    });
  }
  return { ...base, px };
}

/** Recolour a sprite through a ramp (dark to light) by each pixel's brightness, e.g. for golden variants. */
export function tint(s: Sprite, ramp: string[]): Sprite {
  const lum = (css: string) => {
    const n = parseInt(css.slice(1, 7), 16);
    return (0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
  };
  const px = s.px.map((v) => (v < 0 ? v : colorId(ramp[Math.min(ramp.length - 1, Math.floor(lum(COLORS[v]) * ramp.length))])));
  return { ...s, px };
}

/** Rotate every row left by n pixels (used to animate water). */
export function shift(s: Sprite, n: number): Sprite {
  const px = new Int16Array(s.px.length);
  for (let y = 0; y < s.h; y++)
    for (let x = 0; x < s.w; x++) px[y * s.w + x] = s.px[y * s.w + ((x + n) % s.w)];
  return { ...s, px };
}

const cache = new WeakMap<Sprite, Map<string, HTMLCanvasElement>>();

/** Render a sprite to a canvas once and reuse it. `mono` paints every opaque pixel in one UI colour. */
export function toCanvas(s: Sprite, flip = false, mono = -1): HTMLCanvasElement {
  let byKey = cache.get(s);
  if (!byKey) cache.set(s, (byKey = new Map()));
  const key = `${flip ? 1 : 0}:${mono}`;
  const hit = byKey.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = s.w;
  c.height = s.h;
  const g = c.getContext('2d')!;
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      const v = s.px[y * s.w + (flip ? s.w - 1 - x : x)];
      if (v < 0) continue;
      g.fillStyle = mono >= 0 ? PALETTE[mono] : COLORS[v];
      g.fillRect(x, y, 1, 1);
    }
  }
  byKey.set(key, c);
  return c;
}

export function draw(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, flip = false, mono = -1): void {
  ctx.drawImage(toCanvas(s, flip, mono), Math.round(x), Math.round(y));
}

/** Fill a rectangle with a UI colour index or any CSS colour. */
export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: number | string): void {
  ctx.fillStyle = typeof color === 'number' ? PALETTE[color] : color;
  ctx.fillRect(x, y, w, h);
}

// ---------- 5x7 bitmap font (uppercase; lowercase is upper-cased) ----------

const GLYPHS: Record<string, string> = {
  A: '.###. #...# #...# ##### #...# #...# #...#',
  B: '####. #...# #...# ####. #...# #...# ####.',
  C: '.###. #...# #.... #.... #.... #...# .###.',
  D: '####. #...# #...# #...# #...# #...# ####.',
  E: '##### #.... #.... ####. #.... #.... #####',
  F: '##### #.... #.... ####. #.... #.... #....',
  G: '.###. #...# #.... #.### #...# #...# .####',
  H: '#...# #...# #...# ##### #...# #...# #...#',
  I: '.###. ..#.. ..#.. ..#.. ..#.. ..#.. .###.',
  J: '..### ...#. ...#. ...#. ...#. #..#. .##..',
  K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#',
  L: '#.... #.... #.... #.... #.... #.... #####',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#',
  N: '#...# #...# ##..# #.#.# #..## #...# #...#',
  O: '.###. #...# #...# #...# #...# #...# .###.',
  P: '####. #...# #...# ####. #.... #.... #....',
  Q: '.###. #...# #...# #...# #.#.# #..#. .##.#',
  R: '####. #...# #...# ####. #.#.. #..#. #...#',
  S: '.#### #.... #.... .###. ....# ....# ####.',
  T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  U: '#...# #...# #...# #...# #...# #...# .###.',
  V: '#...# #...# #...# #...# #...# .#.#. ..#..',
  W: '#...# #...# #...# #.#.# #.#.# #.#.# .#.#.',
  X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
  Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..',
  Z: '##### ....# ...#. ..#.. .#... #.... #####',
  Å: '..#.. .#.#. .###. #...# #...# ##### #...# #...# #...#',
  Ä: '.#.#. ..... .###. #...# #...# ##### #...# #...# #...#',
  Ö: '.#.#. ..... .###. #...# #...# #...# #...# #...# .###.',
  Ü: '.#.#. ..... #...# #...# #...# #...# .###.',
  É: '...#. ..#.. ##### #.... ####. #.... #####',
  '0': '.###. #...# #..## #.#.# ##..# #...# .###.',
  '1': '..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.',
  '2': '.###. #...# ....# ...#. ..#.. .#... #####',
  '3': '####. ....# ....# .###. ....# ....# ####.',
  '4': '...#. ..##. .#.#. #..#. ##### ...#. ...#.',
  '5': '##### #.... ####. ....# ....# #...# .###.',
  '6': '.###. #.... #.... ####. #...# #...# .###.',
  '7': '##### ....# ...#. ..#.. .#... .#... .#...',
  '8': '.###. #...# #...# .###. #...# #...# .###.',
  '9': '.###. #...# #...# .#### ....# ....# .###.',
  '.': '..... ..... ..... ..... ..... .##.. .##..',
  ',': '..... ..... ..... ..... .##.. ..#.. .#...',
  '!': '..#.. ..#.. ..#.. ..#.. ..#.. ..... ..#..',
  '?': '.###. #...# ....# ...#. ..#.. ..... ..#..',
  ':': '..... .##.. .##.. ..... .##.. .##.. .....',
  ';': '..... .##.. .##.. ..... .##.. ..#.. .#...',
  '-': '..... ..... ..... .###. ..... ..... .....',
  '+': '..... ..#.. ..#.. ##### ..#.. ..#.. .....',
  '/': '....# ...#. ...#. ..#.. .#... .#... #....',
  "'": '..#.. ..#.. .#... ..... ..... ..... .....',
  '"': '.#.#. .#.#. ..... ..... ..... ..... .....',
  '(': '...#. ..#.. .#... .#... .#... ..#.. ...#.',
  ')': '.#... ..#.. ...#. ...#. ...#. ..#.. .#...',
  '%': '##..# ##.#. ...#. ..#.. .#... .#.## #..##',
  '*': '..... .#.#. ##### ##### .###. ..#.. .....', // heart
  ' ': '..... ..... ..... ..... ..... ..... .....',
};
const ALIASES: Record<string, string> = { '”': '"', '“': '"', '’': "'", '‘': "'", '–': '-', '—': '-', '·': '-', '…': '.' };

export const CHAR_W = 6;
export const LINE_H = 11;

const glyphCache = new Map<string, HTMLCanvasElement>();
function glyph(ch: string, color: number): HTMLCanvasElement {
  const key = ch + color;
  const hit = glyphCache.get(key);
  if (hit) return hit;
  // Glyphs are 7 rows; Å, Ä and Ö have 2 extra rows on top for their marks, drawn above the line.
  const rows = (GLYPHS[ch] ?? GLYPHS['?']).split(' ');
  const c = document.createElement('canvas');
  c.width = 5;
  c.height = rows.length;
  const g = c.getContext('2d')!;
  g.fillStyle = PALETTE[color];
  rows.forEach((r, y) => [...r].forEach((p, x) => p === '#' && g.fillRect(x, y, 1, 1)));
  glyphCache.set(key, c);
  return c;
}

export function normalizeText(text: string): string {
  return [...text.toUpperCase()].map((ch) => ALIASES[ch] ?? ch).join('');
}

export function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color = 3): void {
  [...normalizeText(text)].forEach((ch, i) => {
    const g = glyph(ch, color);
    ctx.drawImage(g, x + i * CHAR_W, y - (g.height - 7));
  });
}

/** Word-wrap to lines of at most maxChars, breaking long words if needed. */
export function wrap(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (let word of normalizeText(text).split(/\s+/).filter(Boolean)) {
    while (word.length > maxChars) {
      if (line) lines.push(line), (line = '');
      lines.push(word.slice(0, maxChars));
      word = word.slice(maxChars);
    }
    if (!line) line = word;
    else if (line.length + 1 + word.length <= maxChars) line += ' ' + word;
    else lines.push(line), (line = word);
  }
  if (line) lines.push(line);
  return lines;
}

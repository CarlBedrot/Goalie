// The world's zones (garden, desert), tile collision, grid movement and path finding.

import { TILE_ART } from './art';
import { draw } from './gfx';

export const TILE = 16;

export type ZoneId = 'garden' | 'desert' | 'frost' | 'forest' | 'house';
type Zone = { map: string[]; base: string; walk: string; edge: string };

const ZONES: Record<ZoneId, Zone> = {
  // . grass  ; light grass  * bush  , flowers  # tree  = path  w water  R roof  W wall  N window  D door  S sign  B food bowl
  // E exit east to the desert  A training dummy  O signpost (in every world, next to each exit)
  garden: {
    base: '.',
    walk: '.,;=ED',
    edge: '#',
    map: [
      '####################',
      '#,.##..RRRR..##.,..#',
      '#..#...RRRR...#....#',
      '#......NDWN;;;;S...#',
      '#..;;;;;=;;;;;;;...#',
      '#..B;;;;=;;;;;;.,A.#',
      '#...;;;;=;;;;;;**.O#',
      '#==================E',
      '#..,**..=...wwww...#',
      '#.......=...wwww.,.#',
      '#.*.....=...wwww*..#',
      '#.,.....=..........#',
      '#..##...=......#*..#',
      '#..#....=..,.......#',
      '#.......=...**.....#',
      '#,.**...=.....,....#',
      '#.................,#',
      '####################',
    ],
  },
  // : sand  ~ rippled sand  _ packed trail  ^ cliff  c cactus  o boulder  p palm  w water  x bones  T ruin pillar
  // G exit west to the garden  F exit north to the frost cave
  desert: {
    base: ':',
    walk: ':~_GF',
    edge: '^',
    map: [
      '^^^^^^^^^^^F^^^^^^^^^^^^',
      '^::~::c:::O::~:::::o:::^',
      '^:::::::::o::::::c:::::^',
      '^::c:::~:::::::::::::~:^',
      '^:::::::::::TT:TT::::::^',
      '^:~:::o:::::T:::T::c:::^',
      '^O::::::::::::::::::::~^',
      'G______:::::T:::T::::::^',
      '^:::::_::::::TT:TT:::::^',
      '^::c::_:::~::::::::::o:^',
      '^:::::_::::::::::::::::^',
      '^:~:::______:::pp::::c:^',
      '^::::::::::_::pwwp:::::^',
      '^:o::::c:::_::wwww::~::^',
      '^::::::::::___:wwww::::^',
      '^::~:::::::::::pwwp::::^',
      '^:::::x::::c::::::::o::^',
      '^:c::::::~:::::::x:::::^',
      '^::::::::::::o::::::~::^',
      '^^^^^^^^^^^^^^^^^^^^^^^^',
    ],
  },
  // - snow  i ice floor  I ice block  V cave rock  y snowy pine  q frozen pond  k crystal  m snowman
  // H exit south to the desert  J exit west to the cloud forest
  frost: {
    base: '-',
    walk: '-iHJ',
    edge: 'V',
    map: [
      'VVVVVVVVVVVVVVVVVVVVVV',
      'V---y----kk-----y----V',
      'V-y----I-----------m-V',
      'V----iiiii----y------V',
      'V--y-iqqqi------k----V',
      'V----iqqqi--I--------V',
      'V----iiiii-------y---V',
      'V-------------I------V',
      'V--k----y------------V',
      'VO---------iiiii---y-V',
      'J-y--I-----iiiii-----V',
      'V----------------k---V',
      'V---m----y-----------V',
      'V------------I----y--V',
      'V-y---k--------------V',
      'V----------------y---V',
      'V--------O-----------V',
      'VVVVVVVVVVHVVVVVVVVVVV',
    ],
  },
  // g moss  f ferns  Q forest tree  Z dense forest edge  u mushroom  r stream  b bridge
  // K exit east to the frost cave
  forest: {
    base: 'g',
    walk: 'gfbK',
    edge: 'Z',
    map: [
      'ZZZZZZZZZZZZZZZZZZZZZZZZ',
      'ZgggQgggggfggggQgggggugZ',
      'ZgQgggguggggrrgggggQgggZ',
      'ZgggfgggggggrrgggggggggZ',
      'ZuggggQgggggrrgggfgggQgZ',
      'ZggggggggggrrggggggggggZ',
      'ZgQgggfgggrrggQgggguggOZ',
      'ZgggggggggbbgggggggggggK',
      'ZggguggggrrggggfgggQgggZ',
      'ZgQgggggrrgggggggggggggZ',
      'ZggggfggrrggggQggguggggZ',
      'ZgggggggrrgggggggggggQgZ',
      'ZguggQggrrgggfgggggggggZ',
      'ZggggggrrggggggQgggugggZ',
      'ZgQgfgggrrgggggggggggggZ',
      'ZggggggggrrggugggQgggfgZ',
      'ZZZZZZZZZZZZZZZZZZZZZZZZ',
    ],
  },
  // h floor  n rug  L bed  U bookshelf  P plant  X wall  Y window  M door mat (exit to the garden)
  house: {
    base: 'h',
    walk: 'hnM',
    edge: 'X',
    map: [
      'XXYXXXXYXX',
      'XUUhhhhhLX',
      'XhhhhhhhhX',
      'XPhhnnhhhX',
      'XhhhnnhhPX',
      'XhhhhhhhhX',
      'XXXXMXXXXX',
    ],
  },
};
for (const [id, z] of Object.entries(ZONES))
  z.map.forEach((row, y) => {
    if (row.length !== z.map[0].length) throw new Error(`${id} map row ${y} is ${row.length} wide, expected ${z.map[0].length}`);
  });

let zone: ZoneId = 'garden';
export const currentZone = (): ZoneId => zone;
export function setZone(id: ZoneId): void {
  zone = id;
}

/** Exit tiles: which world they lead to, and the direction pointing into the world they're in. */
export const EXITS: Record<string, { zone: ZoneId; to: ZoneId; inward: [number, number] }> = {
  E: { zone: 'garden', to: 'desert', inward: [-1, 0] },
  D: { zone: 'garden', to: 'house', inward: [0, 1] },
  M: { zone: 'house', to: 'garden', inward: [0, -1] },
  G: { zone: 'desert', to: 'garden', inward: [1, 0] },
  F: { zone: 'desert', to: 'frost', inward: [0, 1] },
  H: { zone: 'frost', to: 'desert', inward: [0, -1] },
  J: { zone: 'frost', to: 'forest', inward: [1, 0] },
  K: { zone: 'forest', to: 'frost', inward: [-1, 0] },
};

/** Where to stand (and where the pet stands) when arriving in `to` from `from`: just inside the exit back. */
export function arrival(to: ZoneId, from: ZoneId): { player: [number, number]; pet: [number, number]; dir: Dir } {
  const [ch, exit] = Object.entries(EXITS).find(([, e]) => e.zone === to && e.to === from) ?? Object.entries(EXITS).find(([, e]) => e.zone === to)!;
  const { x, y } = find(ch, to);
  const [dx, dy] = exit.inward;
  return { player: [x + dx * 2, y + dy * 2], pet: [x + dx, y + dy], dir: dirTo(dx, dy) };
}

/** Size of the current zone in tiles. */
export function mapSize(id: ZoneId = zone): { w: number; h: number } {
  return { w: ZONES[id].map[0].length, h: ZONES[id].map.length };
}
/** The garden is the smallest zone; the view is scaled so it never shows more than this. */
export const GARDEN_W = ZONES.garden.map[0].length;
export const GARDEN_H = ZONES.garden.map.length;

export function tileAt(x: number, y: number): string {
  return ZONES[zone].map[y]?.[x] ?? ZONES[zone].edge;
}

export function walkable(x: number, y: number): boolean {
  return ZONES[zone].walk.includes(tileAt(x, y));
}

export function find(ch: string, id: ZoneId = zone): { x: number; y: number } {
  const map = ZONES[id].map;
  for (let y = 0; y < map.length; y++) {
    const x = map[y].indexOf(ch);
    if (x >= 0) return { x, y };
  }
  throw new Error(`${id} map has no "${ch}"`);
}

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const DIR_LIST: Dir[] = ['up', 'down', 'left', 'right'];

export function dirTo(dx: number, dy: number): Dir {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

type Blocked = (x: number, y: number) => boolean;

/** Something that walks tile by tile with smooth movement in between. */
export class Mover {
  x: number;
  y: number;
  dir: Dir = 'down';
  moving = false;
  private fromX: number;
  private fromY: number;
  private t = 0;

  constructor(
    public tx: number,
    public ty: number,
  ) {
    this.x = tx * TILE;
    this.y = ty * TILE;
    this.fromX = tx;
    this.fromY = ty;
  }

  /** Teleport to a tile (zone changes, respawns). */
  place(tx: number, ty: number): void {
    this.tx = this.fromX = tx;
    this.ty = this.fromY = ty;
    this.x = tx * TILE;
    this.y = ty * TILE;
    this.moving = false;
  }

  /** Face `dir` and start walking if the next tile is free. Returns false if blocked. */
  tryStep(dir: Dir, blocked: Blocked): boolean {
    this.dir = dir;
    const [dx, dy] = DIRS[dir];
    const nx = this.tx + dx;
    const ny = this.ty + dy;
    if (!walkable(nx, ny) || blocked(nx, ny)) return false;
    this.fromX = this.tx;
    this.fromY = this.ty;
    this.tx = nx;
    this.ty = ny;
    this.moving = true;
    this.t = 0;
    return true;
  }

  /** Advance movement; speed is in tiles per second. */
  update(dt: number, speed: number): void {
    if (!this.moving) return;
    this.t = Math.min(1, this.t + dt * speed);
    if (this.t >= 1) this.moving = false;
    this.x = (this.fromX + (this.tx - this.fromX) * this.t) * TILE;
    this.y = (this.fromY + (this.ty - this.fromY) * this.t) * TILE;
  }

  /** The tile this mover is facing. */
  ahead(): { x: number; y: number } {
    const [dx, dy] = DIRS[this.dir];
    return { x: this.tx + dx, y: this.ty + dy };
  }
}

/** Breadth-first search: the first step from (sx, sy) toward any tile where isGoal is true. */
export function stepToward(sx: number, sy: number, isGoal: Blocked, blocked: Blocked): Dir | null {
  if (isGoal(sx, sy)) return null;
  const MAP_W = mapSize().w;
  const key = (x: number, y: number) => y * MAP_W + x;
  const start = key(sx, sy);
  const prev = new Map<number, number>([[start, -1]]);
  const queue: [number, number][] = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift()!;
    if (isGoal(x, y)) {
      let k = key(x, y);
      while (prev.get(k) !== start) k = prev.get(k)!;
      return dirTo((k % MAP_W) - sx, Math.floor(k / MAP_W) - sy);
    }
    for (const d of DIR_LIST) {
      const nx = x + DIRS[d][0];
      const ny = y + DIRS[d][1];
      const k = key(nx, ny);
      if (prev.has(k) || !walkable(nx, ny) || blocked(nx, ny)) continue;
      prev.set(k, key(x, y));
      queue.push([nx, ny]);
    }
  }
  return null;
}

const backgrounds = new Map<ZoneId, HTMLCanvasElement>();

/** The zone's static map, pre-rendered once. Water and the bowl are drawn on top each frame. */
export function background(id: ZoneId = zone): HTMLCanvasElement {
  const hit = backgrounds.get(id);
  if (hit) return hit;
  const z = ZONES[id];
  const { w, h } = mapSize(id);
  const c = document.createElement('canvas');
  c.width = w * TILE;
  c.height = h * TILE;
  const g = c.getContext('2d')!;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      draw(g, TILE_ART[z.base], x * TILE, y * TILE);
      const art = TILE_ART[z.map[y][x]];
      if (art) draw(g, art, x * TILE, y * TILE);
    }
  }
  backgrounds.set(id, c);
  return c;
}

// The garden map, tile collision, grid movement and path finding.

import { TILE_ART } from './art';
import { draw } from './gfx';

export const TILE = 16;

// Legend: . grass  ; light grass  * bush  , flowers  # tree  = path  w water  R roof  W wall  N window  D door  S sign  B food bowl
export const MAP = [
  '####################',
  '#,.##..RRRR..##.,..#',
  '#..#...RRRR...#....#',
  '#......NDWN;;;;S...#',
  '#..;;;;;=;;;;;;;...#',
  '#..B;;;;=;;;;;;.,..#',
  '#...;;;;=;;;;;;**..#',
  '#================..#',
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
];
export const MAP_W = MAP[0].length;
export const MAP_H = MAP.length;
MAP.forEach((row, y) => {
  if (row.length !== MAP_W) throw new Error(`map row ${y} is ${row.length} wide, expected ${MAP_W}`);
});

export function tileAt(x: number, y: number): string {
  return MAP[y]?.[x] ?? '#';
}

export function walkable(x: number, y: number): boolean {
  return '.,;='.includes(tileAt(x, y));
}

export function find(ch: string): { x: number; y: number } {
  for (let y = 0; y < MAP_H; y++) {
    const x = MAP[y].indexOf(ch);
    if (x >= 0) return { x, y };
  }
  throw new Error(`map has no "${ch}"`);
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

/** Pre-render the static map once. Water and the bowl are drawn on top each frame. */
export function buildBackground(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = MAP_W * TILE;
  c.height = MAP_H * TILE;
  const g = c.getContext('2d')!;
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      draw(g, TILE_ART['.'], x * TILE, y * TILE);
      const art = TILE_ART[tileAt(x, y)];
      if (art) draw(g, art, x * TILE, y * TILE);
    }
  }
  return c;
}

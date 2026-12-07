import './style.css';
import { BOWL, EMOTE, TILE_ART, HAT_ART, HEAD_TOP, ICON, MONSTER_ART, STREAM_FRAMES, TRAINER, WATER_FRAMES, petSprite, type EmoteName, type MonsterKind } from './art';
import { openBattle, type BattleScene } from './battle';
import { CHAR_W, LINE_H, PALETTE, draw, drawText, normalizeText, rect, tint, toCanvas, wrap } from './gfx';
import { Input } from './input';
import { openGoals, openStatus, type MenuHost } from './menus';
import { applyUpdate, checkForUpdate } from './update';
import { ALL_QUESTIONS, poolFor, type Topic } from './questions';
import { currentSong, playMusic, setSong, stopMusic, type SongId } from './music';
import { resumeAudio, setSound, sfx, suspendAudio, unlockAudio } from './sfx';
import {
  CATEGORIES,
  dayKey,
  decay,
  eat,
  fillBowl,
  freshSave,
  isNight,
  isWinter,
  levelOf,
  load,
  lookName,
  mood,
  persist,
  regularDoneCount,
  WAKE_AT,
  battleReward,
  xpForLevel,
  petHearts,
  startBattle,
  noteAnswers,
  reviewIds,
  recordMonster,
  autoFillBowl,
  useCharge,
  type GameEvent,
  type Look,
} from './state';
import { EXITS, Mover, TILE, arrival, background, currentZone, dirTo, find, mapSize, setZone, stepToward, tileAt, walkable, type ZoneId } from './world';

// ---------- setup ----------

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

let save = load();
decay(save);
setSound(save.sound);

const input = new Input();
/** Audio may only start from a user gesture; every tap or key press goes through here. */
function onGesture() {
  unlockAudio();
  if (save.music) playMusic();
}
input.onGesture = onGesture;

const bowl = find('B', 'garden');
const gardenExit = find('E', 'garden');
const player = new Mover(8, 4);
const pet = new Mover(5, 5);
const inGarden = () => currentZone() === 'garden';

// The view is scaled so it never shows more than the smallest zone (the garden).

// ---------- worlds and their monsters ----------

/** Per world: battle backdrop, song and question topic. */
const WORLD: Record<ZoneId, { scene: BattleScene; song: SongId; topic: Topic }> = {
  garden: { scene: { sky: ['#bfe4f8', '#e8f6ff'], ground: '#9cdcaa', pad: '#7cc896', padEdge: '#4ea04a' }, song: 'garden', topic: 'design' },
  desert: { scene: { sky: ['#f8d8a0', '#fff4d8'], ground: '#f0dca0', pad: '#e0c080', padEdge: '#b8945a' }, song: 'desert', topic: 'design' },
  frost: { scene: { sky: ['#9cc8f0', '#e8f4ff'], ground: '#eef4fb', pad: '#d0e0f0', padEdge: '#90a8c8' }, song: 'frost', topic: 'data' },
  forest: { scene: { sky: ['#a8e0c8', '#e8fff0'], ground: '#7cc890', pad: '#a8e0b0', padEdge: '#3f9a5a' }, song: 'forest', topic: 'net' },
  house: { scene: { sky: ['#bfe4f8', '#e8f6ff'], ground: '#d8a870', pad: '#c84858', padEdge: '#8a2838' }, song: 'garden', topic: 'design' },
};

/** Beating a world's boss earns its badge. */
const BADGES: Partial<Record<ZoneId, string>> = { desert: 'Sandmärket', frost: 'Frostmärket', forest: 'Molnmärket' };

type Monster = {
  kind: MonsterKind;
  zone: ZoneId;
  m: Mover;
  home: [number, number];
  deadUntil: number;
  wait: number;
  /** A rare golden variant: double XP. Rolled each time the monster appears. */
  gold: boolean;
  /** Only out between 21 and 7. */
  nightOnly: boolean;
};
/** How monsters move: wander at random, come closer, keep away, or mostly stand still. */
type MonsterMood = 'wander' | 'curious' | 'shy' | 'still';
const GOLD_CHANCE = 1 / 12;
const GOLD_RAMP = ['#6a4a10', '#b07a18', '#e8b830', '#fff0a0'];
const MONSTER_INFO: Record<MonsterKind, { name: string; hearts: number; level: number; move: string; mood: MonsterMood; boss?: boolean }> = {
  slurk: { name: 'Sandslurk', hearts: 2, level: 3, move: 'SANDSPRUT', mood: 'curious' },
  taggis: { name: 'Taggis', hearts: 3, level: 5, move: 'TAGGREGN', mood: 'still' },
  skorpis: { name: 'Skorpis', hearts: 4, level: 8, move: 'GYLLENE STICK', mood: 'wander', boss: true },
  frostis: { name: 'Frostis', hearts: 3, level: 10, move: 'ISVIND', mood: 'wander' },
  pingla: { name: 'Pingla', hearts: 4, level: 12, move: 'SNÖBOLLSKAST', mood: 'shy' },
  istroll: { name: 'Istroll', hearts: 5, level: 15, move: 'FROSTVRÅL', mood: 'still', boss: true },
  svampis: { name: 'Svampis', hearts: 4, level: 16, move: 'SPORMOLN', mood: 'still' },
  kvist: { name: 'Kvist', hearts: 4, level: 18, move: 'KVISTPISK', mood: 'shy' },
  ovader: { name: 'Ovädret', hearts: 6, level: 22, move: 'ÅSKKNALL', mood: 'wander', boss: true },
};
const RESPAWN_MS = 90_000;
const monsters: Monster[] = (
  [
    ['slurk', 'desert', 9, 5],
    ['slurk', 'desert', 4, 14],
    ['taggis', 'desert', 18, 9],
    ['skorpis', 'desert', 14, 6],
    ['frostis', 'frost', 6, 8],
    ['frostis', 'frost', 16, 4],
    ['pingla', 'frost', 13, 11],
    ['istroll', 'frost', 10, 2],
    ['svampis', 'forest', 5, 5],
    ['svampis', 'forest', 16, 12],
    ['kvist', 'forest', 18, 4],
    ['kvist', 'forest', 4, 11],
    ['ovader', 'forest', 20, 13],
    // Night owls: only out between 21 and 7.
    ['slurk', 'desert', 19, 16, true],
    ['frostis', 'frost', 18, 15, true],
    ['kvist', 'forest', 15, 3, true],
  ] as [MonsterKind, ZoneId, number, number, boolean?][]
).map(([kind, zone, x, y, nightOnly]) => ({
  kind,
  zone,
  m: new Mover(x, y),
  home: [x, y],
  deadUntil: 0,
  wait: 1 + Math.random() * 3,
  gold: false,
  nightOnly: !!nightOnly,
}));
const GOLD_ART = Object.fromEntries(
  (Object.keys(MONSTER_ART) as MonsterKind[]).map((k) => [k, tint(MONSTER_ART[k], GOLD_RAMP)]),
) as Record<MonsterKind, ReturnType<typeof tint>>;

/** Put a monster at home and roll whether it is golden this time (bosses never are). */
function spawn(mo: Monster) {
  mo.deadUntil = 0;
  mo.m.place(...mo.home);
  mo.gold = !MONSTER_INFO[mo.kind].boss && Math.random() < GOLD_CHANCE;
}
const alive = (mo: Monster) => performance.now() >= mo.deadUntil;
/** Living monsters in the world the player is in. */
const here = () => monsters.filter((mo) => mo.zone === currentZone() && alive(mo) && (!mo.nightOnly || isNight()));
const monsterAt = (x: number, y: number) => here().find((mo) => mo.m.tx === x && mo.m.ty === y);
const EVOLVE_SECONDS = 3.2;
const HUD_H = 11;
const SAY_LINES = 3;
const BOX_H = 44;

// ---------- full-screen pixel canvas ----------
// The game draws at a low resolution and is scaled up by a whole number so pixels stay square.
// The view's size in game pixels follows the screen's shape, so the whole screen is game.

let VW = 160;
let VH = 144;
let SCALE = 3;
let SAFE_TOP = 0;
let SAFE_BOTTOM = 0;
const safeProbe = document.getElementById('safe')!;

/** Game pixels along the screen's short side, at least: sets how far the view is zoomed out. */
const VIEW_SHORT = 160;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  // Scale by a whole number of *device* pixels, so pixels stay square and sharp while the zoom can be
  // finer than whole CSS pixels (on a 3x phone, 7 device px = 2.33 CSS px per game pixel).
  const dpr = window.devicePixelRatio || 1;
  const dev = Math.max(Math.ceil(2 * dpr), Math.floor((dpr * Math.min(w, h)) / VIEW_SHORT));
  SCALE = dev / dpr;
  VW = Math.ceil((w * dpr) / dev);
  VH = Math.ceil((h * dpr) / dev);
  canvas.width = VW;
  canvas.height = VH;
  canvas.style.width = `${(VW * dev) / dpr}px`;
  canvas.style.height = `${(VH * dev) / dpr}px`;
  const probe = getComputedStyle(safeProbe);
  SAFE_TOP = Math.ceil(parseFloat(probe.paddingTop) / SCALE);
  SAFE_BOTTOM = Math.ceil(parseFloat(probe.paddingBottom) / SCALE);
  ctx.imageSmoothingEnabled = false;
}
resize();
window.addEventListener('resize', resize);

/** Screen buttons drawn in the game, recomputed every frame. */
type Hit = { x: number; y: number; w: number; h: number };
const buttons: { goals: Hit; status: Hit; update: Hit } = {
  update: { x: 0, y: 0, w: 0, h: 0 },
  goals: { x: 0, y: 0, w: 0, h: 0 },
  status: { x: 0, y: 0, w: 0, h: 0 },
};
const inside = (r: Hit, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

// ---------- transient state ----------

type Box = { pages: string[][]; page: number; shown: number };
let box: Box | null = null;
let queue: (GameEvent | { kind: 'anim'; from: Look; to: Look } | { kind: 'call'; fn: () => void })[] = [];
let anim: { from: Look; to: Look; t: number } | null = null;
/** While an evolution is queued but not yet shown, keep drawing the old look. */
let shownLook: Look | null = null;
let menuOpen = false;
let emote: { name: EmoteName; until: number } | null = null;
/** Where a tap sent the player: walk to a tile, or walk next to something and use it. */
let target: { kind: 'walk' | 'use'; x: number; y: number } | { kind: 'pet' } | { kind: 'monster'; mo: Monster } | null = null;
let petWait = 1.5;
let eatTimer = 0;
let lastPetPat = 0;
let bumpCooldown = 0;
let tickTimer = 0;
let moodTimer = 6;

const save_ = () => persist(save);
const name = () => save.pet.name;

function say(text: string) {
  queue.push({ kind: 'msg', text });
}

// ---------- toasts: short notes that don't stop play ----------

let toasts: { lines: string[]; t: number; life: number }[] = [];
/** A short note at the top of the screen that fades by itself: no tap needed. */
function note(text: string) {
  const lines = wrap(text, boxChars()).slice(0, 3);
  toasts.push({ lines, t: 0, life: 1.6 + text.length * 0.035 });
  if (toasts.length > 3) toasts.shift();
}

function updateToasts(dt: number) {
  // Only the oldest counts down, so notes show one after another.
  if (toasts.length && (toasts[0].t += dt) > toasts[0].life) toasts.shift();
}

function drawToasts() {
  const t = toasts[0];
  if (!t) return;
  const h = t.lines.length * LINE_H + 6;
  const y = SAFE_TOP + HUD_H + 3;
  const fade = Math.min(1, t.t / 0.15, (t.life - t.t) / 0.3);
  ctx.globalAlpha = Math.max(0, fade);
  rect(ctx, 4, y, VW - 8, h, 3);
  rect(ctx, 5, y + 1, VW - 10, h - 2, 0);
  t.lines.forEach((line, i) => drawText(ctx, line, 8, y + 4 + i * LINE_H, 3));
  ctx.globalAlpha = 1;
}

/** Food goes in the bowl by itself. Away from the garden the pet eats straight from the pocket. */
function feedFromPocket() {
  const p = save.pet;
  if (p.stage === 'egg' || !save.pocket.length) return;
  if (inGarden()) {
    if (autoFillBowl(save)) save_();
    return;
  }
  while (save.pocket.length && p.hunger < 100) {
    autoFillBowl(save);
    const { golden, title } = eat(save);
    note(golden ? `${name()} åt gyllene "${title}" och är proppmätt!` : `${name()} åt "${title}". Mums!`);
    sfx.eat();
    showEmote('heart');
  }
  save_();
}

function showEmote(n: EmoteName, seconds = 1.6) {
  emote = { name: n, until: performance.now() + seconds * 1000 };
}

// ---------- greeting on open ----------

function greet() {
  const today = dayKey();
  if (!save.seenIntro) {
    say('Hej! Det här är din trädgård. Och där borta ligger ett ägg...');
    say('Ägget kläcks när du klarar ditt första mål för dagen. Små mål räcker, som 5 armhävningar.');
    say('Tryck på marken för att gå, och på saker för att undersöka dem. Dina mål hittar du under MÅL.');
    save.seenIntro = true;
  } else if (save.lastOpenDay !== today) {
    const h = new Date().getHours();
    const hello = h < 10 ? 'God morgon' : h < 17 ? 'Hej igen' : 'God kväll';
    say(`${hello}! Ny dag, nya mål. ${name()} väntar på dig.`);
  }
  const m = mood(save.pet);
  if (m === 'starving') say(`${name()} är jättehungrig! Klara ett mål så blir det mat.`);
  else if (m === 'hungry') say(`${name()} börjar bli hungrig.`);
  save.lastOpenDay = today;
  save_();
}

// ---------- events and the text box ----------

function enqueue(events: GameEvent[]) {
  for (const ev of events) {
    if (ev.kind === 'evolve' && !shownLook) shownLook = ev.from;
    queue.push(ev);
  }
}

function nextEvent() {
  const ev = queue.shift();
  if (!ev) return;
  if (ev.kind === 'msg') {
    if (ev.toast) note(ev.text);
    else openBox(ev.text);
    if (ev.sfx) sfx[ev.sfx]();
  } else if (ev.kind === 'evolve') {
    openBox(ev.from.stage === 'egg' ? 'Oj! Ägget rör på sig...' : `Vad? ${name()} förändras!`);
    queue.unshift({ kind: 'anim', from: ev.from, to: ev.to });
  } else if (ev.kind === 'call') {
    ev.fn();
  } else {
    anim = { from: ev.from, to: ev.to, t: 0 };
    shownLook = null;
    sfx.evolve();
  }
}

function boxChars() {
  return Math.floor((VW - 4 - 16) / CHAR_W);
}

function openBox(text: string) {
  const lines = wrap(text, boxChars());
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += SAY_LINES) pages.push(lines.slice(i, i + SAY_LINES));
  box = { pages, page: 0, shown: 0 };
  target = null;
}

function pageLength(b: Box) {
  return b.pages[b.page].join('').length;
}

function finishEvolution(to: Look, from: Look) {
  anim = null;
  if (from.stage === 'egg') {
    say(`Ägget kläcktes! Säg hej till ${name()}!`);
    say(`${name()} blir hungrig med tiden. Varje mål du klarar blir mat, och laddar en förmåga till striderna.`);
  } else if (to.stage === 'adult' && to.form) {
    say(`${name()} utvecklades till ${lookName(to)}!`);
    say(`Det blev ${lookName(to)} för att du klarat flest mål i kategorin ${CATEGORIES[to.form].label}.`);
  } else {
    say(`${name()} växte och är nu en ${lookName(to)}!`);
  }
  showEmote('heart', 3);
}

// ---------- menus ----------

const host: MenuHost = {
  get save() {
    return save;
  },
  persist: save_,
  queue: enqueue,
  play: (n) => sfx[n](),
  setSound,
  setMusic: (on) => (on ? playMusic() : stopMusic()),
  monsters: () =>
    (Object.keys(MONSTER_INFO) as MonsterKind[]).map((kind) => ({
      kind,
      name: MONSTER_INFO[kind].name,
      world: ZONE_NAMES[monsters.find((mo) => mo.kind === kind)!.zone],
      boss: !!MONSTER_INFO[kind].boss,
      sprite: MONSTER_ART[kind],
    })),
  reset: () => {
    const { goals, sound, music } = save;
    save = freshSave();
    Object.assign(save, { goals, sound, music });
    save.seenIntro = true;
    save.lastOpenDay = dayKey();
    if (!inGarden()) {
      setZone('garden');
      player.place(8, 4);
    }
    pet.place(5, 5);
    shownLook = null;
    queue = [];
    say('Ett nytt ägg! Klara ett mål för att kläcka det.');
    save_();
  },
  onClose: () => {
    menuOpen = false;
    input.clearPresses();
    queue.push({ kind: 'call', fn: feedFromPocket });
  },
};

function openMenu(which: 'goals' | 'status') {
  menuOpen = true;
  target = null;
  sfx.open();
  if (which === 'goals') openGoals(host);
  else openStatus(host);
}

// ---------- zones ----------

const ZONE_NAMES: Record<ZoneId, string> = { garden: 'Hemträdgården', desert: 'Solsandsöknen', frost: 'Frostgrottan', forest: 'Molnskogen', house: 'Ditt hus' };
const FADE = 0.35;
/** A world change in progress: fade out, swap, fade in. */
let travel: { to: ZoneId; t: number; swapped: boolean } | null = null;
/** The world's name, shown on a sign for a moment after arriving. */
let banner: { text: string; t: number } | null = null;

/** Walk off the edge of a world: fade to black, change world, fade back in. */
/** Worlds behind a boss: the badge from the previous world's boss opens the way. */
const UNLOCK: Partial<Record<ZoneId, { badge: ZoneId; boss: string }>> = {
  frost: { badge: 'desert', boss: 'Skorpis i Solsandsöknen' },
  forest: { badge: 'frost', boss: 'Istroll i Frostgrottan' },
};
const isLocked = (id: ZoneId) => !!UNLOCK[id] && !save.badges.includes(UNLOCK[id]!.badge);

/** Exits in the current world that lead to a locked world, with their tiles (a boulder is drawn on them). */
function lockedExits(): { x: number; y: number }[] {
  return Object.entries(EXITS)
    .filter(([, e]) => e.zone === currentZone() && isLocked(e.to))
    .map(([ch]) => find(ch));
}

/** A signpost tells where the nearest exit leads, and what opens it if it is locked. */
function readSignpost(x: number, y: number) {
  const exits = Object.entries(EXITS)
    .filter(([, e]) => e.zone === currentZone())
    .map(([ch, e]) => ({ e, at: find(ch) }))
    .sort((a, b) => Math.abs(a.at.x - x) + Math.abs(a.at.y - y) - (Math.abs(b.at.x - x) + Math.abs(b.at.y - y)));
  const near = exits[0];
  if (!near) return;
  const [ix, iy] = near.e.inward;
  const way = ix > 0 ? 'västerut' : ix < 0 ? 'österut' : iy > 0 ? 'norrut' : 'söderut';
  const lock = UNLOCK[near.e.to];
  const text =
    lock && isLocked(near.e.to)
      ? `Skylt: ${ZONE_NAMES[near.e.to]}, ${way}. Vägen är blockerad. Besegra ${lock.boss} och få ${BADGES[lock.badge]} för att komma förbi.`
      : `Skylt: ${ZONE_NAMES[near.e.to]}, ${way}. Gå ut genom öppningen här bredvid.`;
  say(text);
}

function startTravel(id: ZoneId) {
  target = null;
  if (inGarden() && save.pet.stage === 'egg' && id !== 'house') {
    player.place(gardenExit.x - 1, gardenExit.y);
    player.dir = 'left';
    return say('Öknen är farlig på egen hand. Kläck ägget först, så kan ditt husdjur följa med!');
  }
  const lock = UNLOCK[id];
  if (lock && isLocked(id)) {
    // Step back off the exit and explain what opens it.
    const [ch, exit] = Object.entries(EXITS).find(([, e]) => e.zone === currentZone() && e.to === id)!;
    const at = find(ch);
    player.place(at.x + exit.inward[0], at.y + exit.inward[1]);
    player.dir = dirTo(-exit.inward[0], -exit.inward[1]);
    sfx.bump();
    return say(`En stor sten blockerar vägen till ${ZONE_NAMES[id]}. Besegra ${lock.boss} och få ${BADGES[lock.badge]} för att komma förbi.`);
  }
  travel = { to: id, t: 0, swapped: false };
  sfx.open();
}

function updateTravel(dt: number) {
  if (banner && (banner.t += dt) > 2.6) banner = null;
  if (!travel) return false;
  travel.t += dt;
  if (!travel.swapped && travel.t >= FADE) {
    travel.swapped = true;
    enterZone(travel.to);
  }
  if (travel.t >= FADE * 2) travel = null;
  return true;
}

let eggSpot: [number, number] = [5, 5];
/** Last night the pet slept in the bed (a date key), so the joy bonus is once per night. */
let lastBedNight = '';

function useBed() {
  const p = save.pet;
  if (!isNight()) return say('Sängen är bäddad och ser mysig ut. Kom tillbaka på kvällen och sov.');
  if (p.stage === 'egg') return say('Du stoppar om dig och drömmer om vad som finns i ägget. God natt!');
  const night = dayKey(new Date(Date.now() - 12 * 3600_000));
  if (lastBedNight !== night) {
    lastBedNight = night;
    p.joy = Math.min(100, p.joy + 10);
    save_();
  }
  showEmote('zz', 3);
  say(`Du och ${name()} kryper ner i sängen. ${name()} ser jättenöjd ut. God natt!`);
}

function enterZone(id: ZoneId) {
  target = null;
  if (id !== 'garden' && id !== 'house' && save.pet.stage === 'egg') return startTravel(id);
  const egg = save.pet.stage === 'egg';
  // The egg stays where it lies in the garden while you visit the house.
  if (egg && currentZone() === 'garden') eggSpot = [pet.tx, pet.ty];
  const from = currentZone();
  setZone(id);
  setSong(zoneSong());
  banner = { text: ZONE_NAMES[id], t: 0 };
  const a = arrival(id, from === id ? 'garden' : from);
  player.place(...a.player);
  if (egg) pet.place(...(id === 'garden' ? eggSpot : a.pet));
  else pet.place(...a.pet);
  if (id === 'house' && !save.seenHouse) {
    save.seenHouse = true;
    save_();
    say('Välkommen hem! Här inne finns en säng att sova i och en bokhylla full av kunskap.');
  }
  player.dir = pet.dir = a.dir;
  for (const mo of here()) spawn(mo);
  if (id === 'frost' && !save.seenFrost) {
    save.seenFrost = true;
    save_();
    say('Brr! Frostgrottan. Här bor monster som kan allt om databaser och cache.');
    say('Monstren här är starkare. Se till att ' + name() + ' är mätt innan ni slåss!');
  }
  if (id === 'forest' && !save.seenForest) {
    save.seenForest = true;
    save_();
    say('Molnskogen! Fåglar kvittrar och en bäck porlar. Här kan monstren allt om nätverk och API:er.');
    say('Långt in i skogen mullrar Ovädret, skogens boss. Besegra bossen i varje värld för att få dess märke!');
  }
  if (id === 'desert') {
    if (!save.seenDesert) {
      save.seenDesert = true;
      save_();
      say(`Öknen! ${name()} följer med dig här. Bland dynerna strövar monster.`);
      say('Tryck på ett monster för att utmana det. Du slåss med kunskap: svara rätt på frågor om systemdesign så anfaller ' + name() + '.');
      say('Varje strid gör ' + name() + ' lite hungrigare, så glöm inte dina mål!');
    }
  }
}

// ---------- battles ----------

const zoneSong = (): SongId => WORLD[currentZone()].song;

/** The pet's attack, named after what it has grown into. */
function petMove(): string {
  const p = save.pet;
  if (p.stage === 'adult' && p.form) return { body: 'KRAFTSMOCKA', mind: 'TANKEBLIXT', heart: 'KRAMSTORM', home: 'STÄDVIRVEL' }[p.form];
  return p.stage === 'child' ? 'SVANSSLAG' : 'KNUFF';
}

/** Practice against the training dummy in the garden: any topic, review questions first, no hunger cost and no XP. */
function practice() {
  if (save.pet.stage === 'egg') return say('Träningsdockan väntar på att ägget ska kläckas.');
  sfx.open();
  queue.push({
    kind: 'call',
    fn: () => {
      menuOpen = true;
      target = null;
      setSong('battle');
      const look = save.pet;
      openBattle({
        petName: name(),
        petLevel: levelOf(save.pet.xp),
        petXp: { now: save.pet.xp, levelStart: xpForLevel(levelOf(save.pet.xp)), levelEnd: xpForLevel(levelOf(save.pet.xp) + 1) },
        petMove: petMove(),
        petHearts: petHearts(save.pet),
        petLayers: [[petSprite(look), 0, 0], ...(save.hat ? [[HAT_ART[save.hat], 3, HEAD_TOP[look.stage] - 4] as [typeof HAT_ART.cap, number, number]] : [])],
        foe: { name: 'Träningsdocka', level: levelOf(save.pet.xp), sprite: TILE_ART.A, hearts: 5, move: 'STRÅPUFF' },
        scene: WORLD.garden.scene,
        pool: ALL_QUESTIONS,
        mastered: save.know.mastered,
        review: reviewIds(save),
        practice: true,
        play: (n) => sfx[n](),
        onDone: ({ correct, wrong }) => {
          menuOpen = false;
          input.clearPresses();
          setSong(zoneSong());
          noteAnswers(save, correct, wrong);
          save_();
        },
      });
    },
  });
}

function challenge(mo: Monster) {
  const info = MONSTER_INFO[mo.kind];
  mo.m.dir = dirTo(player.tx - mo.m.tx, player.ty - mo.m.ty);
  if (save.pet.hunger <= 0) {
    showEmote('drop');
    return say(`${name()} är för hungrig för att slåss. Klara ett mål och mata den först!`);
  }
  sfx.open();
  if (mo.gold) note(`En gyllene ${info.name}! Dubbel XP.`);
  if (info.boss) say(`Bossen ${info.name} reser sig! ${info.hearts} liv och nivå ${info.level}. ${BADGES[mo.zone] && !save.badges.includes(mo.zone) ? `Vinn för att få ${BADGES[mo.zone]}!` : ''}`);
  queue.push({
    kind: 'call',
    fn: () => {
      menuOpen = true;
      target = null;
      startBattle(save);
      recordMonster(save, mo.kind, false);
      setSong('battle');
      const look = save.pet;
      openBattle({
        petName: name(),
        petLevel: levelOf(save.pet.xp),
        petXp: { now: save.pet.xp, levelStart: xpForLevel(levelOf(save.pet.xp)), levelEnd: xpForLevel(levelOf(save.pet.xp) + 1) },
        petMove: petMove(),
        xpMultiplier: mo.gold ? 2 : 1,
        petHearts: petHearts(save.pet),
        petLayers: [[petSprite(look), 0, 0], ...(save.hat ? [[HAT_ART[save.hat], 3, HEAD_TOP[look.stage] - 4] as [typeof HAT_ART.cap, number, number]] : [])],
        foe: {
          name: mo.gold ? `Gyllene ${info.name}` : info.name,
          level: info.level,
          sprite: (mo.gold ? GOLD_ART : MONSTER_ART)[mo.kind],
          hearts: info.hearts,
          move: info.move,
        },
        scene: WORLD[currentZone()].scene,
        pool: poolFor(WORLD[currentZone()].topic),
        mastered: save.know.mastered,
        review: reviewIds(save),
        charges: { ...save.charges },
        useCharge: (c) => {
          const ok = useCharge(save, c);
          save_();
          return ok;
        },
        play: (n) => sfx[n](),
        onDone: ({ won, fled, correct, wrong }) => {
          menuOpen = false;
          input.clearPresses();
          setSong(zoneSong());
          noteAnswers(save, correct, wrong);
          if (won) mo.deadUntil = performance.now() + RESPAWN_MS;
          if (won) recordMonster(save, mo.kind, true, mo.gold);
          const badge = BADGES[mo.zone];
          if (won && info.boss && badge && !save.badges.includes(mo.zone)) {
            save.badges.push(mo.zone);
            queue.push({ kind: 'call', fn: () => sfx.victory() });
            say(`Du fick ${badge}! Det syns under STATUS. ${save.badges.length === Object.keys(BADGES).length ? 'Du har alla märken. Du är en riktig systemdesigner!' : ''}`);
          }
          if (fled && correct.length === 0) note(`Du och ${name()} smet undan.`);
          else enqueue(battleReward(save, correct, won, mo.gold ? `gyllene ${info.name}` : info.name, mo.gold ? 2 : 1));
          save_();
        },
      });
    },
  });
}

// ---------- interaction ----------

function interactAt(x: number, y: number) {
  if (x === pet.tx && y === pet.ty) return patPet();
  const mo = monsterAt(x, y);
  if (mo) return challenge(mo);
  switch (tileAt(x, y)) {
    case 'c':
      return note('Aj! Kaktusen sticks.');
    case 'o':
      return note('En solvarm sten.');
    case 'p':
      return note('En palm. Skönt med lite skugga.');
    case 'x':
      return note('Gamla ben... Här har någon glömt att mata sitt husdjur.');
    case 'T':
      return note('En uråldrig pelare. Någon har ristat in: "Cacha klokt."');
    case '^':
      return note('Klippväggen är för brant att klättra på.');
    case 'V':
      return note('Kall, mörk grottvägg.');
    case 'I':
      return note('Ett isblock. Du ser din spegelbild i det.');
    case 'k':
      return note('En glittrande iskristall. Den surrar svagt, som en server i ett kallt rum.');
    case 'm':
      return note('En snögubbe! Någon har gett den en morotsnäsa.');
    case 'y':
      return note('En snötyngd gran.');
    case 'q':
      return note('Den frusna sjön håller inte för att gå på.');
    case 'Q':
      return note('Ett mossigt träd. Högt upp hörs fåglar.');
    case 'Z':
      return note('Skogen är för tät här.');
    case 'u':
      return note('En röd svamp med vita prickar. Ät den inte!');
    case 'r':
      return note('En porlande bäck. Det finns en bro längre fram.');
    case 'B': {
      const r = fillBowl(save);
      if (r.kind === 'ok' && r.food) {
        sfx.blip();
        const left = save.pocket.length;
        say(
          `Du lade "${r.food.title}" i skålen${r.food.golden ? ' (gyllene!)' : ''}. ` +
            (save.pet.stage === 'egg' ? 'Ägget kan inte äta än...' : `${name()} kommer springande!`) +
            (left ? ` ${left} kvar i fickan.` : ''),
        );
      } else if (r.kind === 'full') say('Skålen är redan full. Vänta tills den är tom.');
      else say('Fickan är tom. Klara ett mål under MÅL så får du mat att lägga här!');
      save_();
      return;
    }
    case 'S':
      return openMenu('goals');
    case 'D':
      return startTravel('house');
    case 'O':
      return readSignpost(x, y);
    case 'A': {
      const n = reviewIds(save).length;
      say(`En träningsdocka. Här kan ${name()} öva utan att bli hungrig, men det ger ingen XP. ${n ? `Du har ${n} ${n === 1 ? 'fråga' : 'frågor'} att repetera.` : ''}`);
      return practice();
    }
    case 'L':
      return useBed();
    case 'U': {
      // The bookshelf: read up on a random question, with its answer.
      const q = ALL_QUESTIONS[Math.floor(Math.random() * ALL_QUESTIONS.length)];
      say(`Du bläddrar i en bok. "${q.q}"`);
      return say(`Svaret: ${q.a[0]}. ${q.why}`);
    }
    case 'P':
      return note('En krukväxt. Den verkar trivas.');
    case 'X':
      return note(inGarden() ? 'Ditt lilla hus.' : 'Väggen är tapetserad i ett varmt mönster.');
    case 'Y':
      return note(isNight() ? 'Ute är det mörkt. Stjärnorna lyser.' : 'Solen skiner in genom fönstret.');
    case 'N':
      return note('Genom fönstret ser du ett mysigt litet rum.');
    case 'R':
    case 'W':
      return note('Ditt lilla hus.');
    case 'w':
      return note('Vattnet glittrar i solen.');
    case '#':
      return note('Ett stort, gammalt träd.');
    case '*':
      return note('En rund liten buske. Det prasslar i den.');
  }
}

function patPet() {
  const p = save.pet;
  if (p.stage === 'egg') return note('Ägget är varmt. Något rör sig därinne...');
  if (isNight() && inGarden() && !save.bowlFull) {
    showEmote('zz');
    return note(`Zzz... ${name()} sover. Den vaknar klockan ${WAKE_AT}. Sov gott du också!`);
  }
  pet.dir = dirTo(player.tx - pet.tx, player.ty - pet.ty);
  const now = performance.now();
  if (now - lastPetPat > 20_000) {
    p.joy = Math.min(100, p.joy + 3);
    lastPetPat = now;
    save_();
  }
  sfx.pet();
  const m = mood(p);
  if (m === 'starving') {
    showEmote('drop');
    note(`${name()} ser svag ut... Den behöver mat. Klara ett mål!`);
  } else if (m === 'hungry') {
    showEmote('bang');
    note(`${name()} kurrar i magen.`);
  } else if (m === 'sad') {
    showEmote('drop');
    note(`${name()} ser lite ledsen ut. Klara ett mål för att pigga upp den!`);
  } else {
    showEmote('heart');
    note(m === 'happy' ? `${name()} hoppar av glädje!` : `${name()} gillar att bli klappad.`);
  }
}

// ---------- touch: tap to walk, tap things to use them ----------

let dragging = false;

function toGame(e: PointerEvent) {
  return { x: e.clientX / SCALE, y: e.clientY / SCALE };
}

function aimAt(gx: number, gy: number, fromDrag: boolean) {
  const { cx, cy } = camera();
  const wx = gx + cx;
  const wy = gy + cy;
  if (!fromDrag) {
    const mo = here().find((m) => hits(m.m, wx, wy));
    if (mo) return void (target = { kind: 'monster', mo });
    if (hits(pet, wx, wy)) return void (target = { kind: 'pet' });
  }
  const x = Math.floor(wx / TILE);
  const y = Math.floor(wy / TILE);
  const { w, h } = mapSize();
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  if (walkable(x, y)) target = { kind: 'walk', x, y };
  else if (!fromDrag) target = { kind: 'use', x, y };
}

function hits(m: Mover, wx: number, wy: number) {
  return wx >= m.x - 2 && wx < m.x + TILE + 2 && wy >= m.y - 4 && wy < m.y + TILE + 2;
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  onGesture();
  if (menuOpen || anim) return;
  if (box || queue.length) return input.press('a');
  const { x, y } = toGame(e);
  if (inside(buttons.goals, x, y)) return openMenu('goals');
  if (inside(buttons.status, x, y)) return openMenu('status');
  if (updateReady && inside(buttons.update, x, y)) return startUpdate();
  canvas.setPointerCapture(e.pointerId);
  dragging = true;
  aimAt(x, y, false);
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging || box || menuOpen) return;
  // Dragging steers the walk, so you can hold a finger down and lead the way.
  if (target?.kind === 'walk') {
    const { x, y } = toGame(e);
    aimAt(x, y, true);
  }
});
const endDrag = () => {
  dragging = false;
  input.release('a');
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- update ----------

// In the garden the pet is in the way; in the desert it follows, so the player may pass through it.
const blockedByPet = (x: number, y: number) => (inGarden() && x === pet.tx && y === pet.ty) || !!monsterAt(x, y);
/** For the pet and monsters: not onto the player, another creature, or a zone exit. */
const blockedByPlayer = (x: number, y: number) =>
  (x === player.tx && y === player.ty) || 'EGFHJKDM'.includes(tileAt(x, y)) || !!monsterAt(x, y);
const adjacent = (ax: number, ay: number, bx: number, by: number) => Math.abs(ax - bx) + Math.abs(ay - by) === 1;

/** One step of tap-to-move. Called whenever the player is standing still. */
function followTarget() {
  if (!target) return;
  if (target.kind === 'walk') {
    const { x, y } = target;
    if (player.tx === x && player.ty === y) return void (target = null);
    // Tapped the pet's tile? Walking there is impossible, so go and pat it instead.
    if (x === pet.tx && y === pet.ty && save.pet.stage !== 'egg') return void (target = { kind: 'pet' });
    const d = stepToward(player.tx, player.ty, (tx, ty) => tx === x && ty === y, blockedByPet);
    if (!d || !player.tryStep(d, blockedByPet)) target = null;
    return;
  }
  const goal =
    target.kind === 'pet'
      ? { x: pet.tx, y: pet.ty }
      : target.kind === 'monster'
        ? { x: target.mo.m.tx, y: target.mo.m.ty }
        : { x: target.x, y: target.y };
  if (target.kind === 'monster' && !alive(target.mo)) return void (target = null);
  if (adjacent(player.tx, player.ty, goal.x, goal.y)) {
    player.dir = dirTo(goal.x - player.tx, goal.y - player.ty);
    target = null;
    return interactAt(goal.x, goal.y);
  }
  const d = stepToward(player.tx, player.ty, (tx, ty) => adjacent(tx, ty, goal.x, goal.y), blockedByPet);
  if (!d || !player.tryStep(d, blockedByPet)) target = null;
}

/** In the desert the pet walks behind the player. */
function followPlayer(dt: number) {
  pet.update(dt, input.isHeld('b') ? 8 : 5.2);
  if (pet.moving) return;
  const dist = Math.abs(pet.tx - player.tx) + Math.abs(pet.ty - player.ty);
  if (dist === 1) return void (pet.dir = dirTo(player.tx - pet.tx, player.ty - pet.ty));
  const d = stepToward(pet.tx, pet.ty, (x, y) => adjacent(x, y, player.tx, player.ty), blockedByPlayer);
  if (d) pet.tryStep(d, blockedByPlayer);
}

function updateMonsters(dt: number) {
  if (inGarden()) return;
  const blocked = (x: number, y: number) => blockedByPlayer(x, y) || (x === pet.tx && y === pet.ty);
  for (const mo of here()) {
    if (mo.deadUntil) spawn(mo); // back after a defeat
    mo.m.update(dt, 2);
    if (mo.m.moving || (target?.kind === 'monster' && target.mo === mo)) continue;
    mo.wait -= dt;
    if (mo.wait > 0) continue;
    const mood = MONSTER_INFO[mo.kind].mood;
    // Monsters are livelier at night.
    const pace = isNight() ? 0.5 : 1;
    mo.wait = (mood === 'still' ? 4 + Math.random() * 5 : 1.2 + Math.random() * 3) * pace;
    const dirs = ['up', 'down', 'left', 'right'] as const;
    const dx = player.tx - mo.m.tx;
    const dy = player.ty - mo.m.ty;
    const near = Math.abs(dx) + Math.abs(dy);
    let d: (typeof dirs)[number] = dirs[Math.floor(Math.random() * 4)];
    if (mood === 'curious' && near <= 5 && near > 1) d = dirTo(dx, dy);
    else if (mood === 'shy' && near <= 3) d = dirTo(-dx, -dy);
    // Stay within a few tiles of home so they are easy to find again.
    const [hx, hy] = mo.home;
    const far = (x: number, y: number) => Math.abs(x - hx) + Math.abs(y - hy) > 3;
    mo.m.tryStep(d, (x, y) => blocked(x, y) || far(x, y));
  }
}

function updatePet(dt: number) {
  const p = save.pet;
  if (p.stage === 'egg') return;
  if (!inGarden()) return followPlayer(dt);
  const m = mood(p);
  pet.update(dt, m === 'starving' ? 2 : 3.5);
  if (pet.moving) return;

  if (save.bowlFull) {
    const nextToBowl = (x: number, y: number) => adjacent(x, y, bowl.x, bowl.y);
    if (nextToBowl(pet.tx, pet.ty)) {
      pet.dir = dirTo(bowl.x - pet.tx, bowl.y - pet.ty);
      eatTimer += dt;
      if (eatTimer > 0.8) {
        eatTimer = 0;
        const { golden, title } = eat(save);
        save_();
        if (golden) sfx.level();
        else sfx.eat();
        showEmote('heart', golden ? 3 : 1.6);
        note(golden ? `${name()} åt gyllene "${title}" och är proppmätt!` : `${name()} åt "${title}". Mums!`);
        if (p.hunger < 100) autoFillBowl(save);
      }
      return;
    }
    const d = stepToward(pet.tx, pet.ty, nextToBowl, blockedByPlayer);
    if (d) pet.tryStep(d, blockedByPlayer);
    return;
  }

  // Asleep at night (it still wakes up for food), and holds still while the player comes over to pat it.
  if (isNight() || target?.kind === 'pet') return;
  petWait -= dt;
  if (petWait > 0) return;
  const lazy = m === 'starving' || m === 'sad' ? 2 : 1;
  petWait = (0.8 + Math.random() * 2.5) * lazy;
  const dirs = ['up', 'down', 'left', 'right'] as const;
  const d = dirs[Math.floor(Math.random() * 4)];
  if (Math.random() < 0.3) pet.dir = d;
  else pet.tryStep(d, blockedByPlayer);
}

function updateMoodEmotes(dt: number) {
  moodTimer -= dt;
  if (moodTimer > 0) return;
  moodTimer = 7 + Math.random() * 6;
  if (isNight()) return;
  const m = mood(save.pet);
  if (m === 'starving' || m === 'hungry') showEmote('bang');
  else if (m === 'sad') showEmote('drop');
  else if (m === 'happy' && Math.random() < 0.5) showEmote('note');
}

function update(dt: number) {
  tickTimer += dt;
  if (tickTimer > 5) {
    tickTimer = 0;
    decay(save);
    save_();
  }
  updateToasts(dt);
  if (menuOpen) return input.clearPresses();
  if (updateTravel(dt)) return input.clearPresses();

  if (anim) {
    anim.t += dt;
    if (anim.t >= EVOLVE_SECONDS) finishEvolution(anim.to, anim.from);
    return input.clearPresses();
  }

  if (box) {
    const len = pageLength(box);
    if (box.shown < len) {
      const before = Math.floor(box.shown);
      box.shown = Math.min(len, box.shown + dt * 45);
      if (Math.floor(box.shown) !== before && before % 2 === 0) sfx.text();
    }
    if (input.take('a') || input.take('b')) {
      if (box.shown < len) box.shown = len;
      else if (++box.page >= box.pages.length) box = null;
      else box.shown = 0;
    }
    input.clearPresses();
    if (!box) nextEvent();
    return;
  }
  if (queue.length) return nextEvent();

  if (input.take('start')) return openMenu('goals');
  if (input.take('select')) return openMenu('status');
  if (input.take('a') && !player.moving) {
    const { x, y } = player.ahead();
    interactAt(x, y);
  }
  input.take('b');

  if (!player.moving) {
    const d = input.dir();
    bumpCooldown -= dt;
    if (d) {
      target = null;
      if (!player.tryStep(d, blockedByPet) && bumpCooldown <= 0) {
        sfx.bump();
        bumpCooldown = 0.35;
      }
    } else followTarget();
  }
  player.update(dt, input.isHeld('b') ? 8 : 5);
  if (!player.moving) {
    const exit = EXITS[tileAt(player.tx, player.ty)];
    if (exit) startTravel(exit.to);
  }
  updatePet(dt);
  updateMonsters(dt);
  updateMoodEmotes(dt);
}

// ---------- render ----------

/** The part of the screen not covered by the HUD (top) and the MÅL/STATUS buttons (bottom). */
const viewTop = () => SAFE_TOP + HUD_H;
const viewBottom = () => SAFE_BOTTOM + 21;

function camera() {
  // Follow the player inside the free area [lo, view - hi], so the map's edge rows can scroll out from
  // under the HUD and the buttons instead of being hidden behind them; a map that fits is centred.
  const follow = (pos: number, view: number, size: number, lo: number, hi: number) => {
    const free = view - lo - hi;
    if (free >= size) return -(lo + Math.floor((free - size) / 2));
    return Math.round(Math.max(-lo, Math.min(size - view + hi, pos + 8 - lo - free / 2)));
  };
  const { w, h } = mapSize();
  return { cx: follow(player.x, VW, w * TILE, 0, 0), cy: follow(player.y, VH, h * TILE, viewTop(), viewBottom()) };
}

function drawWorld(time: number) {
  const { cx, cy } = camera();
  rect(ctx, 0, 0, VW, VH, 3);
  ctx.drawImage(background(), -cx, -cy);
  for (const at of lockedExits()) draw(ctx, TILE_ART.o, at.x * TILE - cx, at.y * TILE - cy);

  const waterFrame = WATER_FRAMES[Math.floor(time / 450) % WATER_FRAMES.length];
  for (let y = Math.max(0, Math.floor(cy / TILE)); y <= Math.floor((cy + VH) / TILE); y++)
    for (let x = Math.max(0, Math.floor(cx / TILE)); x <= Math.floor((cx + VW) / TILE); x++)
      if (tileAt(x, y) === 'w') draw(ctx, waterFrame, x * TILE - cx, y * TILE - cy);
      else if (tileAt(x, y) === 'r') draw(ctx, STREAM_FRAMES[Math.floor(time / 220) % STREAM_FRAMES.length], x * TILE - cx, y * TILE - cy);
  if (inGarden()) draw(ctx, save.bowlFull ? (save.bowlGolden ? BOWL.golden : BOWL.full) : BOWL.empty, bowl.x * TILE - cx, bowl.y * TILE - cy);

  // Where the player is walking to.
  if (target?.kind === 'walk' && Math.floor(time / 250) % 2 === 0) {
    const mx = target.x * TILE - cx;
    const my = target.y * TILE - cy;
    for (const [ox, oy] of [[1, 1], [11, 1], [1, 11], [11, 11]]) {
      rect(ctx, mx + ox, my + oy, 4, 1, 3);
      rect(ctx, mx + ox + (ox > 1 ? 3 : 0), my + oy + (oy > 1 ? -3 : 0), 1, 4, 3);
    }
  }

  // Night: dim the world; the characters stay lit so they're easy to see.
  const night = isNight();
  // Lights are on indoors.
  if (night && currentZone() !== 'house') {
    ctx.globalAlpha = 0.5;
    rect(ctx, 0, 0, VW, VH, '#1a2050');
    ctx.globalAlpha = 1;
  }

  const look = shownLook ?? save.pet;
  const asleep = night && inGarden() && look.stage !== 'egg' && !pet.moving;
  const m = mood(save.pet);
  const petBob = look.stage === 'egg' ? 0 : pet.moving ? Math.floor(time / 120) % 2 : Math.floor(time / (m === 'starving' ? 900 : 500)) % 2;
  const eggWobble = look.stage === 'egg' && Math.floor(time / 1800) % 3 === 0 ? (Math.floor(time / 150) % 2 ? 1 : -1) : 0;
  const walking = player.moving ? Math.floor(time / 130) % 2 : 0;

  for (const mo of here()) {
    const bob = mo.m.moving ? Math.floor(time / 140) % 2 : Math.floor((time + mo.home[0] * 97) / 600) % 2;
    draw(ctx, (mo.gold ? GOLD_ART : MONSTER_ART)[mo.kind], mo.m.x - cx, mo.m.y - cy + bob, mo.m.dir === 'right');
    if (mo.gold) {
      // Sparkles that hop around a golden monster.
      const k = Math.floor(time / 180);
      for (let i = 0; i < 2; i++) {
        const a = ((k + i * 5) % 8) * (Math.PI / 4);
        rect(ctx, mo.m.x - cx + 8 + Math.round(Math.cos(a) * 10), mo.m.y - cy + 8 + Math.round(Math.sin(a) * 10), 1, 1, '#ffffff');
      }
    }
  }

  const drawPet = () => {
    if (look.stage === 'egg' && !inGarden()) return;
    const px = pet.x - cx + eggWobble;
    const py = pet.y - cy + petBob;
    // Walking: a little squash-and-stretch hop every other step.
    const hop = pet.moving && look.stage !== 'egg' && Math.floor(time / 120) % 2 === 0;
    if (hop) ctx.drawImage(toCanvas(petSprite(look), pet.dir === 'left'), Math.round(px - 1), Math.round(py + 2), 18, 14);
    else draw(ctx, petSprite(look), px, py, pet.dir === 'left');
    if (save.hat && look.stage !== 'egg') draw(ctx, HAT_ART[save.hat], px + 3, py + HEAD_TOP[look.stage] - 4, pet.dir === 'left');
    if (emote && time < emote.until) draw(ctx, EMOTE[emote.name], px + 4, py - 10);
    else if (asleep) draw(ctx, EMOTE.zz, px + 9, py - 8 - (Math.floor(time / 900) % 2), false, 0);
  };
  const drawPlayer = () => {
    const frames = player.dir === 'up' ? TRAINER.up : player.dir === 'down' ? TRAINER.down : TRAINER.side;
    draw(ctx, frames[walking], player.x - cx, player.y - cy - 2, player.dir === 'left');
  };
  // Whoever is lower on screen is drawn last, so they appear in front.
  if (pet.y > player.y) drawPlayer(), drawPet();
  else drawPet(), drawPlayer();

  if (isWinter() && inGarden()) drawSnow(time, night);
}

/** Falling snow in screen space: each flake has a fixed lane, speed and sway derived from its index. */
function drawSnow(time: number, night: boolean) {
  const t = time / 1000;
  const count = Math.round((VW * VH) / 450);
  for (let i = 0; i < count; i++) {
    const r1 = ((i * 7919) % 1000) / 1000;
    const r2 = ((i * 104729) % 1000) / 1000;
    const speed = 6 + r2 * 10;
    const x = (((r1 * VW + Math.sin(t * 0.8 + i) * 4 + t * 3) % VW) + VW) % VW;
    const y = (r2 * VH + t * speed) % VH;
    const fx = Math.round(x);
    const fy = Math.round(y);
    const size = r1 > 0.7 ? 2 : 1;
    rect(ctx, fx, fy, size, size, night ? 0 : '#ffffff');
  }
}

function drawMeter(x: number, y: number, w: number, value: number, blink: boolean, fill: string) {
  rect(ctx, x, y, w, 5, 0);
  rect(ctx, x + 1, y + 1, w - 2, 3, 3);
  if (!blink) rect(ctx, x + 1, y + 1, Math.round(((w - 2) * value) / 100), 3, fill);
}

function drawHud(time: number) {
  const p = save.pet;
  const top = SAFE_TOP;
  rect(ctx, 0, 0, VW, top + HUD_H, 3);
  const blink = Math.floor(time / 400) % 2 === 0;
  const meterW = Math.max(18, Math.min(34, Math.floor((VW - 80) / 2)));
  let x = 2;
  draw(ctx, ICON.food, x, top + 2, false, 0);
  drawMeter((x += 9), top + 3, meterW, p.hunger, p.hunger < 25 && p.stage !== 'egg' && blink, '#f0a040');
  draw(ctx, ICON.joy, (x += meterW + 4), top + 2, false, 0);
  drawMeter((x += 9), top + 3, meterW, p.joy, p.joy < 25 && p.stage !== 'egg' && blink, '#f07890');
  const lv = `LV${levelOf(p.xp)}`;
  drawText(ctx, lv, VW - 2 - lv.length * CHAR_W, top + 2, 0);
}

function drawButton(r: Hit, label: string) {
  rect(ctx, r.x, r.y, r.w, r.h, 3);
  rect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 0);
  rect(ctx, r.x + 1, r.y + r.h - 2, r.w - 2, 1, 1);
  drawText(ctx, label, r.x + 5, r.y + 4, 3);
}

/** "UPPDATERA!" under the HUD while a newer build is waiting. */
function drawUpdateButton(time: number) {
  const label = 'UPPDATERA!';
  const w = label.length * CHAR_W + 9;
  buttons.update = { x: Math.round((VW - w) / 2), y: SAFE_TOP + HUD_H + 4, w, h: 15 };
  rect(ctx, buttons.update.x + 2, buttons.update.y + 2, w, 15, 'rgba(0,0,0,0.3)');
  rect(ctx, buttons.update.x, buttons.update.y, w, 15, 3);
  rect(ctx, buttons.update.x + 1, buttons.update.y + 1, w - 2, 13, Math.floor(time / 500) % 2 ? '#f8d048' : '#ffe890');
  drawText(ctx, label, buttons.update.x + 5, buttons.update.y + 4, 3);
}

function drawButtons(time: number) {
  const done = regularDoneCount(save);
  const total = save.goals.length;
  const goalsLabel = `MÅL ${done}/${total}`;
  const h = 15;
  const y = VH - SAFE_BOTTOM - h - 3;
  buttons.goals = { x: 3, y, w: normalizeText(goalsLabel).length * CHAR_W + 9, h };
  buttons.status = { x: VW - 3 - (6 * CHAR_W + 9), y, w: 6 * CHAR_W + 9, h };
  drawButton(buttons.goals, goalsLabel);
  drawButton(buttons.status, 'STATUS');
  // Nudge: a blinking dot while today's goals are not all done.
  if (done < total && Math.floor(time / 500) % 2 === 0) rect(ctx, buttons.goals.x + buttons.goals.w - 3, y - 1, 3, 3, 2);
}

function drawBox(b: Box, time: number) {
  const y = VH - SAFE_BOTTOM - BOX_H - 2;
  rect(ctx, 2, y, VW - 4, BOX_H, 3);
  rect(ctx, 4, y + 2, VW - 8, BOX_H - 4, 0);
  let left = Math.floor(b.shown);
  b.pages[b.page].forEach((line, i) => {
    const visible = line.slice(0, Math.max(0, left));
    left -= line.length;
    drawText(ctx, visible, 8, y + 6 + i * LINE_H, 3);
  });
  if (b.shown >= pageLength(b) && Math.floor(time / 350) % 2 === 0) draw(ctx, ICON.more, VW - 13, y + BOX_H - 10);
}

function drawEvolution(a: { from: Look; to: Look; t: number }) {
  const t = a.t / EVOLVE_SECONDS;
  rect(ctx, 0, 0, VW, VH, 0);
  const midX = Math.floor(VW / 2);
  const midY = Math.floor(VH / 2) - 10;
  // Alternate faster and faster between the old and new silhouettes, then flash and reveal.
  const period = Math.max(0.05, 0.45 * (1 - t));
  const showNew = t > 0.92 || Math.floor(a.t / period) % 2 === 1;
  const silhouette = t > 0.15 && t < 0.92;
  const img = toCanvas(petSprite(showNew ? a.to : a.from), false, silhouette ? 3 : -1);
  ctx.drawImage(img, midX - 24, midY - 24, 48, 48);
  const sparkle = Math.floor(a.t * 8) % 2;
  for (let i = 0; i < 6; i++) {
    const ang = i * (Math.PI / 3) + a.t * 2;
    const r = 40 - t * 10;
    rect(ctx, midX + Math.cos(ang) * r - 1, midY + Math.sin(ang) * r - 1, 2 + sparkle, 2 + sparkle, 2);
  }
  if (t > 0.88 && t < 0.94) rect(ctx, 0, 0, VW, VH, 0);
  const label = a.from.stage === 'egg' ? '...' : `${name()}?!`;
  drawText(ctx, label, Math.round(midX - (label.length * CHAR_W) / 2), midY + 40, 3);
}

function render(time: number) {
  ctx.fillStyle = PALETTE[0];
  ctx.fillRect(0, 0, VW, VH);
  if (anim) return drawEvolution(anim);
  drawWorld(time);
  drawHud(time);
  if (banner) drawBanner(banner);
  else if (!box) drawToasts();
  if (box) drawBox(box, time);
  else if (!queue.length) {
    drawButtons(time);
    if (updateReady && !toasts.length) drawUpdateButton(time);
  }
  if (travel) {
    const k = travel.t < FADE ? travel.t / FADE : 1 - (travel.t - FADE) / FADE;
    ctx.globalAlpha = Math.max(0, Math.min(1, k));
    rect(ctx, 0, 0, VW, VH, '#000000');
    ctx.globalAlpha = 1;
  }
}

/** A wooden sign with the world's name that drops in under the HUD, then slides away. */
function drawBanner(b: { text: string; t: number }) {
  const w = normalizeText(b.text).length * CHAR_W + 16;
  const x = Math.round((VW - w) / 2);
  const slide = b.t < 0.3 ? b.t / 0.3 : b.t > 2.2 ? 1 - (b.t - 2.2) / 0.4 : 1;
  const y = Math.round(SAFE_TOP + HUD_H - 22 + slide * 28);
  rect(ctx, x + 2, y + 2, w, 18, 'rgba(0,0,0,0.3)');
  rect(ctx, x, y, w, 18, '#5a3a28');
  rect(ctx, x + 1, y + 1, w - 2, 16, '#e4b474');
  rect(ctx, x + 1, y + 15, w - 2, 2, '#a87848');
  drawText(ctx, b.text, x + 8, y + 5, 3);
}

// ---------- loop ----------

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render(now);
  requestAnimationFrame(frame);
}

// ---------- updates ----------

/** A newer build has been published; a button in the game offers to reload. */
let updateReady = false;
async function lookForUpdate() {
  if (!updateReady && (await checkForUpdate())) updateReady = true;
}
function startUpdate() {
  save_();
  say('Uppdaterar till senaste versionen...');
  queue.push({ kind: 'call', fn: () => void applyUpdate() });
}
setTimeout(() => void lookForUpdate(), 3000);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save_();
    suspendAudio();
  } else {
    resumeAudio();
    void lookForUpdate();
    decay(save);
    if (save.lastOpenDay !== dayKey()) greet();
  }
});
window.addEventListener('pagehide', save_);

greet();
requestAnimationFrame(frame);

// Open with ?debug to poke at the game from the browser console (and from automated tests).
if (new URLSearchParams(location.search).has('debug')) {
  Object.assign(window, {
    goalie: {
      player,
      pet,
      get save() {
        return save;
      },
      get busy() {
        return !!(box || anim || queue.length || menuOpen);
      },
      monsters,
      here,
      get toastText() {
        return toasts.map((t) => t.lines.join(' ')).join(' | ');
      },
      get boxText() {
        return box ? box.pages.map((p) => p.join(' ')).join(' ') : null;
      },
      startTravel,
      lookForUpdate,
      get updateReady() {
        return updateReady;
      },
      enterZone,
      get travel() {
        return travel;
      },
      get banner() {
        return banner?.text ?? null;
      },
      get song() {
        return currentSong();
      },
      questions: ALL_QUESTIONS,
      get zone() {
        return currentZone();
      },
      get view() {
        return { VW, VH, SCALE, SAFE_TOP, SAFE_BOTTOM, buttons, ...camera() };
      },
    },
  });
}

// Only the full PWA build links a manifest; the single-file build (scripts/build-single.mjs) has no service worker.
if ('serviceWorker' in navigator && import.meta.env.PROD && document.querySelector('link[rel=manifest]')) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

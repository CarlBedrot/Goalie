// Game state: the pet, the player's goals, and the rules that connect them.
// Everything here is plain data + pure-ish functions so it is easy to test and save.

export type Category = 'body' | 'mind' | 'heart' | 'home';
export const CATEGORY_ORDER: Category[] = ['body', 'mind', 'heart', 'home'];

export const CATEGORIES: Record<Category, { label: string; form: string; suggestions: string[] }> = {
  body: {
    label: 'Kropp',
    form: 'Starkis',
    suggestions: ['5 armhävningar', '10 knäböj', 'Promenad 10 min', 'Drick ett glas vatten', 'Stretcha 2 min'],
  },
  mind: {
    label: 'Sinne',
    form: 'Klokis',
    suggestions: ['Läs 3 sidor', 'Meditera 2 min', 'Skriv 3 rader dagbok', 'Lär dig ett nytt ord', 'Ingen mobil i 30 min'],
  },
  heart: {
    label: 'Hjärta',
    form: 'Gosis',
    suggestions: ['Ring mamma', 'Sms:a en kompis', 'Säg tack till någon', 'Ge en komplimang', 'Fråga hur någon mår'],
  },
  home: {
    label: 'Hem',
    form: 'Pysslis',
    suggestions: ['Bädda sängen', 'Diska', 'Plocka undan 5 saker', 'Vattna blommorna', 'Gå ut med soporna'],
  },
};

export type Stage = 'egg' | 'baby' | 'child' | 'adult';
export const STAGE_LABEL: Record<Stage, string> = { egg: 'Ägg', baby: 'Bebis', child: 'Unge', adult: 'Vuxen' };

/** Level at which the pet grows from baby to child, and from child to adult. */
export const CHILD_LEVEL = 4;
export const ADULT_LEVEL = 8;
export const XP_PER_GOAL = 10;
/** Hours for a full stomach to go empty, and for full joy to drain. */
const HUNGER_HOURS = 36;
const JOY_HOURS = 72;

export type Pet = {
  name: string;
  stage: Stage;
  form: Category | null;
  xp: number;
  hunger: number; // 0 = starving, 100 = full
  joy: number; // 0 = sad, 100 = happy
  treats: number; // berries earned from goals, used to fill the bowl
  points: Record<Category, number>; // goals done per category, decides the adult form
  bornAt: number | null;
};

export type Goal = { id: string; title: string; category: Category; createdAt: number };
export type Completion = { id: string; xp: number };

export type Save = {
  v: 1;
  pet: Pet;
  goals: Goal[];
  done: Record<string, Completion[]>; // keyed by local date YYYY-MM-DD
  streak: { count: number; last: string | null };
  lastTick: number;
  lastOpenDay: string | null;
  bowlFull: boolean;
  seenIntro: boolean;
  sound: boolean;
  music: boolean;
};

export type Look = { stage: Stage; form: Category | null };
export type SfxName = 'goal' | 'level' | 'eat' | 'evolve' | 'blip';
export type GameEvent =
  | { kind: 'msg'; text: string; sfx?: SfxName }
  | { kind: 'evolve'; from: Look; to: Look };

const KEY = 'goalie.save.v1';

export const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));

export function uid(): string {
  return Math.random().toString(36).slice(2, 8) + Date.now().toString(36);
}

export function dayKey(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function prevDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1));
}

export function levelOf(xp: number): number {
  return Math.floor(Math.sqrt(xp / XP_PER_GOAL)) + 1;
}

/** Total XP needed to reach a level (inverse of levelOf). */
export function xpForLevel(level: number): number {
  return XP_PER_GOAL * (level - 1) ** 2;
}

export function freshSave(now = Date.now()): Save {
  const goal = (title: string, category: Category): Goal => ({ id: uid(), title, category, createdAt: now });
  return {
    v: 1,
    pet: {
      name: 'Goalie',
      stage: 'egg',
      form: null,
      xp: 0,
      hunger: 100,
      joy: 100,
      treats: 0,
      points: { body: 0, mind: 0, heart: 0, home: 0 },
      bornAt: null,
    },
    goals: [goal('5 armhävningar', 'body'), goal('Läs 3 sidor', 'mind'), goal('Sms:a en kompis', 'heart')],
    done: {},
    streak: { count: 0, last: null },
    lastTick: now,
    lastOpenDay: null,
    bowlFull: false,
    seenIntro: false,
    sound: true,
    music: true,
  };
}

export function load(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshSave();
    const parsed = JSON.parse(raw) as Partial<Save>;
    if (parsed.v !== 1) return freshSave();
    const base = freshSave();
    return {
      ...base,
      ...parsed,
      pet: { ...base.pet, ...parsed.pet, points: { ...base.pet.points, ...parsed.pet?.points } },
    } as Save;
  } catch {
    return freshSave();
  }
}

export function persist(s: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage full or blocked (private mode). The game still runs; progress just won't stick.
  }
}

/** Apply hunger/joy loss for the real time that passed since the last tick (also while the app was closed). */
export function decay(s: Save, now = Date.now()): void {
  const hours = Math.max(0, (now - s.lastTick) / 3_600_000);
  s.lastTick = now;
  const p = s.pet;
  if (p.stage === 'egg') return;
  const starvingBefore = p.hunger <= 0;
  p.hunger = clamp(p.hunger - (hours * 100) / HUNGER_HOURS);
  // Joy drains twice as fast while starving.
  p.joy = clamp(p.joy - ((hours * 100) / JOY_HOURS) * (starvingBefore ? 2 : 1));
}

/** The pet sleeps from 21:00 to 07:00 local time. */
export const SLEEP_FROM = 21;
export const WAKE_AT = 7;
export function isNight(d = new Date()): boolean {
  const h = d.getHours();
  return h >= SLEEP_FROM || h < WAKE_AT;
}

/** Snow falls in the garden in December, January and February. */
export function isWinter(d = new Date()): boolean {
  return [11, 0, 1].includes(d.getMonth());
}

export type Mood = 'egg' | 'starving' | 'hungry' | 'sad' | 'happy' | 'ok';
export function mood(p: Pet): Mood {
  if (p.stage === 'egg') return 'egg';
  if (p.hunger <= 0) return 'starving';
  if (p.hunger < 30) return 'hungry';
  if (p.joy < 30) return 'sad';
  if (p.joy > 70) return 'happy';
  return 'ok';
}

export function lookName(look: Look): string {
  if (look.stage === 'adult' && look.form) return CATEGORIES[look.form].form;
  return STAGE_LABEL[look.stage];
}

export function todaysDone(s: Save, now = Date.now()): Completion[] {
  return s.done[dayKey(new Date(now))] ?? [];
}

function dominant(points: Record<Category, number>): Category {
  return CATEGORY_ORDER.reduce((best, c) => (points[c] > points[best] ? c : best), CATEGORY_ORDER[0]);
}

function checkEvolution(s: Save): GameEvent[] {
  const p = s.pet;
  const from: Look = { stage: p.stage, form: p.form };
  const lvl = levelOf(p.xp);
  let next: Stage | null = null;
  if (p.stage === 'egg') next = 'baby';
  else if (p.stage === 'baby' && lvl >= CHILD_LEVEL) next = 'child';
  else if (p.stage === 'child' && lvl >= ADULT_LEVEL) next = 'adult';
  if (!next) return [];
  p.stage = next;
  if (next === 'adult') p.form = dominant(p.points);
  if (from.stage === 'egg') {
    p.hunger = 70;
    p.joy = 80;
    p.bornAt = Date.now();
  }
  return [{ kind: 'evolve', from, to: { stage: p.stage, form: p.form } }];
}

export function completeGoal(s: Save, id: string, now = Date.now()): GameEvent[] {
  const goal = s.goals.find((g) => g.id === id);
  if (!goal) return [];
  const today = dayKey(new Date(now));
  const list = (s.done[today] ??= []);
  if (list.some((c) => c.id === id)) return [];

  const p = s.pet;
  const name = p.name;
  const starving = p.stage !== 'egg' && p.hunger <= 0;
  const gain = starving ? XP_PER_GOAL / 2 : XP_PER_GOAL;
  const before = levelOf(p.xp);
  list.push({ id, xp: gain });
  p.xp += gain;
  p.treats += 1;
  p.joy = clamp(p.joy + 8);
  p.points[goal.category] += 1;

  if (s.streak.last !== today) {
    s.streak.count = s.streak.last === prevDay(today) ? s.streak.count + 1 : 1;
    s.streak.last = today;
  }

  const events: GameEvent[] = [
    { kind: 'msg', text: `Bra jobbat! "${goal.title}" klart. +1 bär och +${gain} XP.`, sfx: 'goal' },
  ];
  if (starving) events.push({ kind: 'msg', text: `${name} är för hungrig för att växa ordentligt. Mata den vid skålen!` });
  const after = levelOf(p.xp);
  if (after > before && p.stage !== 'egg') events.push({ kind: 'msg', text: `${name} nådde nivå ${after}!`, sfx: 'level' });
  events.push(...checkEvolution(s));
  return events;
}

/** Undo today's completion of a goal (a mis-tap). Growth that already happened stays. */
export function uncompleteGoal(s: Save, id: string, now = Date.now()): void {
  const today = dayKey(new Date(now));
  const list = s.done[today];
  const entry = list?.find((c) => c.id === id);
  if (!list || !entry) return;
  s.done[today] = list.filter((c) => c !== entry);
  const p = s.pet;
  p.xp = Math.max(0, p.xp - entry.xp);
  p.treats = Math.max(0, p.treats - 1);
  p.joy = clamp(p.joy - 8);
  const goal = s.goals.find((g) => g.id === id);
  if (goal) p.points[goal.category] = Math.max(0, p.points[goal.category] - 1);
  if (s.done[today].length === 0 && s.streak.last === today) {
    s.streak.count = Math.max(0, s.streak.count - 1);
    s.streak.last = s.streak.count > 0 ? prevDay(today) : null;
  }
}

export function addGoal(s: Save, title: string, category: Category): void {
  const t = title.trim().slice(0, 48);
  if (!t) return;
  s.goals.push({ id: uid(), title: t, category, createdAt: Date.now() });
}

export function removeGoal(s: Save, id: string): void {
  s.goals = s.goals.filter((g) => g.id !== id);
}

export type BowlResult = 'ok' | 'full' | 'empty-pocket';
export function fillBowl(s: Save): BowlResult {
  if (s.bowlFull) return 'full';
  if (s.pet.treats <= 0) return 'empty-pocket';
  s.pet.treats -= 1;
  s.bowlFull = true;
  return 'ok';
}

export function eat(s: Save): void {
  s.bowlFull = false;
  s.pet.hunger = clamp(s.pet.hunger + 30);
  s.pet.joy = clamp(s.pet.joy + 4);
}

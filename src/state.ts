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

/**
 * Every goal done charges the battle ability of its category, so what you do in real life shapes how you fight.
 * Charges are kept between battles, up to MAX_CHARGES per ability.
 */
export const ABILITIES: Record<Category, { name: string; what: string; from: string }> = {
  body: { name: 'Kraft', what: 'nästa rätta svar gör en extra skada', from: 'kroppsmål' },
  mind: { name: 'Fokus', what: 'tar bort ett fel svar', from: 'sinnesmål' },
  heart: { name: 'Värme', what: 'läker ett hjärta', from: 'hjärtamål' },
  home: { name: 'Sköld', what: 'stoppar skadan från nästa fel svar', from: 'hemmål' },
};
export const MAX_CHARGES = 3;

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
  points: Record<Category, number>; // goals done per category, decides the adult form
  bornAt: number | null;
};

export type Goal = { id: string; title: string; category: Category; createdAt: number };
/** fed: the food from this goal has been put in the bowl, so it no longer shows in today's list. */
/** title: what was done, so deleting and re-adding the same goal can't be completed twice in a day. */
export type Completion = { id: string; xp: number; fed?: boolean; title?: string };
/** A completed goal waiting in the pocket to be put in the bowl. Golden = from the daily bonus goal. */
export type Food = { id: string; day: string; title: string; golden: boolean };

export type Save = {
  v: 1;
  pet: Pet;
  goals: Goal[];
  done: Record<string, Completion[]>; // keyed by local date YYYY-MM-DD
  streak: { count: number; last: string | null };
  lastTick: number;
  lastOpenDay: string | null;
  bowlFull: boolean;
  bowlGolden: boolean;
  bowlTitle: string | null;
  pocket: Food[];
  seenIntro: boolean;
  sound: boolean;
  music: boolean;
  hats: HatId[]; // unlocked by streaks
  hat: HatId | null; // the one the pet wears
  bestStreak: number;
  /** Learning from desert battles: points = questions answered right, mastered = ids answered right at least once. */
  /** missed: question id -> how many more right answers it needs before it stops being repeated first. */
  know: { points: number; wins: number; mastered: string[]; missed: Record<string, number> };
  seenDesert: boolean;
  seenFrost: boolean;
  seenForest: boolean;
  seenHouse: boolean;
  /** Worlds whose boss has been beaten. */
  badges: string[];
  /** Monster book: per monster kind, how many times it was met and beaten. */
  dex: Record<string, { seen: number; beaten: number; gold?: number }>;
  /** Battle abilities charged by goals (see ABILITIES). */
  charges: Record<Category, number>;
};

// ---------- streak rewards ----------

export type HatId = 'cap' | 'flowers' | 'crown';
export const HATS: { id: HatId; days: number; name: string }[] = [
  { id: 'cap', days: 3, name: 'Keps' },
  { id: 'flowers', days: 7, name: 'Blomkrans' },
  { id: 'crown', days: 30, name: 'Krona' },
];

export type Look = { stage: Stage; form: Category | null };
export type SfxName = 'goal' | 'level' | 'eat' | 'evolve' | 'blip';
export type GameEvent =
  /** toast: a short note that shows for a moment without stopping play; otherwise a text box to tap through. */
  | { kind: 'msg'; text: string; sfx?: SfxName; toast?: boolean }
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

export function prevDay(key: string): string {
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
      points: { body: 0, mind: 0, heart: 0, home: 0 },
      bornAt: null,
    },
    goals: [goal('5 armhävningar', 'body'), goal('Läs 3 sidor', 'mind'), goal('Sms:a en kompis', 'heart')],
    done: {},
    streak: { count: 0, last: null },
    lastTick: now,
    lastOpenDay: null,
    bowlFull: false,
    bowlGolden: false,
    bowlTitle: null,
    pocket: [],
    seenIntro: false,
    sound: true,
    music: true,
    hats: [],
    hat: null,
    bestStreak: 0,
    know: { points: 0, wins: 0, mastered: [], missed: {} },
    seenDesert: false,
    seenFrost: false,
    seenForest: false,
    seenHouse: false,
    badges: [],
    dex: {},
    charges: { body: 1, mind: 1, heart: 1, home: 1 },
  };
}

export function load(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshSave();
    const parsed = JSON.parse(raw) as Partial<Save>;
    if (parsed.v !== 1) return freshSave();
    const base = freshSave();
    const save = {
      ...base,
      ...parsed,
      pet: { ...base.pet, ...parsed.pet, points: { ...base.pet.points, ...parsed.pet?.points } },
      know: { ...base.know, ...parsed.know },
      charges: { ...base.charges, ...parsed.charges },
    } as Save;
    // Older saves counted anonymous berries; turn them into food in the pocket.
    if (!Array.isArray(parsed.pocket)) {
      const old = parsed.pet as { treats?: number; golden?: number } | undefined;
      save.pocket = [
        ...Array.from({ length: old?.golden ?? 0 }, (_, i) => ({ id: `old-g${i}`, day: '', title: 'Gyllene bär', golden: true })),
        ...Array.from({ length: old?.treats ?? 0 }, (_, i) => ({ id: `old-${i}`, day: '', title: 'Bär', golden: false })),
      ];
    }
    delete (save.pet as { treats?: number }).treats;
    delete (save.pet as { golden?: number }).golden;
    return save;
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

// ---------- daily bonus goal ----------

export type Bonus = { id: string; title: string; category: Category; bonus: true };
export const isBonusId = (id: string) => id.startsWith('bonus:');

/** The day's bonus goal: picked from the suggestions by a hash of the date, skipping ones already on the list. */
export function bonusFor(s: Save, day = dayKey()): Bonus {
  let h = 2166136261;
  for (const ch of day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  const all = CATEGORY_ORDER.flatMap((c) => CATEGORIES[c].suggestions.map((title) => ({ title, category: c })));
  const taken = new Set(s.goals.map((g) => g.title.toLowerCase()));
  for (let i = 0; i < all.length; i++) {
    const pick = all[((h >>> 0) + i * 7) % all.length];
    if (!taken.has(pick.title.toLowerCase())) return { id: `bonus:${day}`, ...pick, bonus: true };
  }
  const pick = all[(h >>> 0) % all.length];
  return { id: `bonus:${day}`, ...pick, bonus: true };
}

/** Goals done today that are on the player's own list (the bonus is counted separately). */
export function regularDoneCount(s: Save, now = Date.now()): number {
  return todaysDone(s, now).filter((c) => !isBonusId(c.id)).length;
}

// ---------- streaks ----------

/** The streak as it stands now: it only counts if a goal was done today or yesterday. */
export function currentStreak(s: Save, now = Date.now()): number {
  const today = dayKey(new Date(now));
  return s.streak.last === today || s.streak.last === prevDay(today) ? s.streak.count : 0;
}

function bumpStreak(s: Save, today: string): GameEvent[] {
  if (s.streak.last === today) return [];
  s.streak.count = s.streak.last === prevDay(today) ? s.streak.count + 1 : 1;
  s.streak.last = today;
  s.bestStreak = Math.max(s.bestStreak, s.streak.count);
  const events: GameEvent[] = [];
  for (const hat of HATS) {
    if (s.streak.count >= hat.days && !s.hats.includes(hat.id)) {
      s.hats.push(hat.id);
      s.hat = hat.id;
      events.push({
        kind: 'msg',
        text: `${hat.days} dagar i rad! Du låste upp: ${hat.name}. ${s.pet.name} har den på sig nu (byt under STATUS).`,
        sfx: 'level',
      });
    }
  }
  return events;
}

/** Days with at least one goal done, for the calendar: date key -> number of goals. */
export function history(s: Save): Map<string, number> {
  const m = new Map<string, number>();
  for (const [day, list] of Object.entries(s.done)) if (list.length) m.set(day, list.length);
  return m;
}

export function completeGoal(s: Save, id: string, now = Date.now()): GameEvent[] {
  const today = dayKey(new Date(now));
  const bonus = id === `bonus:${today}` ? bonusFor(s, today) : null;
  const goal = bonus ?? s.goals.find((g) => g.id === id);
  if (!goal) return [];
  const list = (s.done[today] ??= []);
  if (list.some((c) => c.id === id || (c.title && sameTitle(c.title, goal.title)))) return [];

  const p = s.pet;
  const name = p.name;
  const starving = p.stage !== 'egg' && p.hunger <= 0;
  const gain = (bonus ? 2 : 1) * (starving ? XP_PER_GOAL / 2 : XP_PER_GOAL);
  const before = levelOf(p.xp);
  list.push({ id, xp: gain, title: goal.title });
  p.xp += gain;
  s.pocket.push({ id, day: today, title: goal.title, golden: !!bonus });
  p.joy = clamp(p.joy + 8);
  p.points[goal.category] += 1;
  const charge = bonus ? 2 : 1;
  s.charges[goal.category] = Math.min(MAX_CHARGES, s.charges[goal.category] + charge);
  const ability = `${ABILITIES[goal.category].name} +${charge}`;

  const events: GameEvent[] = [
    bonus
      ? { kind: 'msg', toast: true, text: `Bonusmål klart! Gyllene mat, +${gain} XP, ${ability}.`, sfx: 'level' }
      : { kind: 'msg', toast: true, text: `"${goal.title}" klart! +${gain} XP, ${ability}.`, sfx: 'goal' },
    ...bumpStreak(s, today),
  ];
  if (starving) events.push({ kind: 'msg', toast: true, text: `${name} är för hungrig för att växa ordentligt.` });
  const after = levelOf(p.xp);
  if (after > before && p.stage !== 'egg') events.push({ kind: 'msg', text: `${name} nådde nivå ${after}!`, sfx: 'level' });
  events.push(...checkEvolution(s));
  return events;
}

/** Undo today's completion of a goal (a mis-tap), as long as its food is still in the pocket. Growth that already happened stays. */
export function uncompleteGoal(s: Save, id: string, now = Date.now()): void {
  const today = dayKey(new Date(now));
  const list = s.done[today];
  const entry = list?.find((c) => c.id === id);
  const inPocket = s.pocket.findIndex((f) => f.id === id && f.day === today);
  if (!list || !entry || inPocket < 0) return;
  s.pocket.splice(inPocket, 1);
  s.done[today] = list.filter((c) => c !== entry);
  const p = s.pet;
  p.xp = Math.max(0, p.xp - entry.xp);
  p.joy = clamp(p.joy - 8);
  const goal = isBonusId(id) ? bonusFor(s, today) : s.goals.find((g) => g.id === id);
  if (goal) p.points[goal.category] = Math.max(0, p.points[goal.category] - 1);
  if (goal) s.charges[goal.category] = Math.max(0, s.charges[goal.category] - (isBonusId(id) ? 2 : 1));
  if (s.done[today].length === 0 && s.streak.last === today) {
    s.streak.count = Math.max(0, s.streak.count - 1);
    s.streak.last = s.streak.count > 0 ? prevDay(today) : null;
  }
}

const sameTitle = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function addGoal(s: Save, title: string, category: Category, now = Date.now()): void {
  const t = title.trim().slice(0, 48);
  if (!t) return;
  // Re-adding a goal that was already completed today keeps that completion: it shows as done and can't be done again
  // until tomorrow. Otherwise deleting and re-adding a goal would give food and XP over and over.
  const doneToday = todaysDone(s, now).find((c) => c.title && sameTitle(c.title, t));
  const id = doneToday && !s.goals.some((g) => g.id === doneToday.id) ? doneToday.id : uid();
  s.goals.push({ id, title: t, category, createdAt: now });
}

export function removeGoal(s: Save, id: string): void {
  s.goals = s.goals.filter((g) => g.id !== id);
}

export type BowlResult = { kind: 'ok' | 'full' | 'empty-pocket'; food?: Food };
/** Put the next food from the pocket in the bowl (golden first, then oldest). Its goal then leaves today's list. */
export function fillBowl(s: Save): BowlResult {
  if (s.bowlFull) return { kind: 'full' };
  if (s.pocket.length === 0) return { kind: 'empty-pocket' };
  const golden = s.pocket.findIndex((f) => f.golden);
  const [food] = s.pocket.splice(golden >= 0 ? golden : 0, 1);
  const entry = s.done[food.day]?.find((c) => c.id === food.id);
  if (entry) entry.fed = true;
  s.bowlFull = true;
  s.bowlGolden = food.golden;
  s.bowlTitle = food.title;
  return { kind: 'ok', food };
}

/** Fill an empty bowl from the pocket without a trip to it; returns the food put in, if any. */
export function autoFillBowl(s: Save): Food | null {
  if (s.bowlFull || s.pocket.length === 0) return null;
  const r = fillBowl(s);
  return r.kind === 'ok' ? r.food ?? null : null;
}

/** Use one charge of an ability; false if there is none left. */
export function useCharge(s: Save, c: Category): boolean {
  if (s.charges[c] <= 0) return false;
  s.charges[c] -= 1;
  return true;
}

/** The pet eats what is in the bowl. */
export function eat(s: Save): { golden: boolean; title: string } {
  const golden = s.bowlGolden;
  const title = s.bowlTitle ?? 'Bär';
  s.bowlFull = false;
  s.bowlGolden = false;
  s.bowlTitle = null;
  s.pet.hunger = golden ? 100 : clamp(s.pet.hunger + 30);
  s.pet.joy = clamp(s.pet.joy + (golden ? 20 : 4));
  return { golden, title };
}

/** Is this goal done today and already eaten? Then it is hidden from today's list. */
export function fedToday(s: Save, id: string, now = Date.now()): boolean {
  return !!todaysDone(s, now).find((c) => c.id === id)?.fed;
}

// ---------- desert battles ----------

/** A battle makes the pet hungry, and food only comes from real goals, so battles can't replace them. */
export const BATTLE_HUNGER = 15;

/**
 * XP from a battle: 1 per right answer, +2 for a win, doubled for golden monsters.
 * Tuned so the battles one goal's food pays for (30 hunger / 15 per battle = 2) give about as much XP as the goal itself (10).
 */
export function battleXp(rightAnswers: number, won: boolean, multiplier = 1): number {
  return (rightAnswers + (won ? 2 : 0)) * multiplier;
}

/** Hits the pet can take in a battle. */
export function petHearts(p: Pet): number {
  return p.stage === 'adult' ? 5 : p.stage === 'child' ? 4 : 3;
}

export function startBattle(s: Save): void {
  s.pet.hunger = clamp(s.pet.hunger - BATTLE_HUNGER);
}

/** Book-keeping after a battle: knowledge points, a little XP (`battleXp`), growth. */
/** Spaced repetition, simply: a wrong answer puts the question on the review list; each right answer takes it down a step. */
export function noteAnswers(s: Save, correctIds: string[], wrongIds: string[]): void {
  const m = s.know.missed;
  for (const id of wrongIds) m[id] = Math.min(3, (m[id] ?? 0) + 1);
  for (const id of correctIds) {
    if (!s.know.mastered.includes(id)) s.know.mastered.push(id);
    if (m[id] && --m[id] <= 0) delete m[id];
  }
}

/** Questions to review, most-missed first. */
export function reviewIds(s: Save): string[] {
  return Object.entries(s.know.missed)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);
}

export function battleReward(s: Save, correctIds: string[], won: boolean, foe: string, multiplier = 1): GameEvent[] {
  const p = s.pet;
  const before = levelOf(p.xp);
  const gain = battleXp(correctIds.length, won, multiplier);
  s.know.points += correctIds.length;
  if (won) {
    s.know.wins += 1;
    p.joy = clamp(p.joy + 6);
  }
  p.xp += gain;
  const events: GameEvent[] = [
    won
      ? { kind: 'msg', toast: true, text: `Seger över ${foe}! +${gain} XP.` }
      : { kind: 'msg', toast: true, text: `${p.name} drog sig tillbaka. +${gain} XP.` },
  ];
  const after = levelOf(p.xp);
  if (after > before) events.push({ kind: 'msg', text: `${p.name} nådde nivå ${after}!`, sfx: 'level' });
  events.push(...checkEvolution(s));
  return events;
}

/** Note a monster in the monster book. */
export function recordMonster(s: Save, kind: string, beaten: boolean, gold = false): void {
  const e = (s.dex[kind] ??= { seen: 0, beaten: 0 });
  if (beaten) e.beaten += 1;
  else e.seen += 1;
  if (beaten && gold) e.gold = (e.gold ?? 0) + 1;
}

import './style.css';
import { BOWL, EMOTE, ICON, TRAINER, WATER_FRAMES, petSprite, type EmoteName } from './art';
import { CHAR_W, LINE_H, PALETTE, SCREEN_H, SCREEN_W, draw, drawText, rect, toCanvas, wrap } from './gfx';
import { Input } from './input';
import { openGoals, openStatus, type MenuHost } from './menus';
import { setSound, sfx, unlockAudio } from './sfx';
import {
  CATEGORIES,
  dayKey,
  decay,
  eat,
  fillBowl,
  freshSave,
  levelOf,
  load,
  lookName,
  mood,
  persist,
  type GameEvent,
  type Look,
} from './state';
import { MAP_H, MAP_W, Mover, TILE, buildBackground, dirTo, find, stepToward, tileAt } from './world';

// ---------- setup ----------

const canvas = document.getElementById('lcd') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
ctx.imageSmoothingEnabled = false;

let save = load();
decay(save);
setSound(save.sound);

const input = new Input(document.getElementById('dpad')!, document.querySelectorAll<HTMLElement>('[data-btn]'));
input.onGesture = unlockAudio;

const background = buildBackground();
const bowl = find('B');
const player = new Mover(8, 4);
const pet = new Mover(5, 5);

const SAY_CHARS = 24; // characters per text box line
const SAY_LINES = 3;
const EVOLVE_SECONDS = 3.2;

// ---------- transient state ----------

type Box = { pages: string[][]; page: number; shown: number };
let box: Box | null = null;
let queue: (GameEvent | { kind: 'anim'; from: Look; to: Look })[] = [];
let anim: { from: Look; to: Look; t: number } | null = null;
/** While an evolution is queued but not yet shown, keep drawing the old look. */
let shownLook: Look | null = null;
let menuOpen = false;
let emote: { name: EmoteName; until: number } | null = null;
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

function showEmote(name: EmoteName, seconds = 1.6) {
  emote = { name, until: performance.now() + seconds * 1000 };
}

// ---------- greeting on open ----------

function greet() {
  const today = dayKey();
  if (!save.seenIntro) {
    say('Hej! Det här är din trädgård. Och där borta ligger ett ägg...');
    say('Ägget kläcks när du klarar ditt första mål för dagen. Små mål räcker, som 5 armhävningar.');
    say('Tryck START för dina mål, eller gå till skylten. Styr med pilarna, A pratar och undersöker.');
    save.seenIntro = true;
  } else if (save.lastOpenDay !== today) {
    say(`God morgon! Ny dag, nya mål. ${name()} väntar på dig.`);
  }
  const m = mood(save.pet);
  if (m === 'starving') say(`${name()} är jättehungrig! Klara ett mål och lägg bäret i skålen.`);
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
    openBox(ev.text);
    if (ev.sfx) sfx[ev.sfx]();
  } else if (ev.kind === 'evolve') {
    openBox(ev.from.stage === 'egg' ? 'Oj! Ägget rör på sig...' : `Vad? ${name()} förändras!`);
    queue.unshift({ kind: 'anim', from: ev.from, to: ev.to });
  } else {
    anim = { from: ev.from, to: ev.to, t: 0 };
    shownLook = null;
    sfx.evolve();
  }
}

function openBox(text: string) {
  const lines = wrap(text, SAY_CHARS);
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += SAY_LINES) pages.push(lines.slice(i, i + SAY_LINES));
  box = { pages, page: 0, shown: 0 };
}

function pageLength(b: Box) {
  return b.pages[b.page].join('').length;
}

function finishEvolution(to: Look, from: Look) {
  anim = null;
  if (from.stage === 'egg') {
    say(`Ägget kläcktes! Säg hej till ${name()}!`);
    say(`${name()} blir hungrig med tiden. Klara mål, få bär och lägg dem i skålen vid huset.`);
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
  reset: () => {
    const goals = save.goals;
    save = freshSave();
    save.goals = goals;
    save.seenIntro = true;
    save.lastOpenDay = dayKey();
    pet.tx = 5;
    pet.ty = 5;
    pet.x = pet.tx * TILE;
    pet.y = pet.ty * TILE;
    shownLook = null;
    queue = [];
    say('Ett nytt ägg! Klara ett mål för att kläcka det.');
    save_();
  },
  onClose: () => {
    menuOpen = false;
    input.clearPresses();
  },
};

function openMenu(which: 'goals' | 'status') {
  menuOpen = true;
  sfx.open();
  if (which === 'goals') openGoals(host);
  else openStatus(host);
}

// ---------- interaction ----------

function interact() {
  const { x, y } = player.ahead();
  if (x === pet.tx && y === pet.ty) return patPet();
  switch (tileAt(x, y)) {
    case 'B': {
      const r = fillBowl(save);
      if (r === 'ok') {
        sfx.blip();
        say(`Du lade ett bär i skålen. ${save.pet.stage === 'egg' ? 'Ägget kan inte äta än...' : `${name()} kommer springande!`}`);
      } else if (r === 'full') say('Skålen är redan full.');
      else say('Du har inga bär. Klara ett mål (START) så får du ett!');
      save_();
      return;
    }
    case 'S':
      return openMenu('goals');
    case 'D':
      return say('Dörren är låst. Huset öppnar i en senare version!');
    case 'N':
      return say('Genom fönstret ser du ett mysigt litet rum.');
    case 'w':
      return say('Vattnet glittrar i solen.');
    case '#':
      return say('Ett stort, gammalt träd.');
  }
}

function patPet() {
  const p = save.pet;
  if (p.stage === 'egg') return say('Ägget är varmt. Något rör sig därinne...');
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
    say(`${name()} ser svag ut... Den behöver mat. Lägg ett bär i skålen.`);
  } else if (m === 'hungry') {
    showEmote('bang');
    say(`${name()} kurrar i magen.`);
  } else if (m === 'sad') {
    showEmote('drop');
    say(`${name()} ser lite ledsen ut. Klara ett mål för att pigga upp den!`);
  } else {
    showEmote('heart');
    say(m === 'happy' ? `${name()} hoppar av glädje!` : `${name()} gillar att bli klappad.`);
  }
}

// ---------- update ----------

const blockedByPet = (x: number, y: number) => x === pet.tx && y === pet.ty;
const blockedByPlayer = (x: number, y: number) => x === player.tx && y === player.ty;

function updatePet(dt: number) {
  const p = save.pet;
  if (p.stage === 'egg') return;
  const m = mood(p);
  pet.update(dt, m === 'starving' ? 2 : 3.5);
  if (pet.moving) return;

  if (save.bowlFull) {
    const nextToBowl = (x: number, y: number) => Math.abs(x - bowl.x) + Math.abs(y - bowl.y) === 1;
    if (nextToBowl(pet.tx, pet.ty)) {
      pet.dir = dirTo(bowl.x - pet.tx, bowl.y - pet.ty);
      eatTimer += dt;
      if (eatTimer > 0.8) {
        eatTimer = 0;
        eat(save);
        save_();
        sfx.eat();
        showEmote('heart');
        say(`${name()} åt upp bäret. Mums!`);
      }
      return;
    }
    const d = stepToward(pet.tx, pet.ty, nextToBowl, blockedByPlayer);
    if (d) pet.tryStep(d, blockedByPlayer);
    return;
  }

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
  if (menuOpen) return input.clearPresses();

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
  if (input.take('a') && !player.moving) interact();
  input.take('b');

  if (!player.moving) {
    const d = input.dir();
    bumpCooldown -= dt;
    if (d && !player.tryStep(d, blockedByPet) && bumpCooldown <= 0) {
      sfx.bump();
      bumpCooldown = 0.35;
    }
  }
  // Hold B to run.
  player.update(dt, input.isHeld('b') ? 8 : 4.5);
  updatePet(dt);
  updateMoodEmotes(dt);
}

// ---------- render ----------

function camera() {
  const cx = Math.max(0, Math.min(MAP_W * TILE - SCREEN_W, player.x + 8 - SCREEN_W / 2));
  const cy = Math.max(0, Math.min(MAP_H * TILE - SCREEN_H, player.y + 8 - SCREEN_H / 2));
  return { cx: Math.round(cx), cy: Math.round(cy) };
}

function drawWorld(time: number) {
  const { cx, cy } = camera();
  ctx.drawImage(background, -cx, -cy);

  const waterFrame = WATER_FRAMES[Math.floor(time / 450) % WATER_FRAMES.length];
  for (let y = Math.floor(cy / TILE); y <= Math.floor((cy + SCREEN_H) / TILE); y++)
    for (let x = Math.floor(cx / TILE); x <= Math.floor((cx + SCREEN_W) / TILE); x++)
      if (tileAt(x, y) === 'w') draw(ctx, waterFrame, x * TILE - cx, y * TILE - cy);
  draw(ctx, save.bowlFull ? BOWL.full : BOWL.empty, bowl.x * TILE - cx, bowl.y * TILE - cy);

  const look = shownLook ?? save.pet;
  const m = mood(save.pet);
  const petBob = look.stage === 'egg' ? 0 : pet.moving ? Math.floor(time / 120) % 2 : Math.floor(time / (m === 'starving' ? 900 : 500)) % 2;
  const eggWobble = look.stage === 'egg' && Math.floor(time / 1800) % 3 === 0 ? (Math.floor(time / 150) % 2 ? 1 : -1) : 0;
  const walking = player.moving ? Math.floor(time / 130) % 2 : 0;

  const drawPet = () => {
    const px = pet.x - cx + eggWobble;
    const py = pet.y - cy + petBob;
    draw(ctx, petSprite(look), px, py, pet.dir === 'left');
    if (emote && time < emote.until) draw(ctx, EMOTE[emote.name], px + 4, py - 10);
  };
  const drawPlayer = () => {
    const frames = player.dir === 'up' ? TRAINER.up : player.dir === 'down' ? TRAINER.down : TRAINER.side;
    draw(ctx, frames[walking], player.x - cx, player.y - cy - 2, player.dir === 'left');
  };
  // Whoever is lower on screen is drawn last, so they appear in front.
  if (pet.y > player.y) drawPlayer(), drawPet();
  else drawPet(), drawPlayer();
}

function drawMeter(x: number, value: number, blink: boolean) {
  rect(ctx, x, 3, 26, 5, 0);
  rect(ctx, x + 1, 4, 24, 3, 3);
  if (!blink) rect(ctx, x + 1, 4, Math.round((24 * value) / 100), 3, 1);
}

function drawHud(time: number) {
  const p = save.pet;
  rect(ctx, 0, 0, SCREEN_W, 11, 3);
  const blink = Math.floor(time / 400) % 2 === 0;
  draw(ctx, ICON.food, 2, 2, false, 0);
  drawMeter(11, p.hunger, p.hunger < 25 && p.stage !== 'egg' && blink);
  draw(ctx, ICON.joy, 42, 2, false, 0);
  drawMeter(51, p.joy, p.joy < 25 && p.stage !== 'egg' && blink);
  drawText(ctx, `LV${levelOf(p.xp)}`, 84, 2, 0);
  draw(ctx, ICON.berry, 120, 2, false, 0);
  drawText(ctx, String(Math.min(999, p.treats)), 130, 2, 0);
}

function drawBox(b: Box, time: number) {
  rect(ctx, 2, 98, 156, 44, 3);
  rect(ctx, 4, 100, 152, 40, 0);
  let left = Math.floor(b.shown);
  b.pages[b.page].forEach((line, i) => {
    const visible = line.slice(0, Math.max(0, left));
    left -= line.length;
    drawText(ctx, visible, 8, 104 + i * LINE_H, 3);
  });
  if (b.shown >= pageLength(b) && Math.floor(time / 350) % 2 === 0) draw(ctx, ICON.more, 147, 134);
}

function drawEvolution(a: { from: Look; to: Look; t: number }) {
  const t = a.t / EVOLVE_SECONDS;
  rect(ctx, 0, 0, SCREEN_W, SCREEN_H, 0);
  // Alternate faster and faster between the old and new silhouettes, then flash and reveal.
  const period = Math.max(0.05, 0.45 * (1 - t));
  const showNew = t > 0.92 || Math.floor(a.t / period) % 2 === 1;
  const look = showNew ? a.to : a.from;
  const silhouette = t > 0.15 && t < 0.92;
  const img = toCanvas(petSprite(look), false, silhouette ? 3 : -1);
  ctx.drawImage(img, SCREEN_W / 2 - 24, 36, 48, 48);
  const sparkle = Math.floor(a.t * 8) % 2;
  for (let i = 0; i < 6; i++) {
    const ang = i * (Math.PI / 3) + a.t * 2;
    const r = 40 - t * 10;
    rect(ctx, SCREEN_W / 2 + Math.cos(ang) * r - 1, 60 + Math.sin(ang) * r - 1, 2 + sparkle, 2 + sparkle, 2);
  }
  if (t > 0.88 && t < 0.94) rect(ctx, 0, 0, SCREEN_W, SCREEN_H, 0);
  const label = a.from.stage === 'egg' ? '...' : `${name()}?!`;
  drawText(ctx, label, Math.round(SCREEN_W / 2 - (label.length * CHAR_W) / 2), 108, 3);
}

function render(time: number) {
  ctx.fillStyle = PALETTE[0];
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  if (anim) return drawEvolution(anim);
  drawWorld(time);
  drawHud(time);
  if (box) drawBox(box, time);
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

document.addEventListener('visibilitychange', () => {
  if (document.hidden) save_();
  else {
    decay(save);
    if (save.lastOpenDay !== dayKey()) greet();
  }
});
window.addEventListener('pagehide', save_);

greet();
requestAnimationFrame(frame);

// Open with ?debug to poke at the game from the browser console (and from automated tests).
if (new URLSearchParams(location.search).has('debug')) {
  Object.assign(window, { goalie: { player, pet, get save() { return save; }, get busy() { return !!(box || anim || queue.length || menuOpen); } } });
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js'));
}

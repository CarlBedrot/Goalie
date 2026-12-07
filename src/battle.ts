// Battles: a quiz duel shown as a handheld-RPG style battle scene.
// The arena (platforms, sprites, HP boxes, animations) is a small pixel canvas; the message box, the question
// and the answer buttons below it are DOM, so text stays readable and the buttons are big enough to tap.

import { drawText, rect, toCanvas, type Sprite } from './gfx';
import { QUESTIONS, type Question } from './questions';
import { ABILITIES, CATEGORY_ORDER, battleXp, type Category } from './state';

export type BattleResult = { won: boolean; fled: boolean; correct: string[]; wrong: string[] };
/** Colours of the battle backdrop, per world. */
export type BattleScene = { sky: [string, string]; ground: string; pad: string; padEdge: string };
export type BattleOpts = {
  petName: string;
  petLevel: number;
  petHearts: number;
  /** XP now, and the XP needed for this and the next level, for the EXP bar. */
  petXp: { now: number; levelStart: number; levelEnd: number };
  /** Names of the attacks: the pet's depends on its form, the monster's on its kind. */
  petMove: string;
  /** XP multiplier for this battle (golden monsters give double). */
  xpMultiplier?: number;
  /** Sprites to stack for the pet: [sprite, x, y] in sprite pixels (the pet, then its hat). */
  petLayers: [Sprite, number, number][];
  foe: { name: string; level: number; sprite: Sprite; hearts: number; move: string };
  scene: BattleScene;
  /** Question pool for this world and the ids already answered right before; new ones are asked first. */
  pool: Question[];
  mastered: string[];
  /** Questions answered wrong before; they are asked first. */
  review?: string[];
  /** A practice battle against the training dummy: no XP, nothing at stake, no abilities. */
  practice?: boolean;
  /** Ability charges left, and how to spend one (it saves at once); left out in practice. */
  charges?: Record<Category, number>;
  useCharge?(c: Category): boolean;
  play(name: 'goal' | 'bump' | 'level' | 'blip' | 'hit' | 'faint' | 'victory'): void;
  onDone(result: BattleResult): void;
};

/** Answer within this many seconds for a critical hit (double damage). */
export const CRIT_SECONDS = 8;
const W = 160;
const H = 104;
const root = document.getElementById('menu')!;
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

type Anim =
  | { kind: 'intro'; t: number }
  | { kind: 'attack'; by: 'me' | 'foe'; crit: boolean; t: number }
  | { kind: 'faint'; who: 'me' | 'foe'; t: number }
  | { kind: 'idle'; t: number };

/** Ease out: fast start, soft landing. */
const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

export function openBattle(o: BattleOpts): void {
  const myMax = o.petHearts;
  const foeMax = o.foe.hearts;
  let myHp = myMax;
  let foeHp = foeMax;
  // What the HP bars show; they drain toward the real value.
  let myBar = myMax;
  let foeBar = foeMax;
  const correct: string[] = [];
  const wrong: string[] = [];
  const pool = o.pool.length ? o.pool : QUESTIONS;
  // Review first (questions answered wrong before), then new ones, then ones already mastered.
  const review = o.review ?? [];
  const deck = [
    ...shuffle(pool.filter((q) => review.includes(q.id))),
    ...shuffle(pool.filter((q) => !review.includes(q.id) && !o.mastered.includes(q.id))),
    ...shuffle(pool.filter((q) => !review.includes(q.id) && o.mastered.includes(q.id))),
  ];
  let question: Question = deck.shift()!;
  let answers = shuffle(question.a);
  let picked: string | null = null;
  let anim: Anim = { kind: 'intro', t: 0 };
  let phase: 'intro' | 'question' | 'answered' | 'over' = 'intro';
  let message = o.practice ? `Träningsdags! ${o.petName} ställer sig mot ${o.foe.name}.` : `En vild ${o.foe.name} dyker upp!`;
  let running = true;
  // Ability effects waiting for the next answer.
  let power = false;
  let shield = false;
  /** Bumped every time a question is asked, so a delayed auto-advance can't skip a newer one. */
  let asked = 0;
  const openedAt = performance.now();
  let askedAt = 0;
  // The EXP bar: shown fraction of the way to the next level; after a win it fills with the XP earned.
  const xpFrac = (xp: number) => Math.min(1, (xp - o.petXp.levelStart) / Math.max(1, o.petXp.levelEnd - o.petXp.levelStart));
  let expShown = xpFrac(o.petXp.now);
  let expTarget = expShown;

  // ---------- arena (canvas) ----------

  const drawPad = (g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) => {
    g.fillStyle = o.scene.padEdge;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = o.scene.pad;
    g.beginPath();
    g.ellipse(cx, cy - 1, rx - 3, ry - 2, 0, 0, Math.PI * 2);
    g.fill();
  };

  const hpColor = (frac: number) => (frac > 0.5 ? '#48c878' : frac > 0.25 ? '#f0c030' : '#e04848');

  const infoBox = (g: CanvasRenderingContext2D, x: number, y: number, w: number, name: string, lvl: number, bar: number, max: number, showNum: boolean) => {
    const h = showNum ? 33 : 23;
    rect(g, x + 2, y + 2, w, h, 'rgba(40,48,64,0.35)'); // shadow
    rect(g, x, y, w, h, '#283040');
    rect(g, x + 1, y + 1, w - 2, h - 2, '#f8f4e0');
    drawText(g, name.slice(0, 9), x + 4, y + 3, 3);
    const lv = `NV${lvl}`;
    drawText(g, lv, x + w - 4 - lv.length * 6, y + 3, 3);
    // HP bar
    rect(g, x + 3, y + 11, 14, 9, '#c08a1c');
    drawText(g, 'HP', x + 4, y + 12, 0);
    const bw = w - 24;
    rect(g, x + 19, y + 13, bw, 5, '#283040');
    rect(g, x + 20, y + 14, bw - 2, 3, '#506070');
    const frac = Math.max(0, bar / max);
    rect(g, x + 20, y + 14, Math.round((bw - 2) * frac), 3, hpColor(frac));
    if (showNum) {
      const txt = `${Math.max(0, Math.ceil(bar))}/${max}`;
      drawText(g, txt, x + w - 4 - txt.length * 6, y + 21, 3);
      // EXP bar along the bottom edge.
      rect(g, x + 3, y + h - 4, w - 6, 2, '#506070');
      rect(g, x + 3, y + h - 4, Math.round((w - 6) * expShown), 2, '#48a8f0');
    }
  };

  const spriteCanvas = (layers: [Sprite, number, number][], flip: boolean) => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 20;
    const g = c.getContext('2d')!;
    for (const [s, x, y] of layers) g.drawImage(toCanvas(s, flip), flip ? 16 - x - s.w : x, y + 4);
    return c;
  };
  const petImg = spriteCanvas(o.petLayers, true);
  const foeImg = spriteCanvas([[o.foe.sprite, 0, 0]], true);

  const drawArena = (g: CanvasRenderingContext2D, time: number) => {
    // A hit shakes the whole arena; a critical hit shakes it harder.
    g.save();
    if (anim.kind === 'attack' && anim.t > 0.2 && anim.t < 0.5) {
      const amp = anim.crit ? 3 : 1.5;
      g.translate(Math.round(Math.sin(anim.t * 70) * amp), Math.round(Math.cos(anim.t * 55) * amp * 0.6));
    }
    // Sky with soft horizontal bands, then ground.
    const sky = g.createLinearGradient(0, 0, 0, 58);
    sky.addColorStop(0, o.scene.sky[0]);
    sky.addColorStop(1, o.scene.sky[1]);
    g.fillStyle = sky;
    g.fillRect(0, 0, W, 58);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    for (let y = 4; y < 58; y += 6) g.fillRect(0, y, W, 2);
    rect(g, 0, 58, W, H - 58, o.scene.ground);
    g.fillStyle = 'rgba(0,0,0,0.06)';
    for (let y = 62; y < H; y += 5) g.fillRect(0, y, W, 1);

    const a = anim;
    // Intro: platforms and fighters slide in from opposite sides.
    const slide = a.kind === 'intro' ? 1 - ease(a.t / 0.9) : 0;
    const foeX = 112 + slide * -160;
    const meX = 44 + slide * 160;
    drawPad(g, foeX, 50, 32, 7);
    drawPad(g, meX, 96, 40, 9);

    // Foe: 2x, standing on its platform.
    let fx = foeX - 16;
    let fy = 50 - 36;
    let foeVisible = true;
    let foeClip = 1;
    // Me: 3x, closer to the camera.
    let mx = meX - 24;
    let my = 96 - 58;
    let meVisible = true;
    let meClip = 1;
    const bob = Math.floor(time / 450) % 2;

    if (a.kind === 'attack') {
      const t = a.t;
      const lunge = t < 0.25 ? Math.sin((t / 0.25) * Math.PI) : 0;
      const hurtBlink = t > 0.2 && t < 0.75 && Math.floor(t * 16) % 2 === 0;
      if (a.by === 'me') {
        mx += lunge * 22;
        my -= lunge * 10;
        foeVisible = !hurtBlink;
        if (t > 0.2 && t < 0.4) fx += Math.round(Math.sin(t * 90) * 3);
      } else {
        fx -= lunge * 18;
        fy += lunge * 8;
        meVisible = !hurtBlink;
        if (t > 0.2 && t < 0.4) mx += Math.round(Math.sin(t * 90) * 3);
      }
    }
    if (a.kind === 'faint') {
      const k = Math.min(1, a.t / 0.6);
      if (a.who === 'foe') foeClip = 1 - k;
      else meClip = 1 - k;
    }
    if (foeHp <= 0 && a.kind !== 'faint' && phase === 'over') foeVisible = false;
    if (myHp <= 0 && a.kind !== 'faint' && phase === 'over') meVisible = false;

    const blit = (img: HTMLCanvasElement, x: number, y: number, scale: number, clip: number) => {
      const h = Math.round(img.height * clip);
      if (h <= 0) return;
      // Fainting: the sprite sinks into its platform from the bottom.
      g.drawImage(img, 0, 0, img.width, h, Math.round(x), Math.round(y + (img.height - h) * scale), img.width * scale, h * scale);
    };
    if (foeVisible) blit(foeImg, fx, fy + (phase === 'question' ? bob : 0), 2, foeClip);
    if (meVisible) blit(petImg, mx, my + (phase === 'question' ? bob : 0), 3, meClip);

    // Impact sparks on the one being hit.
    if (a.kind === 'attack' && a.t > 0.18 && a.t < 0.45) {
      const [cx, cy] = a.by === 'me' ? [112, 34] : [44, 70];
      g.fillStyle = '#fff8c0';
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + a.t * 8;
        const r = 6 + (a.t - 0.18) * 40;
        g.fillRect(Math.round(cx + Math.cos(ang) * r), Math.round(cy + Math.sin(ang) * r), 2, 2);
      }
    }

    // HP boxes slide in after the fighters.
    const boxIn = a.kind === 'intro' ? ease((a.t - 0.6) / 0.4) : 1;
    infoBox(g, 4 - (1 - boxIn) * 90, 4, 86, o.foe.name, o.foe.level, foeBar, foeMax, false);
    infoBox(g, 80 + (1 - boxIn) * 90, 60, 76, o.petName, o.petLevel, myBar, myMax, true);
    // A critical hit flashes the screen white for a moment.
    if (anim.kind === 'attack' && anim.crit && anim.t > 0.18 && anim.t < 0.26) {
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.fillRect(-4, -4, W + 8, H + 8);
    }
    g.restore();
  };

  // ---------- DOM ----------

  /** Can this ability do anything right now? */
  const usable = (c: Category) =>
    c === 'body' ? !power : c === 'mind' ? answers.length > 2 : c === 'heart' ? myHp < myMax : !shield;
  const abilityRow = () => {
    if (!o.charges) return '';
    const ready = [power ? 'Kraft laddad' : '', shield ? 'Sköld uppe' : ''].filter(Boolean).join(' · ');
    return `<div class="abilities" aria-label="Förmågor">${CATEGORY_ORDER.map((c) => {
      const n = o.charges![c];
      return `<button class="ability tag-${c}" data-ab="${c}" ${n > 0 && usable(c) ? '' : 'disabled'} title="${esc(ABILITIES[c].what)}">${ABILITIES[c].name} <b>${n}</b></button>`;
    }).join('')}</div>${ready ? `<p class="ready">${ready}</p>` : ''}`;
  };

  const render = () => {
    const right = picked === question.a[0];
    const over = phase === 'over';
    let body: string;
    if (phase === 'intro') body = `<p class="bmsg">${esc(message)}</p>`;
    else if (phase === 'question')
      body = `<p class="bmsg q">${esc(question.q)}</p>
        <div class="answers">${answers.map((a, i) => `<button class="answer" data-i="${i}">${esc(a)}</button>`).join('')}</div>
        ${abilityRow()}
        <button class="chip flee" data-act="flee">Fly</button>`;
    else
      body = `<p class="bmsg">${esc(message)}</p>
        ${picked !== null ? `<p class="why ${right ? 'ok' : 'no'}">${esc(question.why)}</p>` : ''}
        <button class="primary" data-act="${over ? 'end' : 'next'}" ${anim.kind === 'idle' ? '' : 'disabled'}>${over ? 'Fortsätt' : 'Nästa fråga'}</button>`;
    root.innerHTML = `
      <section class="battle2" role="dialog" aria-label="Strid mot ${esc(o.foe.name)}">
        <canvas class="arena" width="${W}" height="${H}" aria-hidden="true"></canvas>
        <div class="bbox">${body}</div>
      </section>`;
    canvas = root.querySelector<HTMLCanvasElement>('canvas.arena')!;
    g = canvas.getContext('2d')!;
    g.imageSmoothingEnabled = false;
  };

  let canvas: HTMLCanvasElement;
  let g: CanvasRenderingContext2D;

  const setPhase = (p: typeof phase, msg?: string) => {
    phase = p;
    if (msg) message = msg;
    if (p === 'question') {
      askedAt = performance.now();
      asked++;
    }
    render();
    typewriter();
  };

  /** Messages print letter by letter, like on a handheld. Tapping the box shows the rest at once. */
  let typing: number | null = null;
  const typewriter = () => {
    const el = root.querySelector<HTMLElement>('.bmsg:not(.q)');
    if (typing !== null) window.clearInterval(typing);
    typing = null;
    if (!el) return;
    const full = el.textContent ?? '';
    let n = 0;
    el.textContent = '';
    typing = window.setInterval(() => {
      n += 2;
      el.textContent = full.slice(0, n);
      if (n >= full.length) {
        window.clearInterval(typing!);
        typing = null;
      }
    }, 22);
  };

  // ---------- loop ----------

  let last = performance.now();
  const loop = (now: number) => {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    anim.t += dt;
    // HP bars drain smoothly.
    myBar += Math.sign(myHp - myBar) * Math.min(Math.abs(myHp - myBar), dt * 2.5);
    foeBar += Math.sign(foeHp - foeBar) * Math.min(Math.abs(foeHp - foeBar), dt * 2.5);

    expShown += Math.sign(expTarget - expShown) * Math.min(Math.abs(expTarget - expShown), dt * 0.6);
    if (anim.kind === 'intro' && anim.t > 1.0 && phase === 'intro') {
      anim = { kind: 'idle', t: 0 };
      setTimeout(() => running && setPhase('question'), 700);
    }
    if (anim.kind === 'attack' && anim.t > 1.1) {
      const dead = anim.by === 'me' ? foeHp <= 0 : myHp <= 0;
      if (dead) {
        anim = { kind: 'faint', who: anim.by === 'me' ? 'foe' : 'me', t: 0 };
        o.play('faint');
      } else {
        anim = { kind: 'idle', t: 0 };
        render();
      }
    }
    if (anim.kind === 'faint' && anim.t > 0.9) {
      const foeDown = anim.who === 'foe';
      anim = { kind: 'idle', t: 0 };
      o.play(foeDown ? 'victory' : 'bump');
      const gain = o.practice ? 0 : battleXp(correct.length, foeDown, o.xpMultiplier ?? 1);
      expTarget = xpFrac(o.petXp.now + gain);
      setPhase(
        'over',
        o.practice
          ? `Träningen är slut. ${correct.length} rätt av ${correct.length + wrong.length}.${wrong.length ? ' Frågorna du missade kommer tillbaka snart.' : ''}`
          : foeDown
          ? `${o.foe.name} svimmade! Du vann! ${o.petName} fick ${gain} XP.`
          : `${o.petName} orkar inte mer... Ni drar er tillbaka. ${gain ? `${gain} XP ändå.` : ''}`,
      );
    }
    drawArena(g, now);
    requestAnimationFrame(loop);
  };

  const close = (fled: boolean) => {
    running = false;
    root.hidden = true;
    root.innerHTML = '';
    root.onclick = null;
    o.onDone({ won: foeHp <= 0, fled, correct, wrong });
  };

  root.onclick = (e) => {
    // The tap that opened the battle ends with a click on whatever is now under the finger; ignore it.
    if (performance.now() - openedAt < 450) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!el || (el as HTMLButtonElement).disabled) return;
    if (el.dataset.act === 'flee') return close(true);
    if (el.dataset.act === 'end') return close(false);
    if (el.dataset.act === 'next') return nextQuestion();
    if (el.dataset.ab && phase === 'question' && o.charges && o.useCharge) {
      const c = el.dataset.ab as Category;
      if (!usable(c) || !o.useCharge(c)) return;
      o.charges[c] -= 1;
      if (c === 'body') power = true;
      else if (c === 'home') shield = true;
      else if (c === 'heart') myHp = Math.min(myMax, myHp + 1);
      else {
        // Focus: drop a wrong answer, leaving two to choose from.
        const wrongOnes = shuffle(answers.filter((a) => a !== question.a[0])).slice(0, answers.length - 2);
        answers = answers.filter((a) => !wrongOnes.includes(a));
      }
      o.play(c === 'heart' ? 'goal' : 'level');
      return render();
    }
    if (el.dataset.i !== undefined && phase === 'question') {
      picked = answers[Number(el.dataset.i)];
      const right = picked === question.a[0];
      const turn = asked;
      if (right) {
        correct.push(question.id);
        const crit = (performance.now() - askedAt) / 1000 <= CRIT_SECONDS;
        const boost = power ? 1 : 0;
        power = false;
        foeHp = Math.max(0, foeHp - (crit ? 2 : 1) - boost);
        anim = { kind: 'attack', by: 'me', crit: crit || !!boost, t: 0 };
        o.play('hit');
        setPhase('answered', `${o.petName} använder ${o.petMove}!${boost ? ' Med extra kraft!' : ''}${crit ? ' Kritisk träff!' : ''}`);
      } else {
        wrong.push(question.id);
        if (shield) {
          shield = false;
          anim = { kind: 'idle', t: 0 };
          o.play('bump');
          setPhase('answered', `${o.foe.name} använder ${o.foe.move}, men skölden tar smällen! Rätt svar var: ${question.a[0]}.`);
        } else {
          myHp -= 1;
          anim = { kind: 'attack', by: 'foe', crit: false, t: 0 };
          o.play('bump');
          setPhase('answered', `${o.foe.name} använder ${o.foe.move}! Rätt svar var: ${question.a[0]}.`);
        }
      }
      // Once the attack has played out: a right answer moves on by itself; after a wrong one, "next" waits so the
      // explanation can be read.
      setTimeout(() => {
        if (!running || phase !== 'answered' || asked !== turn) return;
        if (right && foeHp > 0) setTimeout(() => running && phase === 'answered' && asked === turn && nextQuestion(), 1300);
        render();
      }, 1200);
    }
  };
  function nextQuestion() {
    question = deck.shift() ?? shuffle(pool)[0];
    answers = shuffle(question.a);
    picked = null;
    o.play('blip');
    setPhase('question');
  }
  root.onsubmit = null;
  root.onchange = null;
  root.hidden = false;
  render();
  typewriter();
  requestAnimationFrame(loop);
}

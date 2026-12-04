// Desert battles: a quiz duel. A right answer lets the pet hit the monster, a wrong one lets the monster hit back.
// Shown as a DOM overlay (like the menus) because questions need readable text and big tap targets.

import { toCanvas, type Sprite } from './gfx';
import { QUESTIONS, type Question } from './questions';

export type BattleResult = { won: boolean; fled: boolean; correct: string[] };
export type BattleOpts = {
  petName: string;
  petHearts: number;
  /** Sprites to stack for the pet's portrait: [sprite, x, y] (the pet, then its hat). */
  petLayers: [Sprite, number, number][];
  foe: { name: string; sprite: Sprite; hearts: number };
  /** Question ids already answered right before; new ones are asked first. */
  mastered: string[];
  play(name: 'goal' | 'bump' | 'level' | 'blip'): void;
  onDone(result: BattleResult): void;
};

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

export function openBattle(o: BattleOpts): void {
  let myHp = o.petHearts;
  let foeHp = o.foe.hearts;
  const correct: string[] = [];
  // New questions first, then ones already mastered, each group in random order.
  const deck = [
    ...shuffle(QUESTIONS.filter((q) => !o.mastered.includes(q.id))),
    ...shuffle(QUESTIONS.filter((q) => o.mastered.includes(q.id))),
  ];
  let question: Question = deck.shift()!;
  let answers = shuffle(question.a);
  let picked: string | null = null;
  let hit: 'me' | 'foe' | null = null;
  const openedAt = performance.now();

  const hearts = (n: number, max: number) =>
    `<span class="hearts" aria-label="${n} av ${max} liv">${'♥'.repeat(n)}<span class="lost">${'♥'.repeat(max - n)}</span></span>`;

  const render = () => {
    const over = myHp <= 0 || foeHp <= 0;
    const won = foeHp <= 0;
    const right = picked === question.a[0];
    root.innerHTML = `
      <section class="panel battle" role="dialog" aria-label="Strid mot ${esc(o.foe.name)}">
        <div class="arena">
          <div class="fighter me${hit === 'foe' ? ' strike' : ''}${hit === 'me' ? ' hurt' : ''}">
            <canvas class="sprite" data-who="me" width="16" height="20"></canvas>
            <b>${esc(o.petName)}</b>${hearts(myHp, o.petHearts)}
          </div>
          <div class="fighter foe${hit === 'me' ? ' strike' : ''}${hit === 'foe' ? ' hurt' : ''}">
            <canvas class="sprite" data-who="foe" width="16" height="20"></canvas>
            <b>${esc(o.foe.name)}</b>${hearts(foeHp, o.foe.hearts)}
          </div>
        </div>
        ${
          over && picked === null
            ? ''
            : `<p class="q">${esc(question.q)}</p>
        <div class="answers">
          ${answers
            .map((a, i) => {
              const state = picked === null ? '' : a === question.a[0] ? ' right' : a === picked ? ' wrong' : ' dim';
              return `<button class="answer${state}" data-i="${i}" ${picked === null ? '' : 'disabled'}>${esc(a)}</button>`;
            })
            .join('')}
        </div>`
        }
        ${
          picked === null
            ? `<button class="chip flee" data-act="flee">Fly från striden</button>`
            : `<p class="why ${right ? 'ok' : 'no'}"><b>${right ? `Rätt! ${esc(o.petName)} anfaller.` : `Fel. ${esc(o.foe.name)} slår till.`}</b> ${esc(question.why)}</p>
               <button class="primary" data-act="${over ? 'end' : 'next'}">${over ? (won ? 'Seger! Tillbaka till öknen' : 'Tillbaka till öknen') : 'Nästa fråga'}</button>`
        }
      </section>`;
    for (const c of root.querySelectorAll<HTMLCanvasElement>('canvas.sprite')) {
      const g = c.getContext('2d')!;
      if (c.dataset.who === 'me') for (const [s, x, y] of o.petLayers) g.drawImage(toCanvas(s), x, y + 4);
      else g.drawImage(toCanvas(o.foe.sprite, true), 0, 4);
    }
  };

  const close = (fled: boolean) => {
    root.hidden = true;
    root.innerHTML = '';
    root.onclick = null;
    o.onDone({ won: foeHp <= 0, fled, correct });
  };

  root.onclick = (e) => {
    // The tap that opened the battle ends with a click on whatever is now under the finger; ignore it.
    if (performance.now() - openedAt < 450) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!el) return;
    if (el.dataset.act === 'flee') return close(true);
    if (el.dataset.act === 'end') return close(false);
    if (el.dataset.act === 'next') {
      question = deck.shift() ?? shuffle(QUESTIONS)[0];
      answers = shuffle(question.a);
      picked = null;
      hit = null;
      o.play('blip');
      return render();
    }
    if (el.dataset.i !== undefined && picked === null) {
      picked = answers[Number(el.dataset.i)];
      if (picked === question.a[0]) {
        correct.push(question.id);
        foeHp -= 1;
        hit = 'foe';
        o.play(foeHp <= 0 ? 'level' : 'goal');
      } else {
        myHp -= 1;
        hit = 'me';
        o.play('bump');
      }
      render();
      root.querySelector<HTMLElement>('.why')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  };
  root.onsubmit = null;
  root.onchange = null;
  root.hidden = false;
  render();
}

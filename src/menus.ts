// DOM menus that sit on top of the game: today's goals (START) and the pet status (SELECT).
// Text input is much nicer in HTML than on the pixel screen, so these are regular elements.

import { HAT_ART, HEAD_TOP, petSprite } from './art';
import { toCanvas, type Sprite } from './gfx';
import { pushSupport, subscribe, testNotification } from './push';
import { ALL_QUESTIONS } from './questions';
import { applyUpdate, buildLabel, checkForUpdate } from './update';
import {
  ADULT_LEVEL,
  CATEGORIES,
  CATEGORY_ORDER,
  CHILD_LEVEL,
  HATS,
  addGoal,
  bonusFor,
  completeGoal,
  currentStreak,
  dayKey,
  history,
  levelOf,
  lookName,
  regularDoneCount,
  removeGoal,
  todaysDone,
  uncompleteGoal,
  xpForLevel,
  type Category,
  type GameEvent,
  type HatId,
  type Save,
  ABILITIES,
  MAX_CHARGES,
} from './state';

export type MenuHost = {
  save: Save;
  persist(): void;
  /** Events from goals completed while the menu was open; the game plays them after it closes. */
  queue(events: GameEvent[]): void;
  play(name: 'goal' | 'blip' | 'close'): void;
  setSound(on: boolean): void;
  setMusic(on: boolean): void;
  reset(): void;
  onClose(): void;
  /** Every monster in the game, in world order, for the monster book. */
  monsters(): { kind: string; name: string; world: string; boss: boolean; sprite: Sprite }[];
};

const root = document.getElementById('menu')!;
let pickedCategory: Category = 'body';
/** Two-tap confirmation (the first tap arms the button). Native confirm() is blocked in some embeds. */
let armed: string | null = null;

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

let openedAt = 0;
function show(html: string) {
  if (root.hidden) openedAt = performance.now();
  root.innerHTML = html;
  root.hidden = false;
}

/** A tap that opens a menu ends with a click on whatever is now under the finger; don't let that close it. */
function backdropTap(e: MouseEvent) {
  return e.target === root && performance.now() - openedAt > 450;
}

function close(h: MenuHost) {
  armed = null;
  root.hidden = true;
  root.innerHTML = '';
  root.onclick = null;
  root.onsubmit = null;
  root.onchange = null;
  h.play('close');
  h.onClose();
}

const days = (n: number) => `${n} ${n === 1 ? 'dag' : 'dagar'}`;

/** Which badge opens which world (same rule as UNLOCK in main.ts). */
const LOCKS: Record<string, [string, string]> = { frost: ['desert', 'Sandmärket'], forest: ['frost', 'Frostmärket'] };

/** The last five weeks as a Monday-first grid; darker cells mean more goals that day. */
function calendar(s: Save): string {
  const done = history(s);
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7) - 28);
  const cells: string[] = [];
  for (let i = 0; i < 35; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = dayKey(d);
    const n = done.get(key) ?? 0;
    const future = d > today;
    const level = n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : 3;
    const label = `${d.getDate()}/${d.getMonth() + 1}: ${n} mål`;
    cells.push(
      `<span class="day l${level}${key === dayKey(today) ? ' today' : ''}${future ? ' future' : ''}" title="${label}" aria-label="${label}">${d.getDate()}</span>`,
    );
  }
  const total = [...done.values()].reduce((a, b) => a + b, 0);
  return `
    <div class="cal-head">${['Må', 'Ti', 'On', 'To', 'Fr', 'Lö', 'Sö'].map((d) => `<span>${d}</span>`).join('')}</div>
    <div class="cal">${cells.join('')}</div>
    <p class="meta">Svit ${days(currentStreak(s))} · bästa ${days(s.bestStreak)} · ${total} mål totalt</p>`;
}

function meter(value: number, max = 100) {
  const pct = Math.round((Math.max(0, Math.min(max, value)) / max) * 100);
  return `<span class="meter"><span style="width:${pct}%"></span></span>`;
}

export function openGoals(h: MenuHost): void {
  const s = h.save;

  const render = (keepTitle = '') => {
    const doneToday = todaysDone(s);
    const done = new Set(doneToday.filter((c) => !c.fed).map((c) => c.id)); // done, food still in the pocket
    const fed = new Set(doneToday.filter((c) => c.fed).map((c) => c.id)); // eaten: hidden from the list
    const bonus = bonusFor(s);
    const visible = s.goals.filter((g) => !fed.has(g.id));
    const eatenTitles = [...(fed.has(bonus.id) ? [bonus.title] : []), ...s.goals.filter((g) => fed.has(g.id)).map((g) => g.title)];
    const have = new Set(s.goals.map((g) => g.title.toLowerCase()));
    const suggestions = CATEGORIES[pickedCategory].suggestions.filter((t) => !have.has(t.toLowerCase()));
    show(`
      <section class="panel" role="dialog" aria-label="Dagens mål">
        <header class="panel-head">
          <h2>Dagens mål</h2>
          <button class="x" data-act="close" aria-label="Stäng">✕</button>
        </header>
        <p class="meta">${regularDoneCount(s)}/${s.goals.length} klara · svit ${days(currentStreak(s))}</p>
        ${
          fed.has(bonus.id)
            ? ''
            : (() => {
                const isDone = done.has(bonus.id);
                return `<div class="goal bonus${isDone ? ' done' : ''}">
            <button class="check" data-act="toggle" data-id="${bonus.id}" aria-pressed="${isDone}" aria-label="${isDone ? 'Ångra' : 'Klar'}: ${esc(bonus.title)}">${isDone ? '✓' : '★'}</button>
            <span class="goal-text"><span class="kicker">${isDone ? 'Klar · blir mat när du stänger' : 'Dagens bonusmål · dubbel XP + gyllene mat'}</span><span class="title">${esc(bonus.title)}</span><span class="tag tag-${bonus.category}">${CATEGORIES[bonus.category].label}</span></span>
          </div>`;
              })()
        }
        ${s.goals.length === 0 ? '<p class="empty">Inga mål än. Lägg till ett litet mål nedan.</p>' : ''}
        ${s.goals.length > 0 && visible.length === 0 ? '<p class="empty">Alla dagens mål är klara och uppätna. Nya mål i morgon!</p>' : ''}
        <ul class="goals">
          ${visible
            .map((g) => {
              const isDone = done.has(g.id);
              return `<li class="goal${isDone ? ' done' : ''}">
                <button class="check" data-act="toggle" data-id="${g.id}" aria-pressed="${isDone}" aria-label="${isDone ? 'Ångra' : 'Klar'}: ${esc(g.title)}">${isDone ? '✓' : ''}</button>
                <span class="goal-text">${isDone ? '<span class="kicker">Klar · blir mat när du stänger</span>' : ''}<span class="title">${esc(g.title)}</span><span class="tag tag-${g.category}">${CATEGORIES[g.category].label}</span></span>
                <button class="del${armed === g.id ? ' armed' : ''}" data-act="remove" data-id="${g.id}" aria-label="${armed === g.id ? 'Tryck igen för att ta bort' : 'Ta bort'} ${esc(g.title)}">${armed === g.id ? 'Ta bort?' : '×'}</button>
              </li>`;
            })
            .join('')}
        </ul>
        ${eatenTitles.length ? `<p class="eaten"><b>Klart idag:</b> ${eatenTitles.map(esc).join(' · ')}</p>` : ''}
        <form class="add" autocomplete="off">
          <input name="title" maxlength="48" placeholder="Nytt mål, t.ex. ring mormor" value="${esc(keepTitle)}" enterkeyhint="done" />
          <div class="cats" role="radiogroup" aria-label="Kategori">
            ${CATEGORY_ORDER.map(
              (c) => `<label class="cat tag-${c}"><input type="radio" name="cat" value="${c}" ${c === pickedCategory ? 'checked' : ''} /><span>${CATEGORIES[c].label}</span></label>`,
            ).join('')}
          </div>
          <button type="submit" class="primary">Lägg till mål</button>
        </form>
        ${
          suggestions.length
            ? `<div class="suggest"><p>Förslag · ${CATEGORIES[pickedCategory].label}</p>${suggestions
                .map((t) => `<button class="chip" data-act="suggest" data-title="${esc(t)}">+ ${esc(t)}</button>`)
                .join('')}</div>`
            : ''
        }
        <p class="hint">Bocka av ett mål när du gjort det. Det blir mat åt ${esc(s.pet.name)} och laddar en förmåga för striderna: ${CATEGORY_ORDER.map((c) => `${CATEGORIES[c].label} → ${ABILITIES[c].name}`).join(', ')}. Målen kommer tillbaka varje dag.</p>
      </section>`);
  };

  const titleInput = () => root.querySelector<HTMLInputElement>('input[name=title]');

  root.onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el) {
      if (backdropTap(e)) close(h);
      return;
    }
    const id = el.dataset.id ?? '';
    if (el.dataset.act !== 'remove') armed = null;
    switch (el.dataset.act) {
      case 'close':
        close(h);
        return;
      case 'toggle': {
        if (todaysDone(s).some((c) => c.id === id)) {
          uncompleteGoal(s, id);
          h.play('blip');
        } else {
          h.queue(completeGoal(s, id));
          h.play('goal');
        }
        break;
      }
      case 'remove':
        if (armed === id) {
          removeGoal(s, id);
          armed = null;
        } else armed = id;
        h.persist();
        render(titleInput()?.value ?? '');
        return;
      case 'suggest':
        addGoal(s, el.dataset.title ?? '', pickedCategory);
        h.play('blip');
        break;
    }
    h.persist();
    render(titleInput()?.value ?? '');
  };
  root.onchange = (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === 'cat') {
      pickedCategory = t.value as Category;
      render(titleInput()?.value ?? '');
    }
  };
  root.onsubmit = (e) => {
    e.preventDefault();
    const title = titleInput()?.value.trim() ?? '';
    if (!title) return;
    addGoal(s, title, pickedCategory);
    h.persist();
    h.play('blip');
    render();
  };

  render();
}

export function openStatus(h: MenuHost): void {
  const s = h.save;
  const p = s.pet;
  let pushNote = '';
  let updateNote = '';
  let subscription = '';
  const support = pushSupport();
  const pushPanel = () =>
    support === 'install-first'
      ? '<p class="hint">Lägg först till Goalie på hemskärmen (Safari → Dela → Lägg till på hemskärmen) och öppna appen därifrån. På iPhone fungerar notiser bara då.</p>'
      : support === 'unsupported'
        ? '<p class="hint">Den här webbläsaren kan inte ta emot notiser.</p>'
        : subscription
          ? `<p class="hint">Klart på telefonen! Sista steget: kopiera koden nedan och spara den i GitHub som hemligheten <b>PUSH_SUBSCRIPTION</b> (repo → Settings → Secrets and variables → Actions).</p>
             <textarea class="sub-json" readonly rows="4">${esc(subscription)}</textarea>
             <div class="row"><button class="primary" data-act="push-copy">Kopiera koden</button><button class="chip" data-act="push-test">Testa en notis</button></div>
             ${pushNote}`
          : `<p class="hint">Få en påminnelse på morgonen (cirka 08) och kvällen (cirka 19).</p>
             <button class="primary" data-act="push-on">Slå på påminnelser</button>${pushNote}`;
  let pushHtml = pushPanel();

  const render = () => {
    const lvl = levelOf(p.xp);
    const lo = xpForLevel(lvl);
    const hi = xpForLevel(lvl + 1);
    const next =
      p.stage === 'egg'
        ? 'Kläcks när du klarar ditt första mål.'
        : p.stage === 'baby'
          ? `Växer till Unge på nivå ${CHILD_LEVEL}.`
          : p.stage === 'child'
            ? `Utvecklas på nivå ${ADULT_LEVEL}. Formen beror på vilka mål du klarar mest.`
            : `Fullvuxen ${lookName(p)}.`;
    const age = p.bornAt ? Math.floor((Date.now() - p.bornAt) / 86_400_000) : 0;
    // Re-rendering keeps the sections the player had opened.
    const opened = new Set([...root.querySelectorAll<HTMLDetailsElement>('details[open] > summary')].map((x) => x.textContent?.split(' ·')[0] ?? ''));
    show(`
      <section class="panel" role="dialog" aria-label="Status">
        <header class="panel-head">
          <h2>Status</h2>
          <button class="x" data-act="close" aria-label="Stäng">✕</button>
        </header>
        <div class="status-top">
          <canvas class="portrait" width="16" height="16" aria-hidden="true"></canvas>
          <div>
            <label class="name">Namn <input name="petname" maxlength="10" value="${esc(p.name)}" /></label>
            <p class="meta">${lookName(p)} · nivå ${lvl}${p.bornAt ? ` · ${days(age)} gammal` : ''}</p>
          </div>
        </div>
        <dl class="stats">
          <dt>Mätt</dt><dd>${meter(p.hunger)}</dd>
          <dt>Glad</dt><dd>${meter(p.joy)}</dd>
          <dt>XP</dt><dd>${meter(p.xp - lo, hi - lo)} <small>${p.xp - lo}/${hi - lo}</small></dd>
          <dt>Märken</dt><dd>${[['desert', 'Sandmärket', '#e0b050'], ['frost', 'Frostmärket', '#7cc0f0'], ['forest', 'Molnmärket', '#5aa874']]
            .map(([z, n, c]) => `<span class="badge${s.badges.includes(z) ? '' : ' locked'}" style="--b:${c}" title="${n}">${s.badges.includes(z) ? n : '?'}</span>`)
            .join('')}</dd>
        </dl>
        <p class="hint">${next}</p>
        <h3>Förmågor</h3>
        <ul class="abilities-list">
          ${CATEGORY_ORDER.map(
            (c) => `<li><span class="tag tag-${c}">${ABILITIES[c].name}</span> <b>${s.charges[c]}/${MAX_CHARGES}</b> <small>${ABILITIES[c].what[0].toUpperCase() + ABILITIES[c].what.slice(1)}. Laddas av ${ABILITIES[c].from} (${p.points[c]} klarade).</small></li>`,
          ).join('')}
        </ul>
        ${(() => {
          const all = h.monsters();
          const known = all.filter((mo) => s.dex[mo.kind]?.seen).length;
          return `<details><summary>Monsterbok · ${known}/${all.length}</summary>
        <div class="dex">${all
          .map((mo, i) => {
            const e = s.dex[mo.kind];
            return `<div class="dex-card${e?.seen ? '' : ' unknown'}">
              <canvas data-dex="${i}" width="16" height="16" aria-hidden="true"></canvas>
              <b>${e?.seen ? esc(mo.name) : '???'}</b>
              <small>${esc(mo.world)}${mo.boss ? ' · boss' : ''}</small>
              <small>${e?.seen ? `Besegrad ${e.beaten} ${e.beaten === 1 ? 'gång' : 'gånger'}` : 'Inte mött än'}</small>
              ${e?.gold ? `<small class="gold">★ gyllene x${e.gold}</small>` : ''}
            </div>`;
          })
          .join('')}</div></details>`;
        })()}
        <details><summary>Världskarta</summary>
        <div class="worldmap" aria-label="Världskarta">
          ${[
            ['forest', 'Molnskogen', s.seenForest, 'Ovädret', '#7cc890', 1, 1],
            ['frost', 'Frostgrottan', s.seenFrost, 'Istroll', '#cfe6f8', 2, 1],
            ['house', 'Ditt hus', s.seenHouse, '', '#d8a870', 1, 2],
            ['garden', 'Hemträdgården', true, '', '#8cd4a0', 1, 3],
            ['desert', 'Solsandsöknen', s.seenDesert, 'Skorpis', '#f2dea4', 2, 3],
          ]
            .map(
              ([id, name, seen, boss, color, col, row]) =>
                `<div class="world${seen ? '' : ' unseen'}" style="--w:${color};grid-column:${col};grid-row:${row}">
                  <b>${seen ? name : '???'}</b>
                  ${boss ? `<small>${s.badges.includes(id as string) ? '★ ' + boss + ' besegrad' : seen ? 'Boss: ' + boss : ''}</small>` : ''}
                  ${LOCKS[id as string] && !s.badges.includes(LOCKS[id as string][0]) ? `<small>🔒 Kräver ${LOCKS[id as string][1]}</small>` : ''}
                </div>`,
            )
            .join('')}
        </div>
        <p class="hint">Trädgården ↔ öknen österut, öknen ↔ grottan norrut, grottan ↔ skogen västerut. Huset nås genom dörren.</p>
        <p class="meta">Kunskap: ${s.know.mastered.length}/${ALL_QUESTIONS.length} frågor klarade${Object.keys(s.know.missed).length ? ` · ${Object.keys(s.know.missed).length} att repetera` : ''}</p>
        </details>
        <details><summary>Dagbok</summary>
        ${calendar(s)}
        </details>
        <details><summary>Hattar</summary>
        <div class="hats" role="radiogroup" aria-label="Hatt">
          <label class="hat-pick"><input type="radio" name="hat" value="" ${s.hat ? '' : 'checked'} /><span>Ingen</span></label>
          ${HATS.map((hat) =>
            s.hats.includes(hat.id)
              ? `<label class="hat-pick"><input type="radio" name="hat" value="${hat.id}" ${s.hat === hat.id ? 'checked' : ''} /><span>${hat.name}</span></label>`
              : `<span class="hat-pick locked">${hat.name} · ${days(hat.days)} i rad</span>`,
          ).join('')}
        </div>
        </details>
        <details><summary>Inställningar</summary>
        <h3>Påminnelser</h3>
        ${pushHtml}
        <h3>Version</h3>
        <p class="meta">Du kör versionen från ${esc(buildLabel())}.</p>
        <button class="chip" data-act="check-update">Sök efter uppdatering</button>
        ${updateNote ? `<p class="hint">${esc(updateNote)}</p>` : ''}
        <label class="toggle"><input type="checkbox" name="music" ${s.music ? 'checked' : ''} /> Musik</label>
        <label class="toggle"><input type="checkbox" name="sound" ${s.sound ? 'checked' : ''} /> Ljudeffekter</label>
        <button class="danger${armed === 'reset' ? ' armed' : ''}" data-act="reset">${
          armed === 'reset' ? 'Säker? Husdjuret försvinner, målen sparas. Tryck igen.' : 'Börja om med ett nytt ägg'
        }</button>
        </details>
      </section>`);
    for (const d of root.querySelectorAll<HTMLDetailsElement>('details')) if (opened.has(d.querySelector('summary')?.textContent?.split(' ·')[0] ?? '')) d.open = true;
    const all = h.monsters();
    for (const c of root.querySelectorAll<HTMLCanvasElement>('canvas[data-dex]')) {
      const mo = all[Number(c.dataset.dex)];
      // Unknown monsters are shown as a dark silhouette.
      c.getContext('2d')!.drawImage(toCanvas(mo.sprite, false, s.dex[mo.kind]?.seen ? -1 : 3), 0, 0);
    }
    const portrait = root.querySelector<HTMLCanvasElement>('.portrait');
    const g = portrait?.getContext('2d');
    if (g) {
      g.drawImage(toCanvas(petSprite(p)), 0, 0);
      if (s.hat && p.stage !== 'egg') g.drawImage(toCanvas(HAT_ART[s.hat]), 3, HEAD_TOP[p.stage] - 4);
    }
  };

  root.onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el) {
      if (backdropTap(e)) close(h);
      return;
    }
    if (el.dataset.act === 'close') close(h);
    const act = el.dataset.act;
    if (act === 'check-update') {
      updateNote = 'Letar...';
      render();
      checkForUpdate().then((newer) => {
        updateNote = newer ? 'En ny version finns! Uppdaterar...' : 'Du har redan senaste versionen.';
        render();
        if (newer) {
          h.persist();
          setTimeout(() => void applyUpdate(), 600);
        }
      });
      return;
    }
    if (act === 'push-on' || act === 'push-copy' || act === 'push-test') {
      const done = (note: string) => {
        pushNote = note ? `<p class="hint">${esc(note)}</p>` : '';
        pushHtml = pushPanel();
        render();
      };
      if (act === 'push-on')
        subscribe().then(
          (json) => ((subscription = json), done('')),
          (err: Error) => done(err.message),
        );
      if (act === 'push-copy')
        navigator.clipboard.writeText(subscription).then(
          () => done('Kopierat!'),
          () => done('Kunde inte kopiera. Markera texten och kopiera den för hand.'),
        );
      if (act === 'push-test') testNotification().then(() => done('Testnotis skickad.'), (err: Error) => done(err.message));
      return;
    }
    if (el.dataset.act === 'reset') {
      if (armed === 'reset') {
        armed = null;
        h.reset();
        close(h);
      } else {
        armed = 'reset';
        render();
      }
    }
  };
  root.onchange = (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === 'petname') {
      p.name = t.value.trim().slice(0, 10) || 'Goalie';
      h.persist();
      render();
    }
    if (t.name === 'hat') {
      s.hat = (t.value || null) as HatId | null;
      h.persist();
      render();
    }
    if (t.name === 'music') {
      s.music = t.checked;
      h.setMusic(s.music);
      h.persist();
    }
    if (t.name === 'sound') {
      s.sound = t.checked;
      h.setSound(s.sound);
      h.persist();
    }
  };
  root.onsubmit = (e) => e.preventDefault();

  render();
}

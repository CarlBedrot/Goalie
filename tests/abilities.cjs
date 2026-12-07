// Goals charge battle abilities (Kraft/Fokus/Värme/Sköld), the pet eats without a trip to the bowl when away from
// the garden, and a right answer moves to the next question by itself.
const { chromium, devices } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch(); const errors = [];
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  await ctx.clock.install({ time: new Date('2026-06-10T14:00:00') });
  const now = new Date('2026-06-10T14:00:00').getTime();
  await ctx.addInitScript((now) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
    localStorage.setItem('goalie.save.v1', JSON.stringify({ v: 1, pet: { name: 'Pip', stage: 'child', form: null, xp: 200, hunger: 40, joy: 50, points: { body: 0, mind: 0, heart: 0, home: 0 }, bornAt: now },
      goals: [{ id: 'g1', title: '5 armhävningar', category: 'body', createdAt: now }], done: {}, pocket: [], streak: { count: 0, last: null },
      lastTick: now, lastOpenDay: '2026-06-10', bowlFull: false, seenIntro: true, seenDesert: true, sound: false, music: false, badges: [],
      charges: { body: 0, mind: 1, heart: 0, home: 1 } })); }, now);
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
  await page.goto('http://localhost:4173/?debug'); await ctx.clock.runFor(500);
  const g = (f, a) => page.evaluate(f, a);
  const clear = async () => { for (let i = 0; i < 30 && await g(() => window.goalie.busy) && !(await page.isVisible('.battle2')); i++) { await page.touchscreen.tap(200, 300); await ctx.clock.runFor(250); } };
  await clear();
  await g(() => window.goalie.enterZone('desert')); await ctx.clock.runFor(2600); await clear();

  // 1. A body goal charges Kraft; closing MÅL away from the garden feeds the pet straight from the pocket.
  await page.touchscreen.tap(30, 640); await ctx.clock.runFor(400);
  await page.tap('li.goal .check'); await ctx.clock.runFor(150);
  await page.tap('[data-act=close]'); await ctx.clock.runFor(400);
  const toast = await g(() => window.goalie.toastText);
  let s = await g(() => window.goalie.save);
  console.log('after goal: charges', JSON.stringify(s.charges), '| pocket', s.pocket.length, '| hunger', Math.round(s.pet.hunger), '| toast:', toast);
  if (s.charges.body !== 1) errors.push('a body goal did not charge Kraft');
  if (s.pocket.length !== 0 || s.pet.hunger < 69) errors.push('the pet did not eat from the pocket away from the garden');
  if (!/KRAFT \+1/.test(toast)) errors.push('no toast about the charge: ' + toast);
  if (await g(() => window.goalie.busy)) errors.push('a goal still opened a text box to tap through');

  const fight = async (idx) => {
    await clear();
    await g(([idx]) => { const mo = window.goalie.monsters[idx]; mo.gold = false; mo.m.place(9, 7); mo.wait = 999; window.goalie.player.place(9, 8); window.goalie.player.dir = 'up'; window.goalie.pet.place(10, 8); }, [idx]);
    await page.keyboard.press('z'); await ctx.clock.runFor(500);
    for (let i = 0; i < 12 && !(await page.isVisible('.battle2')); i++) { await page.keyboard.press('z'); await ctx.clock.runFor(400); }
    for (let i = 0; i < 40 && !(await page.isVisible('.bbox .answer')); i++) await ctx.clock.runFor(100);
  };
  const answer = async (right) => {
    const q = await page.locator('.bmsg.q').textContent();
    const a = await page.evaluate((q) => window.goalie.questions.find((x) => x.q === q).a[0], q);
    const t = await page.locator('.bbox .answer').allTextContents();
    await page.locator('.bbox .answer').nth(right ? t.indexOf(a) : t.findIndex((x) => x !== a)).tap();
  };

  // 2. Sandslurk (2 hearts): Fokus leaves two of the three answers; Kraft on a slow (non-critical) right answer does 2 damage.
  await fight(0);
  await page.tap('[data-ab=mind]'); await ctx.clock.runFor(100);
  const left = await page.locator('.bbox .answer').count();
  await page.tap('[data-ab=body]'); await ctx.clock.runFor(100);
  const ready = await page.locator('.bbox .ready').textContent().catch(() => '');
  await page.screenshot({ path: SP + '/ab-battle.png' });
  s = await g(() => window.goalie.save);
  console.log('fokus: answers left', left, '| ready:', ready, '| charges saved', JSON.stringify(s.charges));
  if (left !== 2) errors.push('Fokus did not leave two answers');
  if (s.charges.mind !== 0 || s.charges.body !== 0) errors.push('used charges were not saved');
  await ctx.clock.runFor(9000); // too slow for a critical hit
  await answer(true);
  for (let i = 0; i < 60 && !(await page.isVisible('.bbox .primary:not([disabled])')); i++) await ctx.clock.runFor(100);
  const label = await page.locator('.bbox .primary').textContent();
  console.log('kraft: after one slow right answer the button says', label);
  if (/Nästa/.test(label)) errors.push('Kraft did not add a point of damage');
  await page.locator('.bbox .primary').tap(); await ctx.clock.runFor(400); await clear();

  // 3. Taggis: Sköld takes a wrong answer; then a right answer moves on by itself.
  await fight(2);
  await page.tap('[data-ab=home]'); await ctx.clock.runFor(100);
  await answer(false); await ctx.clock.runFor(1500);
  const msg = await page.locator('.bmsg').first().textContent();
  console.log('sköld:', msg);
  if (!/skölden/i.test(msg)) errors.push('Sköld did not block the wrong answer');
  for (let i = 0; i < 40 && !(await page.isVisible('.bbox .primary:not([disabled])')); i++) await ctx.clock.runFor(100);
  await page.locator('.bbox .primary').tap(); await ctx.clock.runFor(300);
  for (let i = 0; i < 40 && !(await page.isVisible('.bbox .answer')); i++) await ctx.clock.runFor(100);
  const q1 = await page.locator('.bmsg.q').textContent();
  await answer(true);
  for (let i = 0; i < 40 && !(await page.isVisible('.bbox .answer')); i++) await ctx.clock.runFor(100);
  const q2 = await page.locator('.bmsg.q').textContent().catch(() => null);
  console.log('auto-advance:', q2 && q2 !== q1 ? 'yes' : 'no');
  if (!q2 || q2 === q1) errors.push('a right answer did not move on by itself');
  await page.tap('[data-act=flee]'); await ctx.clock.runFor(400); await clear();

  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

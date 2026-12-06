// The economy that keeps real goals in charge: a goal can't be farmed by deleting and re-adding it,
// and a battle costs 15 hunger and gives battleXp (right answers + 2 for a win).
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errors = [];
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  await ctx.clock.install({ time: new Date('2026-06-10T14:00:00') });
  const now = new Date('2026-06-10T14:00:00').getTime();
  await ctx.addInitScript((now) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
    localStorage.setItem('goalie.save.v1', JSON.stringify({ v: 1, pet: { name: 'Pip', stage: 'child', form: null, xp: 200, hunger: 60, joy: 50, points: { body: 0, mind: 0, heart: 0, home: 0 }, bornAt: now },
      goals: [{ id: 'g1', title: '5 armhävningar', category: 'body', createdAt: now }], done: {}, pocket: [], streak: { count: 0, last: null },
      lastTick: now, lastOpenDay: '2026-06-10', bowlFull: false, seenIntro: true, seenDesert: true, sound: false, music: false })); }, now);
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
  await page.goto('http://localhost:4173/?debug'); await ctx.clock.runFor(500);
  const g = (f) => page.evaluate(f);
  const clear = async () => { for (let i = 0; i < 30 && await g(() => window.goalie.busy) && !(await page.isVisible('.battle2')); i++) { await page.touchscreen.tap(200, 300); await ctx.clock.runFor(250); } };
  await clear();
  // 1. Farming: complete, delete, re-add (with different case), try again, three times.
  const xp0 = await g(() => window.goalie.save.pet.xp);
  await page.touchscreen.tap(30, 640); await ctx.clock.runFor(400);
  for (let round = 0; round < 3; round++) {
    const done = await page.locator('li.goal').first().getAttribute('class');
    if (!/done/.test(done)) await page.tap('li.goal .check');
    await ctx.clock.runFor(150);
    await page.tap('li.goal .del'); await ctx.clock.runFor(100); await page.tap('li.goal .del.armed'); await ctx.clock.runFor(150);
    await page.fill('input[name=title]', round === 1 ? '5 ARMHÄVNINGAR' : '5 armhävningar'); await page.press('input[name=title]', 'Enter'); await ctx.clock.runFor(200);
  }
  const shownDone = /done/.test(await page.locator('li.goal').first().getAttribute('class'));
  await page.tap('li.goal .check'); await ctx.clock.runFor(150); // tapping a done goal undoes it, so tap twice to re-tick
  await page.tap('li.goal .check'); await ctx.clock.runFor(150);
  let s = await g(() => window.goalie.save);
  console.log('farming: completions today', s.done['2026-06-10'].length, '| xp gained', s.pet.xp - xp0, '| food', s.pocket.length, '| re-added goal shown as done:', shownDone);
  if (s.done['2026-06-10'].length !== 1 || s.pet.xp - xp0 !== 10 || s.pocket.length !== 1 || !shownDone) errors.push('a goal could be completed more than once a day');
  await page.tap('[data-act=close]'); await ctx.clock.runFor(300); await clear();
  // 2. Battle cost and reward.
  await g(() => window.goalie.enterZone('desert')); await ctx.clock.runFor(2500); await clear();
  await g(() => { const mo = window.goalie.monsters[0]; mo.gold = false; mo.m.place(9, 7); mo.wait = 999; window.goalie.player.place(9, 8); window.goalie.player.dir = 'up'; });
  const before = await g(() => ({ xp: window.goalie.save.pet.xp, hunger: window.goalie.save.pet.hunger }));
  await page.keyboard.press('z'); await ctx.clock.runFor(500);
  for (let i = 0; i < 12 && !(await page.isVisible('.battle2')); i++) { await page.keyboard.press('z'); await ctx.clock.runFor(400); }
  let right = 0;
  for (let round = 0; round < 8; round++) {
    for (let i = 0; i < 40 && !(await page.isVisible('.bbox .answer')); i++) await ctx.clock.runFor(100);
    const q = await page.locator('.bmsg.q').textContent();
    const a = await page.evaluate((q) => window.goalie.questions.find(x => x.q === q).a[0], q);
    const t = await page.locator('.bbox .answer').allTextContents();
    await page.locator('.bbox .answer').nth(t.indexOf(a)).tap(); right++;
    for (let i = 0; i < 60 && !(await page.isVisible('.bbox .primary:not([disabled])')); i++) await ctx.clock.runFor(100);
    const label = await page.locator('.bbox .primary').textContent();
    await page.locator('.bbox .primary').tap(); await ctx.clock.runFor(300);
    if (!/Nästa/.test(label)) break;
  }
  for (let i = 0; i < 20 && await g(() => window.goalie.busy); i++) { await ctx.clock.runFor(400); await page.touchscreen.tap(200, 300); }
  s = await g(() => window.goalie.save);
  const hungerCost = Math.round(before.hunger - s.pet.hunger), xp = s.pet.xp - before.xp;
  console.log('battle: hunger cost', hungerCost, '| right answers', right, '| xp', xp, '(expected', right + 2 + ')');
  if (hungerCost !== 15) errors.push('battle did not cost 15 hunger');
  if (xp !== right + 2) errors.push('battle XP does not follow battleXp');
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

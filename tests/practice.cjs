// Training dummy: practice costs no hunger and gives no XP; a missed question is put on the review list and asked first next time.
const { chromium, devices } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch(); const errors = [];
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  await ctx.clock.install({ time: new Date('2026-06-10T14:00:00') });
  const now = new Date('2026-06-10T14:00:00').getTime();
  await ctx.addInitScript((now) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
    localStorage.setItem('goalie.save.v1', JSON.stringify({ v: 1, pet: { name: 'Pip', stage: 'child', form: null, xp: 200, hunger: 70, joy: 60, points: { body: 1, mind: 1, heart: 1, home: 0 }, bornAt: now },
      goals: [], done: {}, pocket: [], streak: { count: 0, last: null }, lastTick: now, lastOpenDay: '2026-06-10', bowlFull: false, seenIntro: true, sound: false, music: false, know: { points: 0, wins: 0, mastered: [] } })); }, now);
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
  await page.goto('http://localhost:4173/?debug'); await ctx.clock.runFor(400);
  const g = (f) => page.evaluate(f);
  const fight = async (wrongFirst) => {
    await g(() => { window.goalie.player.place(17, 6); window.goalie.player.dir = 'up'; window.goalie.pet.place(16, 6); });
    await page.keyboard.press('z'); await ctx.clock.runFor(500);
    for (let i = 0; i < 12 && !(await page.isVisible('.battle2')); i++) { await page.keyboard.press('z'); await ctx.clock.runFor(400); }
    const asked = [];
    for (let round = 0; round < 10; round++) {
      for (let i = 0; i < 40 && !(await page.isVisible('.bbox .answer')); i++) await ctx.clock.runFor(100);
      const q = await page.locator('.bmsg.q').textContent();
      const [id, right] = await page.evaluate((q) => { const x = window.goalie.questions.find(x => x.q === q); return [x.id, x.a[0]]; }, q);
      asked.push(id);
      const t = await page.locator('.bbox .answer').allTextContents();
      const pick = wrongFirst && round === 0 ? t.findIndex(x => x !== right) : t.indexOf(right);
      await page.locator('.bbox .answer').nth(pick).tap();
      for (let i = 0; i < 60 && !(await page.isVisible('.bbox .primary:not([disabled])')); i++) await ctx.clock.runFor(100);
      const label = await page.locator('.bbox .primary').textContent();
      if (!/Nästa/.test(label)) { console.log('end:', (await page.locator('.bmsg').first().textContent()).trim()); }
      await page.locator('.bbox .primary').tap(); await ctx.clock.runFor(300);
      if (!/Nästa/.test(label)) break;
    }
    for (let i = 0; i < 10 && await g(() => window.goalie.busy); i++) { await ctx.clock.runFor(300); await page.touchscreen.tap(200, 300); }
    return asked;
  };
  const before = await g(() => ({ xp: window.goalie.save.pet.xp, hunger: window.goalie.save.pet.hunger }));
  const first = await fight(true);
  const after = await g(() => ({ xp: window.goalie.save.pet.xp, hunger: window.goalie.save.pet.hunger, missed: window.goalie.save.know.missed }));
  console.log('practice 1 asked', first.join(','), '| missed now', JSON.stringify(after.missed), '| xp', before.xp, '->', after.xp, '| hunger', Math.round(before.hunger), '->', Math.round(after.hunger));
  if (after.xp !== before.xp || Math.round(after.hunger) !== Math.round(before.hunger)) errors.push('practice cost hunger or gave XP');
  if (after.missed[first[0]] !== 1) errors.push('missed question not on the review list');
  const second = await fight(false);
  const missedEnd = await g(() => window.goalie.save.know.missed);
  console.log('practice 2 asked', second.join(','), '| missed now', JSON.stringify(missedEnd));
  if (second[0] !== first[0]) errors.push('review question was not asked first');
  if (Object.keys(missedEnd).length) errors.push('answering right did not clear the review list');
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

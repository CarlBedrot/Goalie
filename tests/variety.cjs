// Variety: extra monsters at night, golden monsters give double XP and a mark in the monster book, curious monsters come closer.
const { chromium, devices } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch(); const errors = [];
  const open = async (when) => {
    const ctx = await b.newContext({ ...devices['iPhone 13'] });
    await ctx.clock.install({ time: new Date(when) });
    const now = new Date(when).getTime();
    await ctx.addInitScript((now) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
      localStorage.setItem('goalie.save.v1', JSON.stringify({ v: 1, pet: { name: 'Pip', stage: 'child', form: null, xp: 300, hunger: 95, joy: 60, points: { body: 1, mind: 1, heart: 1, home: 0 }, bornAt: now },
        goals: [], done: {}, pocket: [], streak: { count: 0, last: null }, lastTick: now, lastOpenDay: 'x', bowlFull: false, seenIntro: true, seenDesert: true, sound: false, music: false })); }, now);
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
    await page.goto('http://localhost:4173/?debug'); await ctx.clock.runFor(400);
    const g = (f) => page.evaluate(f);
    for (let i = 0; i < 20 && await g(() => window.goalie.busy); i++) { await page.touchscreen.tap(200, 300); await ctx.clock.runFor(250); }
    await g(() => window.goalie.enterZone('desert')); await ctx.clock.runFor(3000);
    return { ctx, page, g };
  };
  // Day vs night monster count in the desert.
  const day = await open('2026-06-10T14:00:00');
  const dayCount = await day.g(() => window.goalie.here().length);
  // Curious Sandslurk comes closer.
  await day.g(() => { const mo = window.goalie.monsters[0]; mo.m.place(9, 5); mo.wait = 0; window.goalie.player.place(9, 9); window.goalie.pet.place(10, 9); });
  let minDist = 99;
  for (let i = 0; i < 40; i++) { await day.ctx.clock.runFor(250); minDist = Math.min(minDist, await day.g(() => { const m = window.goalie.monsters[0].m; return Math.abs(m.tx - 9) + Math.abs(m.ty - 9); })); }
  console.log('curious slurk: distance 4 ->', minDist);
  if (minDist >= 4) errors.push('curious monster did not come closer');
  // Golden monster: double XP and a mark in the monster book.
  await day.g(() => { const mo = window.goalie.monsters[0]; mo.gold = true; mo.m.place(9, 7); mo.wait = 999; window.goalie.player.place(9, 8); window.goalie.player.dir = 'up'; });
  await day.ctx.clock.runFor(300);
  await day.page.screenshot({ path: SP + '/v-gold.png' });
  const xp0 = await day.g(() => window.goalie.save.pet.xp);
  await day.page.keyboard.press('z'); await day.ctx.clock.runFor(500);
  const texts = [];
  for (let i = 0; i < 12 && !(await day.page.isVisible('.battle2')); i++) { texts.push(await day.g(() => document.body.innerText.length)); await day.page.keyboard.press('z'); await day.ctx.clock.runFor(400); }
  let correct = 0;
  for (let round = 0; round < 8; round++) {
    for (let i = 0; i < 40 && !(await day.page.isVisible('.bbox .answer')); i++) await day.ctx.clock.runFor(100);
    if (round === 0) console.log('foe box name check:', await day.page.locator('.battle2').getAttribute('aria-label'));
    const q = await day.page.locator('.bmsg.q').textContent();
    const right = await day.page.evaluate((q) => window.goalie.questions.find(x => x.q === q).a[0], q);
    const t = await day.page.locator('.bbox .answer').allTextContents();
    await day.page.locator('.bbox .answer').nth(t.indexOf(right)).tap(); correct++;
    for (let i = 0; i < 60 && !(await day.page.isVisible('.bbox .primary:not([disabled])')); i++) await day.ctx.clock.runFor(100);
    const label = await day.page.locator('.bbox .primary').textContent();
    await day.page.locator('.bbox .primary').tap(); await day.ctx.clock.runFor(300);
    if (!/Nästa/.test(label)) break;
  }
  for (let i = 0; i < 20 && await day.g(() => window.goalie.busy); i++) { await day.ctx.clock.runFor(400); await day.page.touchscreen.tap(200, 300); }
  const s = await day.g(() => window.goalie.save);
  const gain = s.pet.xp - xp0, expected = (correct + 2) * 2; // battleXp: right answers + 2 for a win, doubled for golden
  console.log('golden battle: right answers', correct, '| xp gained', gain, '(expected', expected + ') | dex', JSON.stringify(s.dex.slurk));
  if (gain !== expected || s.dex.slurk?.gold !== 1) errors.push('golden monster reward wrong');
  await day.ctx.close();
  const night = await open('2026-06-10T23:00:00');
  const nightCount = await night.g(() => window.goalie.here().length);
  console.log('desert monsters by day:', dayCount, '| at night:', nightCount);
  if (nightCount !== dayCount + 1) errors.push('no extra monster at night');
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

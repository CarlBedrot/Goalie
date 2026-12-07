// Cloud forest: west exit of the frost cave, its own song and network/API questions; beating the boss gives a badge.
const { chromium, devices } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch(); const errors = [];
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  await ctx.clock.install({ time: new Date('2026-06-10T14:00:00') });
  const now = new Date('2026-06-10T14:00:00').getTime();
  await ctx.addInitScript((now) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
    localStorage.setItem('goalie.save.v1', JSON.stringify({ v: 1, pet: { name: 'Pip', stage: 'adult', form: 'heart', xp: 1500, hunger: 95, joy: 60, points: { body: 1, mind: 1, heart: 9, home: 0 }, bornAt: now },
      goals: [], done: {}, pocket: [], streak: { count: 0, last: null }, lastTick: now, lastOpenDay: '2026-06-10', bowlFull: false, seenIntro: true, seenDesert: true, seenFrost: true, sound: false, music: false, badges: ['desert', 'frost'] })); }, now);
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
  await page.goto('http://localhost:4173/?debug'); await ctx.clock.runFor(400);
  const g = (f) => page.evaluate(f);
  const clear = async () => { for (let i = 0; i < 25 && await g(() => window.goalie.busy) && !(await page.isVisible('.battle2')); i++) { await page.touchscreen.tap(200, 300); await ctx.clock.runFor(300); } };
  await g(() => window.goalie.enterZone('frost')); await ctx.clock.runFor(3000);
  await g(() => window.goalie.player.place(2, 10));
  await page.keyboard.down('ArrowLeft'); await ctx.clock.runFor(700); await page.keyboard.up('ArrowLeft'); await ctx.clock.runFor(1200);
  const zone = await g(() => window.goalie.zone), banner = await g(() => window.goalie.banner), song = await g(() => window.goalie.song);
  console.log('zone:', zone, '| banner:', banner, '| song:', song, '| player', await g(() => [window.goalie.player.tx, window.goalie.player.ty]));
  if (zone !== 'forest' || banner !== 'Molnskogen' || song !== 'forest') errors.push('did not reach the cloud forest');
  await clear(); await ctx.clock.runFor(1500);
  await page.screenshot({ path: SP + '/fo-forest.png' });
  // The boss.
  await g(() => { const mo = window.goalie.monsters.find(m => m.kind === 'ovader'); mo.m.place(20, 12); mo.wait = 999; window.goalie.player.place(19, 12); window.goalie.player.dir = 'right'; });
  await page.keyboard.press('z'); await ctx.clock.runFor(600);
  for (let i = 0; i < 12 && !(await page.isVisible('.battle2')); i++) { await page.keyboard.press('z'); await ctx.clock.runFor(400); }
  const ids = [];
  for (let round = 0; round < 12; round++) {
    for (let i = 0; i < 40 && !(await page.isVisible('.bbox .answer')); i++) await ctx.clock.runFor(100);
    const q = await page.locator('.bmsg.q').textContent();
    const found = await page.evaluate((q) => { const x = window.goalie.questions.find(x => x.q === q); return x && [x.id, x.a[0]]; }, q);
    ids.push(found[0]);
    if (round === 0) await page.screenshot({ path: SP + '/fo-boss.png' });
    const texts = await page.locator('.bbox .answer').allTextContents();
    await page.locator('.bbox .answer').nth(texts.indexOf(found[1])).tap();
    for (let i = 0; i < 60 && !(await page.isVisible('.bbox .primary:not([disabled])')); i++) await ctx.clock.runFor(100);
    const label = await page.locator('.bbox .primary').textContent();
    await page.locator('.bbox .primary').tap(); await ctx.clock.runFor(300);
    if (!/Nästa/.test(label)) break;
  }
  const msgs = [];
  for (let i = 0; i < 20 && await g(() => window.goalie.busy); i++) { await ctx.clock.runFor(400); await page.touchscreen.tap(200, 300); }
  const s = await g(() => window.goalie.save);
  console.log('questions:', ids.join(','), '| badges:', JSON.stringify(s.badges));
  if (!ids.every(id => /^n-/.test(id))) errors.push('forest battle did not use network questions');
  if (!s.badges.includes('forest')) errors.push('boss win gave no badge');
  await page.keyboard.press('Shift'); await ctx.clock.runFor(500);
  console.log('status badges:', await page.locator('dt:has-text("Märken") + dd').textContent());
  await page.locator('dt:has-text("Märken")').scrollIntoViewIfNeeded();
  await page.screenshot({ path: SP + '/fo-status.png' });
  const dexHead = await page.locator('summary:has-text("Monsterbok")').textContent();
  const known = await page.locator('.dex-card:not(.unknown) b').allTextContents();
  console.log('monster book:', dexHead, '| known:', known.join(','), '| dex:', JSON.stringify(s.dex));
  if (dexHead.trim() !== 'Monsterbok · 1/9' || known.join() !== 'Ovädret' || s.dex.ovader?.beaten !== 1) errors.push('monster book wrong');
  const worlds = await page.locator('.worldmap .world:not(.unseen) b').allTextContents();
  console.log('world map:', worlds.join(','));
  if (!worlds.includes('Molnskogen') || !worlds.includes('Frostgrottan') || worlds.includes('Ditt hus')) errors.push('world map wrong');
  await page.locator('.dex').scrollIntoViewIfNeeded();
  await page.screenshot({ path: SP + '/fo-dex.png' });
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

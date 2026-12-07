// Frost cave: reached from the desert's north exit, its own song, monsters and database/cache questions; south exit leads back.
const { chromium, devices } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch(); const errors = [];
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  await ctx.clock.install({ time: new Date('2026-06-10T14:00:00') });
  const now = new Date('2026-06-10T14:00:00').getTime();
  await ctx.addInitScript((now) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
    localStorage.setItem('goalie.save.v1', JSON.stringify({ v: 1, pet: { name: 'Pip', stage: 'adult', form: 'mind', xp: 700, hunger: 90, joy: 60, points: { body: 1, mind: 9, heart: 1, home: 0 }, bornAt: now },
      goals: [], done: {}, pocket: [], streak: { count: 0, last: null }, lastTick: now, lastOpenDay: '2026-06-10', bowlFull: false, seenIntro: true, seenDesert: true, sound: false, music: false, hats: ['crown'], hat: 'crown', badges: ['desert'] })); }, now);
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
  await page.goto('http://localhost:4173/?debug'); await ctx.clock.runFor(400);
  const g = (f) => page.evaluate(f);
  const clear = async () => { for (let i = 0; i < 20 && await g(() => window.goalie.busy) && !(await page.isVisible('.battle2')); i++) { await page.touchscreen.tap(200, 300); await ctx.clock.runFor(300); } };
  await g(() => window.goalie.enterZone('desert')); await ctx.clock.runFor(3000);
  await g(() => window.goalie.player.place(11, 2));
  await page.keyboard.down('ArrowUp'); await ctx.clock.runFor(700); await page.keyboard.up('ArrowUp'); await ctx.clock.runFor(1200);
  const zone = await g(() => window.goalie.zone), banner = await g(() => window.goalie.banner), song = await g(() => window.goalie.song);
  console.log('zone:', zone, '| banner:', banner, '| song:', song, '| player', await g(() => [window.goalie.player.tx, window.goalie.player.ty]));
  if (zone !== 'frost' || banner !== 'Frostgrottan' || song !== 'frost') errors.push('did not reach the frost cave');
  await clear();
  await ctx.clock.runFor(2000);
  await page.screenshot({ path: SP + '/f-cave.png' });
  // Battle the Istroll with the keyboard.
  await g(() => { const mo = window.goalie.monsters.find(m => m.kind === 'istroll'); mo.m.place(10, 9); mo.wait = 999; window.goalie.player.place(10, 10); window.goalie.player.dir = 'up'; });
  await page.keyboard.press('z'); await ctx.clock.runFor(600);
  for (let i = 0; i < 10 && !(await page.isVisible('.battle2')); i++) { await page.keyboard.press('z'); await ctx.clock.runFor(400); }
  const ids = [];
  for (let round = 0; round < 12; round++) {
    for (let i = 0; i < 40 && !(await page.isVisible('.bbox .answer')); i++) await ctx.clock.runFor(100);
    const q = await page.locator('.bmsg.q').textContent();
    const found = await page.evaluate((q) => { const x = window.goalie.questions.find(x => x.q === q); return x && [x.id, x.a[0]]; }, q);
    ids.push(found[0]);
    if (round === 0) await page.screenshot({ path: SP + '/f-battle.png' });
    const texts = await page.locator('.bbox .answer').allTextContents();
    await page.locator('.bbox .answer').nth(texts.indexOf(found[1])).tap();
    for (let i = 0; i < 60 && !(await page.isVisible('.bbox .primary:not([disabled])')); i++) await ctx.clock.runFor(100);
    const label = await page.locator('.bbox .primary').textContent();
    await page.locator('.bbox .primary').tap(); await ctx.clock.runFor(300);
    if (!/Nästa/.test(label)) break;
  }
  const allData = ids.every(id => /^[dc]-/.test(id));
  console.log('questions asked:', ids.join(','), '| all database/cache:', allData, '| wins', await g(() => window.goalie.save.know.wins));
  if (!allData || ids.length < 3) errors.push('frost battle did not use database questions');
  await clear();
  await g(() => window.goalie.player.place(10, 15));
  await page.keyboard.down('ArrowDown'); await ctx.clock.runFor(700); await page.keyboard.up('ArrowDown'); await ctx.clock.runFor(1200);
  const back = await g(() => window.goalie.zone), pos = await g(() => [window.goalie.player.tx, window.goalie.player.ty]);
  console.log('back in:', back, 'at', pos);
  if (back !== 'desert' || pos.join() !== '11,2') errors.push('did not come back to the desert by the north gate');
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

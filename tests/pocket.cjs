const { chromium, devices } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch();
  const errors = [];
  // 1) Migration of an old save with anonymous berries
  {
    const ctx = await b.newContext({ ...devices['iPhone 13'] });
    const now = Date.now();
    await ctx.addInitScript((now) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
      localStorage.setItem('goalie.save.v1', JSON.stringify({ v: 1, pet: { name: 'Pip', stage: 'baby', form: null, xp: 30, hunger: 50, joy: 60, treats: 2, golden: 1, points: { body: 1, mind: 1, heart: 0, home: 0 }, bornAt: now },
        goals: [], done: {}, streak: { count: 0, last: null }, lastTick: now, lastOpenDay: 'x', bowlFull: false, seenIntro: true, sound: false, music: false })); }, now);
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
    await page.goto('http://localhost:4173/?debug'); await page.waitForTimeout(500);
    const s = await page.evaluate(() => window.goalie.save);
    console.log('migrated pocket:', s.pocket.map(f => f.title + (f.golden ? '*' : '')).join(', '), '| pet has treats?', 'treats' in s.pet);
    await ctx.close();
  }
  // 2) Full flow on a fresh game
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
  await page.goto('http://localhost:4173/?debug'); await page.waitForTimeout(500);
  const g = (f) => page.evaluate(f);
  const clear = async () => { for (let i = 0; i < 25 && await g(() => window.goalie.busy); i++) { await page.touchscreen.tap(200, 400); await page.waitForTimeout(150); } };
  await clear();
  const v = await g(() => window.goalie.view);
  const openGoals = async () => { await page.touchscreen.tap(30, (v.VH - 10) * v.SCALE); await page.waitForTimeout(400); };
  await openGoals();
  // tick off "5 armhävningar" and "Läs 3 sidor" (regular goals, not the bonus)
  await page.tap('li.goal >> nth=0 >> .check'); await page.waitForTimeout(150);
  await page.tap('li.goal >> nth=1 >> .check'); await page.waitForTimeout(150);
  console.log('kickers in list:', await page.locator('li.goal .kicker').count(), '| meta:', await page.locator('.meta').first().textContent());
  // undo the second (still in pocket) -> allowed
  await page.tap('li.goal >> nth=1 >> .check'); await page.waitForTimeout(150);
  console.log('pocket after undo:', (await g(() => window.goalie.save.pocket)).map(f => f.title));
  await page.tap('[data-act=close]'); await page.waitForTimeout(300);
  await clear(); // hatch messages etc.
  await page.waitForTimeout(3600); await clear();
  // move pet away; stand next to bowl facing it; use it
  await g(() => { const { player, pet } = window.goalie; Object.assign(pet, { tx: 12, ty: 10, x: 192, y: 160 }); Object.assign(player, { tx: 4, ty: 5, x: 64, y: 80, dir: 'left' }); });
  await page.keyboard.press('z'); await page.waitForTimeout(300);
  const msg = await g(() => window.goalie.busy);
  await page.screenshot({ path: SP + '/p-bowl.png' });
  await clear();
  for (let i = 0; i < 60 && await g(() => window.goalie.save.bowlFull); i++) await page.waitForTimeout(250);
  await clear();
  const s = await g(() => window.goalie.save);
  console.log('after feeding: pocket', s.pocket.length, 'bowlFull', s.bowlFull, 'hunger', Math.round(s.pet.hunger));
  await openGoals();
  console.log('visible goals:', await page.locator('li.goal .title').allTextContents(), '| eaten:', await page.locator('.eaten').textContent().catch(() => null));
  await page.screenshot({ path: SP + '/p-goals.png' });
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

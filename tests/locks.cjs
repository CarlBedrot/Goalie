// Worlds open with boss badges: the frost cave needs Sandmärket, the cloud forest needs Frostmärket.
const { chromium, devices } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch(); const errors = [];
  const open = async (badges) => {
    const ctx = await b.newContext({ ...devices['iPhone 13'] });
    await ctx.clock.install({ time: new Date('2026-06-10T14:00:00') });
    const now = new Date('2026-06-10T14:00:00').getTime();
    await ctx.addInitScript(([now, badges]) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
      localStorage.setItem('goalie.save.v1', JSON.stringify({ v: 1, pet: { name: 'Pip', stage: 'child', form: null, xp: 200, hunger: 80, joy: 60, points: { body: 1, mind: 1, heart: 1, home: 0 }, bornAt: now },
        goals: [], done: {}, pocket: [], streak: { count: 0, last: null }, lastTick: now, lastOpenDay: '2026-06-10', bowlFull: false, seenIntro: true, seenDesert: true, seenFrost: true, sound: false, music: false, badges })); }, [now, badges]);
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
    await page.goto('http://localhost:4173/?debug'); await ctx.clock.runFor(400);
    const g = (f, a) => page.evaluate(f, a);
    const clear = async () => { for (let i = 0; i < 20 && await g(() => window.goalie.busy); i++) { await page.touchscreen.tap(200, 300); await ctx.clock.runFor(250); } };
    await clear();
    const walk = async (zone, x, y, key) => {
      await g(([z, x, y]) => { window.goalie.enterZone(z); window.goalie.player.place(x, y); }, [zone, x, y]); await ctx.clock.runFor(2600); await clear();
      await g(([x, y]) => window.goalie.player.place(x, y), [x, y]);
      await page.keyboard.down(key); await ctx.clock.runFor(700); await page.keyboard.up(key); await ctx.clock.runFor(1200);
      const z = await g(() => window.goalie.zone), msg = await g(() => window.goalie.busy);
      await page.screenshot({ path: SP + `/l-${zone}-${badges.length}.png` });
      await clear();
      return z;
    };
    return { ctx, page, g, walk };
  };
  {
    const t = await open([]);
    const toFrost = await t.walk('desert', 11, 2, 'ArrowUp');
    console.log('no badges: desert north exit ->', toFrost);
    if (toFrost !== 'desert') errors.push('frost cave was open without Sandmärket');
    await t.page.keyboard.press('Shift'); await t.ctx.clock.runFor(400);
    const locks = await t.page.locator('.worldmap small:has-text("Kräver")').allTextContents();
    console.log('world map locks:', locks.join(' | '));
    if (locks.length !== 2) errors.push('world map does not show both locks');
    await t.ctx.close();
  }
  {
    const t = await open(['desert']);
    const toFrost = await t.walk('desert', 11, 2, 'ArrowUp');
    const toForest = await t.walk('frost', 2, 10, 'ArrowLeft');
    console.log('Sandmärket: desert ->', toFrost, '| frost west exit ->', toForest);
    if (toFrost !== 'frost') errors.push('Sandmärket did not open the frost cave');
    if (toForest !== 'frost') errors.push('cloud forest was open without Frostmärket');
    await t.ctx.close();
  }
  {
    const t = await open(['desert', 'frost']);
    const toForest = await t.walk('frost', 2, 10, 'ArrowLeft');
    console.log('both badges: frost west exit ->', toForest);
    if (toForest !== 'forest') errors.push('Frostmärket did not open the cloud forest');
    await t.ctx.close();
  }
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

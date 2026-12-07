// The camera keeps the map's top and bottom rows out from under the HUD and the MÅL/STATUS buttons,
// and the view is zoomed out to at least 160 game pixels on the short side.
const { chromium, devices } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch(); const errors = [];
  for (const dev of ['iPhone 13', 'iPhone SE', 'Pixel 7']) {
    const ctx = await b.newContext({ ...devices[dev] });
    await ctx.clock.install({ time: new Date('2026-06-10T14:00:00') });
    const now = new Date('2026-06-10T14:00:00').getTime();
    await ctx.addInitScript((now) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
      localStorage.setItem('goalie.save.v1', JSON.stringify({ v: 1, pet: { name: 'Pip', stage: 'child', form: null, xp: 200, hunger: 80, joy: 60, points: { body: 1, mind: 1, heart: 1, home: 0 }, bornAt: now },
        goals: [], done: {}, pocket: [], streak: { count: 0, last: null }, lastTick: now, lastOpenDay: '2026-06-10', bowlFull: false, seenIntro: true, seenDesert: true, sound: false, music: false, badges: [] })); }, now);
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
    await page.goto('http://localhost:4173/?debug'); await ctx.clock.runFor(400);
    const g = (f, a) => page.evaluate(f, a);
    const clear = async () => { for (let i = 0; i < 20 && await g(() => window.goalie.busy); i++) { await page.touchscreen.tap(200, 300); await ctx.clock.runFor(250); } };
    await clear();
    await g(() => window.goalie.enterZone('desert')); await ctx.clock.runFor(2600); await clear();
    for (const [x, y, where] of [[11, 1, 'top'], [12, 18, 'bottom']]) {
      await g(([x, y]) => { window.goalie.player.place(x, y); window.goalie.pet.place(x + 1, y); }, [x, y]); await ctx.clock.runFor(300);
      const v = await g(() => window.goalie.view);
      const top = y * 16 - v.cy, bottom = top + 16;
      const short = Math.min(v.VW, v.VH);
      console.log(dev, where, `view ${v.VW}x${v.VH} scale ${v.SCALE.toFixed(2)} player y ${top}..${bottom}`);
      if (short < 160) errors.push(`${dev}: short side ${short} < 160`);
      if (top < v.SAFE_TOP + 11) errors.push(`${dev}: player at ${where} under the HUD (${top})`);
      if (bottom > v.VH - v.SAFE_BOTTOM - 21) errors.push(`${dev}: player at ${where} under the buttons (${bottom})`);
      if (dev === 'iPhone 13') await page.screenshot({ path: SP + `/view-${where}.png` });
    }
    await ctx.close();
  }
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

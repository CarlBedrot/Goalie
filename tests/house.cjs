// The house: the garden door leads in, the bed gives joy at night, the bookshelf teaches, the egg stays in the garden.
const { chromium, devices } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch(); const errors = [];
  const open = async (stage, when) => {
    const ctx = await b.newContext({ ...devices['iPhone 13'] });
    await ctx.clock.install({ time: new Date(when) });
    const now = new Date(when).getTime();
    await ctx.addInitScript(([now, stage]) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
      localStorage.setItem('goalie.save.v1', JSON.stringify({ v: 1, pet: { name: 'Pip', stage, form: null, xp: stage === 'egg' ? 0 : 200, hunger: 80, joy: 50, points: { body: 1, mind: 1, heart: 1, home: 0 }, bornAt: now },
        goals: [], done: {}, pocket: [], streak: { count: 0, last: null }, lastTick: now, lastOpenDay: new Date(now).toISOString().slice(0, 10), bowlFull: false, seenIntro: true, sound: false, music: false })); }, [now, stage]);
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
    await page.goto('http://localhost:4173/?debug'); await ctx.clock.runFor(400);
    const g = (f) => page.evaluate(f);
    const clear = async () => { for (let i = 0; i < 25 && await g(() => window.goalie.busy); i++) { await page.touchscreen.tap(200, 300); await ctx.clock.runFor(250); } };
    await clear();
    return { ctx, page, g, clear };
  };
  // Egg: may go in, stays put in the garden.
  {
    const { ctx, page, g, clear } = await open('egg', '2026-06-10T14:00:00');
    const eggAt = await g(() => [window.goalie.pet.tx, window.goalie.pet.ty]);
    await page.keyboard.down('ArrowUp'); await ctx.clock.runFor(400); await page.keyboard.up('ArrowUp'); await ctx.clock.runFor(1500);
    const zone = await g(() => window.goalie.zone);
    await clear();
    await page.keyboard.down('ArrowDown'); await ctx.clock.runFor(800); await page.keyboard.up('ArrowDown'); await ctx.clock.runFor(1500);
    const back = await g(() => window.goalie.zone), eggNow = await g(() => [window.goalie.pet.tx, window.goalie.pet.ty]);
    console.log('egg: entered', zone, '| back in', back, '| egg at', eggAt, '->', eggNow);
    if (zone !== 'house' || back !== 'garden' || eggAt.join() !== eggNow.join()) errors.push('egg house visit wrong');
    await ctx.close();
  }
  // Grown pet at night: follows inside, bed gives joy, bookshelf explains a question.
  const { ctx, page, g, clear } = await open('child', '2026-06-10T23:00:00');
  await page.keyboard.down('ArrowUp'); await ctx.clock.runFor(400); await page.keyboard.up('ArrowUp'); await ctx.clock.runFor(1500);
  const zone = await g(() => window.goalie.zone), banner = await g(() => window.goalie.banner);
  await clear(); await ctx.clock.runFor(500);
  await page.screenshot({ path: SP + '/h-house.png' });
  const joy0 = await g(() => window.goalie.save.pet.joy);
  await g(() => { window.goalie.player.place(8, 2); window.goalie.player.dir = 'up'; window.goalie.pet.place(7, 2); });
  await page.keyboard.press('z'); await ctx.clock.runFor(600);
  const joy1 = await g(() => window.goalie.save.pet.joy);
  await clear();
  await g(() => { window.goalie.player.place(1, 2); window.goalie.player.dir = 'up'; });
  await page.keyboard.press('z'); await ctx.clock.runFor(1500);
  await page.screenshot({ path: SP + '/h-book.png' });
  await clear();
  console.log('house:', zone, '| banner:', banner, '| joy', Math.round(joy0), '->', Math.round(joy1));
  if (zone !== 'house' || banner !== 'Ditt hus' || joy1 - joy0 < 9) errors.push('house or bed wrong');
  await g(() => { window.goalie.player.place(4, 5); });
  await page.keyboard.down('ArrowDown'); await ctx.clock.runFor(400); await page.keyboard.up('ArrowDown'); await ctx.clock.runFor(1500);
  const out = await g(() => window.goalie.zone), pos = await g(() => [window.goalie.player.tx, window.goalie.player.ty]);
  console.log('out to:', out, 'at', pos);
  if (out !== 'garden' || pos.join() !== '8,5') errors.push('did not come out below the door');
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

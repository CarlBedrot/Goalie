// Walking between worlds: fade out/in, the world's name on a sign, the pet follows, eggs can't leave.
const { chromium, devices } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch(); const errors = [];
  const run = async (stage) => {
    const ctx = await b.newContext({ ...devices['iPhone 13'] });
    await ctx.clock.install({ time: new Date('2026-06-10T14:00:00') });
    const now = new Date('2026-06-10T14:00:00').getTime();
    await ctx.addInitScript(([now, stage]) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
      localStorage.setItem('goalie.save.v1', JSON.stringify({ v: 1, pet: { name: 'Pip', stage, form: null, xp: stage === 'egg' ? 0 : 200, hunger: 80, joy: 60, points: { body: 1, mind: 1, heart: 1, home: 0 }, bornAt: now },
        goals: [], done: {}, pocket: [], streak: { count: 0, last: null }, lastTick: now, lastOpenDay: '2026-06-10', bowlFull: false, seenIntro: true, seenDesert: true, sound: false, music: false })); }, [now, stage]);
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
    await page.goto('http://localhost:4173/?debug'); await ctx.clock.runFor(400);
    return { ctx, page, g: (f) => page.evaluate(f) };
  };
  {
    const { ctx, page, g } = await run('egg');
    await g(() => window.goalie.player.place(17, 7));
    await page.keyboard.down('ArrowRight'); await ctx.clock.runFor(1200); await page.keyboard.up('ArrowRight'); await ctx.clock.runFor(500);
    const zone = await g(() => window.goalie.zone);
    console.log('egg stays in:', zone);
    if (zone !== 'garden') errors.push('egg left the garden');
    await ctx.close();
  }
  const { ctx, page, g } = await run('child');
  await g(() => window.goalie.player.place(17, 7));
  await page.keyboard.down('ArrowRight'); await ctx.clock.runFor(300); await page.keyboard.up('ArrowRight');
  let sawFade = false;
  for (let i = 0; i < 20; i++) { await ctx.clock.runFor(50); if (await g(() => !!window.goalie.travel)) sawFade = true; }
  await ctx.clock.runFor(400);
  const zone = await g(() => window.goalie.zone), banner = await g(() => window.goalie.banner);
  await page.screenshot({ path: SP + '/z-banner.png' });
  const pet = await g(() => [window.goalie.pet.tx, window.goalie.pet.ty]), pl = await g(() => [window.goalie.player.tx, window.goalie.player.ty]);
  console.log('fade seen:', sawFade, '| zone:', zone, '| banner:', banner, '| player', pl, 'pet', pet);
  if (!sawFade || zone !== 'desert' || banner !== 'Solsandsöknen') errors.push('travel to desert failed');
  await ctx.clock.runFor(3000);
  await page.keyboard.down('ArrowLeft'); await ctx.clock.runFor(800); await page.keyboard.up('ArrowLeft'); await ctx.clock.runFor(1500);
  const back = await g(() => window.goalie.zone);
  console.log('back in:', back, '| banner:', await g(() => window.goalie.banner));
  if (back !== 'garden') errors.push('travel back failed');
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

// Signposts next to every exit name the world behind it, and say which badge opens it when it is locked.
const { chromium, devices } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch(); const errors = [];
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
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
  // Read each sign by standing below it and facing up; capture the message from the text box by reading the queue state.
  const read = async (zone, sx, sy) => {
    await g(([z]) => { if (window.goalie.zone !== z) window.goalie.enterZone(z); }, [zone]); await ctx.clock.runFor(2600); await clear();
    await g(([x, y]) => { window.goalie.player.place(x, y + 1); window.goalie.player.dir = 'up'; window.goalie.pet.place(x + 1, y + 1); }, [sx, sy]);
    await page.keyboard.press('z'); await ctx.clock.runFor(2500);
    const text = await g(() => window.goalie.boxText);
    await page.screenshot({ path: SP + `/s-${zone}-${sx}.png` });
    await clear();
    return text;
  };
  const cases = [
    ['garden', 18, 6, /SOLSANDSÖKNEN, ÖSTERUT/],
    ['desert', 1, 6, /HEMTRÄDGÅRDEN, VÄSTERUT/],
    ['desert', 10, 1, /FROSTGROTTAN, NORRUT\. VÄGEN ÄR BLOCKERAD/],
  ];
  for (const [zone, x, y, re] of cases) {
    const text = await read(zone, x, y);
    console.log(`${zone} sign:`, text);
    if (!re.test(text || '')) errors.push(`${zone} sign at ${x},${y} said: ${text}`);
  }
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

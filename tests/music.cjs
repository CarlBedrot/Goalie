// Music follows the world: garden -> desert -> battle -> desert -> garden, and notes and drums are actually scheduled.
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const now = Date.now();
  await ctx.addInitScript((now) => {
    window.__osc = 0; window.__noise = 0;
    const o = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { window.__osc++; return o.call(this); };
    const n = AudioContext.prototype.createBufferSource; AudioContext.prototype.createBufferSource = function () { window.__noise++; return n.call(this); };
    if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
    localStorage.setItem('goalie.save.v1', JSON.stringify({ v: 1, pet: { name: 'Pip', stage: 'child', form: null, xp: 200, hunger: 80, joy: 60, points: { body: 1, mind: 1, heart: 1, home: 0 }, bornAt: now },
      goals: [], done: {}, pocket: [], streak: { count: 0, last: null }, lastTick: now, lastOpenDay: 'x', bowlFull: false, seenIntro: true, seenDesert: true, sound: true, music: true })); }, now);
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
  await page.goto('http://localhost:4173/?debug'); await page.waitForTimeout(400);
  const g = (f) => page.evaluate(f);
  for (let i = 0; i < 20 && await g(() => window.goalie.busy); i++) { await page.touchscreen.tap(200, 300); await page.waitForTimeout(150); }
  await page.touchscreen.tap(200, 300); await page.waitForTimeout(1500);
  const songs = [await g(() => window.goalie.song)];
  const osc0 = await g(() => window.__osc);
  await g(() => window.goalie.enterZone('desert')); await page.waitForTimeout(1500);
  songs.push(await g(() => window.goalie.song));
  const noiseDesert = await g(() => window.__noise);
  await g(() => { const mo = window.goalie.monsters[0]; mo.m.place(14, 6); mo.wait = 999; window.goalie.player.place(13, 6); window.goalie.player.dir = 'right'; });
  await page.keyboard.press('z'); await page.waitForTimeout(500);
  for (let i = 0; i < 10 && !(await page.isVisible('.battle2')); i++) { await page.keyboard.press('z'); await page.waitForTimeout(300); }
  await page.waitForTimeout(1200);
  songs.push(await g(() => window.goalie.song));
  await page.waitForSelector('.bbox [data-act=flee]', { timeout: 5000 });
  await page.waitForTimeout(500);
  await page.locator('.bbox [data-act=flee]').tap(); await page.waitForTimeout(800);
  songs.push(await g(() => window.goalie.song));
  for (let i = 0; i < 10 && await g(() => window.goalie.busy); i++) { await page.touchscreen.tap(200, 300); await page.waitForTimeout(200); }
  await g(() => window.goalie.enterZone('garden')); await page.waitForTimeout(800);
  songs.push(await g(() => window.goalie.song));
  const osc1 = await g(() => window.__osc);
  console.log('songs:', songs.join(' -> '), '| notes scheduled:', osc1 - osc0, '| drum hits in desert:', noiseDesert);
  const ok = songs.join(',') === 'garden,desert,battle,desert,garden' && osc1 > osc0;
  if (!ok) errors.push('music did not follow the world');
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

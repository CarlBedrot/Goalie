// Updates: STATUS shows the version and says "senaste" when the server has the same build; when a newer build is
// published, an UPPDATERA! button appears in the game and tapping it reloads the page.
const { chromium, devices } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch(); const errors = [];
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const now = Date.now();
  await ctx.addInitScript((now) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
    localStorage.setItem('goalie.save.v1', JSON.stringify({ v: 1, pet: { name: 'Pip', stage: 'child', form: null, xp: 200, hunger: 80, joy: 60, points: { body: 1, mind: 1, heart: 1, home: 0 }, bornAt: now },
      goals: [], done: {}, pocket: [], streak: { count: 0, last: null }, lastTick: now, lastOpenDay: new Date().toISOString().slice(0, 10), bowlFull: false, seenIntro: true, sound: false, music: false })); }, now);
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e)));
  let fakeNewer = false;
  await page.route('**/version.json*', async (route) => {
    if (!fakeNewer) return route.continue();
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ id: 'newer-build', sha: 'abc1234', time: new Date().toISOString() }) });
  });
  await page.goto('http://localhost:4173/?debug'); await page.waitForTimeout(500);
  const g = (f) => page.evaluate(f);
  for (let i = 0; i < 20 && await g(() => window.goalie.busy); i++) { await page.touchscreen.tap(200, 300); await page.waitForTimeout(200); }
  // Same build on the server.
  await page.keyboard.press('Shift'); await page.waitForTimeout(400);
  const version = await page.locator('h3:has-text("Version") + p').textContent();
  await page.tap('summary:has-text("Inställningar")'); await page.waitForTimeout(200);
  await page.locator('[data-act=check-update]').scrollIntoViewIfNeeded();
  await page.tap('[data-act=check-update]'); await page.waitForTimeout(800);
  const note = await page.locator('[data-act=check-update] + .hint').textContent();
  console.log('status:', version.trim(), '|', note.trim());
  if (!/senaste/.test(note)) errors.push('same build was not reported as the latest');
  await page.tap('[data-act=close]'); await page.waitForTimeout(400);
  // A newer build is published.
  fakeNewer = true;
  await g(() => window.goalie.lookForUpdate()); await page.waitForTimeout(400);
  const ready = await g(() => window.goalie.updateReady);
  await page.screenshot({ path: SP + '/u-button.png' });
  const btn = await g(() => window.goalie.view.buttons.update);
  const scale = await g(() => window.goalie.view.SCALE);
  console.log('newer build -> button shown:', ready, JSON.stringify(btn));
  if (!ready) errors.push('newer build did not show the update button');
  const reloaded = page.waitForEvent('load', { timeout: 8000 }).then(() => true, () => false);
  await page.touchscreen.tap((btn.x + btn.w / 2) * scale, (btn.y + btn.h / 2) * scale);
  for (let i = 0; i < 8; i++) { await page.waitForTimeout(300); await page.touchscreen.tap(200, 400).catch(() => {}); }
  const didReload = await reloaded;
  console.log('tapping UPPDATERA! reloaded the page:', didReload);
  if (!didReload) errors.push('update button did not reload');
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

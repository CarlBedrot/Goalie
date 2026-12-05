const { chromium, devices } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
(async () => {
  const b = await chromium.launch(); const errors = [];
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const now = Date.now();
  await ctx.addInitScript((now) => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1');
    localStorage.setItem('goalie.save.v1', JSON.stringify({ v: 1, pet: { name: 'Pip', stage: 'child', form: null, xp: 300, hunger: 80, joy: 60, points: { body: 2, mind: 9, heart: 1, home: 0 }, bornAt: now },
      goals: [], done: {}, pocket: [], streak: { count: 0, last: null }, lastTick: now, lastOpenDay: 'x', bowlFull: false, seenIntro: true, seenDesert: true, sound: false, music: false, hats: ['cap'], hat: 'cap' })); }, now);
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e))); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto('http://localhost:4173/?debug'); await page.waitForTimeout(500);
  const g = (f, a) => page.evaluate(f, a);
  for (let i = 0; i < 30 && await g(() => window.goalie.busy); i++) { await page.touchscreen.tap(200, 300); await page.waitForTimeout(200); }
  await g(() => window.goalie.enterZone('desert')); await page.waitForTimeout(200);
  await g(() => { const mo = window.goalie.monsters[2]; mo.m.place(14, 6); mo.wait = 999; window.goalie.player.place(13, 6); window.goalie.player.dir = 'right'; });
  await page.keyboard.press('z'); await page.waitForTimeout(500);
  for (let i = 0; i < 10 && !(await page.isVisible('.battle2')); i++) { await page.keyboard.press('z'); await page.waitForTimeout(300); }
  await page.waitForTimeout(500);
  await page.screenshot({ path: SP + '/b-intro.png' });
  await page.waitForSelector('.bbox .answer', { timeout: 5000 });
  await page.screenshot({ path: SP + '/b-question.png' });
  let rounds = 0, label = '';
  const msgs = [];
  let winMsg = '';
  while (rounds++ < 12) {
    await page.waitForSelector('.bbox .answer', { timeout: 5000 });
    const q = await page.locator('.bmsg.q').textContent();
    const right = await g((q) => window.goalie.questions.find(x => x.q === q).a[0], q);
    const texts = await page.locator('.bbox .answer').allTextContents();
    const pick = rounds === 2 ? texts.findIndex(t => t !== right) : texts.indexOf(right);
    if (rounds === 3) await page.waitForTimeout(8600); // too slow for a critical hit
    await page.locator('.bbox .answer').nth(pick).tap();
    await page.waitForTimeout(1200);
    msgs.push((await page.locator('.bmsg').first().textContent()).trim());
    if (rounds === 1) await page.screenshot({ path: SP + '/b-attack.png' });
    if (rounds === 2) await page.screenshot({ path: SP + '/b-hurt.png' });
    await page.waitForSelector('.bbox .primary:not([disabled])', { timeout: 6000 });
    label = await page.locator('.bbox .primary').textContent();
    if (!/Nästa/.test(label)) { await page.waitForTimeout(2500); await page.screenshot({ path: SP + '/b-won.png' }); winMsg = await page.locator('.bmsg').first().textContent(); await page.locator('.bbox .primary').tap(); break; }
    await page.locator('.bbox .primary').tap(); await page.waitForTimeout(250);
  }
  console.log('rounds', rounds, 'ended with', label);
  console.log('messages:', JSON.stringify(msgs));
  if (!/använder .*Kritisk träff/.test(msgs[0])) errors.push('fast right answer was not a named critical hit');
  if (!/Taggis använder TAGGREGN/.test(msgs[1])) errors.push('wrong answer did not show the monster attack');
  if (/Kritisk/.test(msgs[2])) errors.push('slow answer still gave a critical hit');
  console.log('end message:', winMsg);
  if (!/vann! .* fick \d+ XP/.test(winMsg)) errors.push('win message without XP');
  await page.waitForTimeout(500);
  const s = await g(() => window.goalie.save);
  console.log('know', JSON.stringify(s.know), 'menu hidden', await page.isHidden('#menu'));
  console.log('errors', JSON.stringify(errors));
  await b.close();
})();

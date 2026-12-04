const { chromium, devices } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto('http://localhost:4173/?debug'); await page.waitForTimeout(600);
  await page.screenshot({ path: SP + '/t1-intro.png' });
  const g = (expr) => page.evaluate(expr);
  const view = await g(() => window.goalie.view);
  console.log('view', JSON.stringify(view));
  const tapWorld = async (tx, ty) => {
    const v = await g(() => window.goalie.view);
    await page.touchscreen.tap((tx * 16 + 8 - v.cx) * v.SCALE, (ty * 16 + 8 - v.cy) * v.SCALE);
  };
  const clear = async () => { for (let i = 0; i < 25 && await g(() => window.goalie.busy); i++) { await page.touchscreen.tap(200, 400); await page.waitForTimeout(150); } };
  await clear();
  await page.screenshot({ path: SP + '/t2-garden.png' });
  // Walk left first so the bowl is on screen, then tap it.
  await tapWorld(5, 4);
  await page.waitForTimeout(1200);
  console.log('after walk tap, player at', JSON.stringify(await g(() => [window.goalie.player.tx, window.goalie.player.ty])), JSON.stringify(await g(() => window.goalie.view)));
  await tapWorld(3, 5);
  for (let i = 0; i < 30 && !(await g(() => window.goalie.busy)); i++) await page.waitForTimeout(150);
  const p = await g(() => [window.goalie.player.tx, window.goalie.player.ty, window.goalie.player.dir]);
  console.log('after tapping bowl, player at', JSON.stringify(p), 'busy', await g(() => window.goalie.busy));
  await page.screenshot({ path: SP + '/t3-bowl.png' });
  await clear();
  // Tap MÅL button (bottom-left) and complete a goal.
  const v = await g(() => window.goalie.view);
  await page.touchscreen.tap(30, (v.VH - 10) * v.SCALE);
  await page.waitForTimeout(400);
  console.log('menu open', await page.isVisible('#menu .panel'));
  await page.tap('.goal [data-act=toggle]'); await page.waitForTimeout(200);
  await page.tap('[data-act=close]'); await page.waitForTimeout(300);
  for (let i = 0; i < 6; i++) { await page.touchscreen.tap(200, 400); await page.waitForTimeout(250); }
  await page.waitForTimeout(3500);
  await clear();
  console.log('stage', await g(() => window.goalie.save.pet.stage), 'treats', await g(() => window.goalie.save.pet.treats));
  // Tap the bowl again -> fill it; pet should eat.
  await tapWorld(3, 5);
  for (let i = 0; i < 30 && !(await g(() => window.goalie.busy)); i++) await page.waitForTimeout(150);
  await clear();
  for (let i = 0; i < 30 && await g(() => window.goalie.save.bowlFull); i++) await page.waitForTimeout(300);
  await page.waitForTimeout(300);
  await page.screenshot({ path: SP + '/t4-eat.png' });
  console.log('bowlFull', await g(() => window.goalie.save.bowlFull), 'hunger', (await g(() => window.goalie.save.pet.hunger)).toFixed(0));
  await clear();
  // Tap the pet -> walk over and pat.
  const pp = await g(() => [window.goalie.pet.tx, window.goalie.pet.ty]);
  await tapWorld(pp[0], pp[1]);
  for (let i = 0; i < 40 && !(await g(() => window.goalie.busy)); i++) await page.waitForTimeout(150);
  await page.screenshot({ path: SP + '/t5-pat.png' });
  console.log('pat busy', await g(() => window.goalie.busy));
  console.log('errors', JSON.stringify(errors));
  // Desktop / landscape look
  const d = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await d.goto('http://localhost:4173/?debug'); await d.waitForTimeout(500);
  for (let i = 0; i < 10; i++) { await d.keyboard.press('z'); await d.waitForTimeout(150); }
  await d.screenshot({ path: SP + '/t6-desktop.png' });
  console.log('desktop view', JSON.stringify(await d.evaluate(() => window.goalie.view)));
  await browser.close();
})();

const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 15 landscape'] });
  const p = await ctx.newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://localhost:5173/?q=1&autoplay&god');
  await p.waitForTimeout(600);
  const vp = p.viewportSize();
  await p.touchscreen.tap(vp.width / 2, vp.height / 2);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: 'shots/iphone-hint.png' });
  await p.touchscreen.tap(vp.width - 40, 90); // pause button
  await p.waitForTimeout(400);
  await p.touchscreen.tap(vp.width / 2, (await p.locator('#btnShake').boundingBox()).y + 10);
  await p.waitForTimeout(200);
  await p.screenshot({ path: 'shots/iphone-pause.png' });
  console.log(await p.evaluate(() => ({ st: window.__cv.state, set: window.__cv.game.settings })), logs);
  await b.close();
})();

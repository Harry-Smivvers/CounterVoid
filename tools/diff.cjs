const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['iPhone 15 landscape'] })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message));
  await p.goto('http://localhost:5173/?q=0');
  await p.waitForTimeout(800);
  const bb = await p.locator('#diff').boundingBox();
  await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await p.waitForTimeout(300);
  const r1 = await p.evaluate(() => ({ st: window.__cv.state, lvl: window.__cv.game.level }));
  await p.touchscreen.tap(200, 100);
  await p.waitForTimeout(300);
  const r2 = await p.evaluate(() => ({ st: window.__cv.state, lives: window.__cv.game.lives }));
  console.log(r1, r2, logs);
  await b.close();
})();

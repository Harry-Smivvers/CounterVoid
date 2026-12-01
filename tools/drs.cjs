// iPhone viewport without quality lock: dynamic resolution must step down under (software) load, no errors.
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['iPhone 15 landscape'] })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://localhost:5173/?autoplay&god');
  await p.waitForTimeout(500);
  await p.evaluate(() => window.__cv.start());
  const prs = [];
  for (let i = 0; i < 5; i++) { await p.waitForTimeout(2500); prs.push(await p.evaluate(() => [window.__cv.game.renderer.getPixelRatio(), window.__cv.game.quality, +window.__cv.fps.toFixed(0)])); }
  console.log(JSON.stringify(prs), logs);
  await b.close();
})();

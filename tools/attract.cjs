const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://localhost:5173/?q=2&noaa');
  await p.waitForTimeout(7000);
  await p.screenshot({ path: 'shots/attract.png' });
  console.log(await p.evaluate(() => ({ st: window.__cv.state, en: window.__cv.game.enemies.length, score: window.__cv.game.score })), logs);
  await b.close();
})();

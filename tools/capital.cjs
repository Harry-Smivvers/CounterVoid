const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://localhost:5173/?q=2&noaa&god');
  await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(500);
  await p.evaluate(() => { const g = window.__cv.game; g.capitalT = 0; });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const g = window.__cv.game; g.capital.position.x = -20; g.caK = 1; g.trauma = 0.2; });
  await p.waitForTimeout(60); console.log('ca-now', await p.evaluate(() => [window.__cv.game.caPass.enabled, window.__cv.game.caK.toFixed(2)]));
  await p.screenshot({ path: 'shots/capital.png' });
  console.log(await p.evaluate(() => ({ ca: window.__cv.game.caPass.enabled, k: window.__cv.game.caK, shake: window.__cv.game.settings.shake, q: window.__cv.game.quality })), logs);
  await b.close();
})();

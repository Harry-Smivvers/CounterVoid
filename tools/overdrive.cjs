const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://localhost:5173/?q=2&noaa&god');
  await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(800);
  await p.evaluate(() => { const g = window.__cv.game; g.od = 0.99; g.spawnGems(g.px - 3, g.py, 3); });
  await p.keyboard.down('Space');
  await p.waitForTimeout(2500);
  await p.screenshot({ path: 'shots/overdrive.png' });
  const r = await p.evaluate(() => ({ odT: +window.__cv.game.odT.toFixed(2), od: window.__cv.game.od, pierceShots: Array.from(window.__cv.game.pShots.kind.slice(0, window.__cv.game.pShots.n)).filter((k) => k === 1).length }));
  console.log(r, logs);
  await b.close();
  process.exit(r.odT > 0 && r.pierceShots > 0 ? 0 : 1);
})();

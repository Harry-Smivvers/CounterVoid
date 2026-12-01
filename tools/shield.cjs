const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message));
  await p.goto('http://localhost:5173/?q=2&noaa&god');
  await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(2500);
  await p.evaluate(() => { const g = window.__cv.game; g.shield = true; g.spawns.length = 0; g.waveT = -100;
    ['weapon', 'shield', 'life', 'bomb'].forEach((k, i) => g.dropPowerup(g.bounds.minX + 8 + i * 4, 4, k)); });
  await p.waitForTimeout(800);
  await p.screenshot({ path: 'shots/shield.png' });
  console.log(logs);
  await b.close();
})();

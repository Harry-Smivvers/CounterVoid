const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://localhost:5173/?q=2&noaa&god');
  await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(300);
  await p.evaluate(() => { const g = window.__cv.game; g.spawns.length = 0; g.wave = 3; g.waveCleared = false;
    const e = g.spawnEnemy('gunship', g.bounds.minX - 6, 2, 'hover', [4.5, g.bounds.minX + 6, 30]); e.hp = 3;
    g.spawnEnemy('lancer', g.bounds.minX - 9, -4, 'hover', [5, g.bounds.minX + 4, 30]); });
  await p.waitForTimeout(700); await p.screenshot({ path: 'shots/warn.png' });
  await p.waitForTimeout(3500); await p.screenshot({ path: 'shots/damage.png' });
  console.log(logs);
  await b.close();
})();

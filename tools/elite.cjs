const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://localhost:5173/?q=2&noaa&god');
  await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(300);
  await p.evaluate(() => { const g = window.__cv.game; g.spawns.length = 0; g.wave = 9; g.waveCleared = false; g.waveT = -100;
    const orig = Math.random; Math.random = () => 0.1;
    for (let i = 0; i < 3; i++) g.spawnEnemy('dart', g.bounds.minX + 4 + i * 3, 2 - i * 2, 'line', [1.5]);
    g.spawnEnemy('spinner', g.bounds.minX + 12, -3, 'hover', [3, g.bounds.minX + 12, 30]);
    Math.random = orig; });
  await p.waitForTimeout(800);
  await p.screenshot({ path: 'shots/elite.png' });
  console.log(await p.evaluate(() => window.__cv.game.enemies.map((e) => [e.kind, e.armor, e.hp])), logs);
  await b.close();
})();

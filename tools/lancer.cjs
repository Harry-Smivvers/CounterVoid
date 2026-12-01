const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message));
  await p.goto('http://localhost:5173/?q=2&noaa');
  await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(300);
  await p.evaluate(() => { const g = window.__cv.game; g.spawns.length = 0; g.wave = 3; g.waveCleared = false;
    const e = g.spawnEnemy('lancer', g.bounds.minX - 2, 0, 'hover', [5, g.bounds.minX + 5, 12]); e.fireT = 0.3; g.py = 0; });
  for (const [ms, name] of [[1600, 'lancer-tele'], [1200, 'lancer-beam']]) { await p.waitForTimeout(ms); await p.screenshot({ path: `shots/${name}.png` }); }
  console.log(await p.evaluate(() => ({ lives: window.__cv.game.lives, st: window.__cv.game.enemies.map(e => e.beamState) })), logs);
  await b.close();
})();

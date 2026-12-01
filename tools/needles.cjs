const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message));
  await p.goto('http://localhost:5173/?q=2&noaa&god');
  await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(500);
  await p.evaluate(() => { const g = window.__cv.game; g.spawns.length = 0; g.waveT = -100; g.waveCleared = false;
    for (let k = 0; k < 7; k++) g.enemyShot(g.bounds.minX + 6, 3, (k - 3) * 0.15, 9, true);
    for (let k = 0; k < 14; k++) g.enemyShot(g.bounds.minX + 10, -3, (k / 14) * Math.PI * 2, 4); });
  await p.waitForTimeout(600);
  await p.screenshot({ path: 'shots/needles.png' });
  console.log(await p.evaluate(() => [window.__cv.game.needles.count, window.__cv.game.eShots.mesh.count]), logs);
  await b.close();
})();

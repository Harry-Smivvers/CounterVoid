const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message, (e.stack || '').split('\n').slice(0, 4).join(' | ')));
  await p.goto('http://localhost:5173/?god&q=2&noaa&wave=3&pwr=3');
  await p.waitForTimeout(500); await p.keyboard.press('Space');
  await p.waitForFunction(() => !!window.__cv.game.warden, null, { timeout: 40000, polling: 250 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const g = window.__cv.game; g.damageEnemy(g.warden, 9999, g.warden.x, g.warden.y); });
  for (let i = 0; i < 5; i++) { await p.waitForTimeout(600); console.log(JSON.stringify(await p.evaluate(() => { const g = window.__cv.game; return [g.state, +g.time.toFixed(2), +g.freeze.toFixed(3), +g.slowmo.toFixed(2), +g.waveT.toFixed(2), g.gn, g.enemies.length, +window.__cv.fps.toFixed(0)]; }))); }
  await b.close();
})();

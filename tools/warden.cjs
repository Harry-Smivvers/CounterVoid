const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://localhost:5173/?q=2&noaa&god&wave=3&pwr=3');
  await p.waitForTimeout(500); await p.keyboard.press('Space');
  await p.waitForFunction(() => !!window.__cv.game.warden, null, { timeout: 30000, polling: 200 });
  await p.keyboard.down('Space');
  await p.waitForTimeout(5000);
  await p.screenshot({ path: 'shots/warden.png' });
  await p.evaluate(() => { const g = window.__cv.game; g.damageEnemy(g.warden, 9999, g.warden.x, g.warden.y); });
  await p.waitForTimeout(500);
  console.log(await p.evaluate(() => ({ w: !!window.__cv.game.warden, pu: window.__cv.game.powerups.length, bar: document.getElementById('bossbar').classList.contains('hidden'), pips: document.getElementById('pips').children.length })), logs);
  await b.close();
})();

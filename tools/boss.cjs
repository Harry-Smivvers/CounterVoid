const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://localhost:5173/?q=2&noaa&wave=6');
  await p.waitForTimeout(500); await p.keyboard.press('Space');
  await p.waitForFunction(() => window.__cv.game.boss && !window.__cv.game.boss.entering, null, { timeout: 40000, polling: 250 });
  await p.evaluate(() => { const g = window.__cv.game; g.boss.hp = g.boss.maxHp * 0.3; g.boss.beamCd = 0.5; });
  await p.waitForTimeout(4200); await p.screenshot({ path: 'shots/boss-beam.png' });
  await p.evaluate(() => { const g = window.__cv.game; g.lives = 1; g.invuln = 0; g.respawn = 0; g.hitPlayer(); }); await p.waitForTimeout(1800); await p.screenshot({ path: 'shots/death.png' });
  await p.waitForFunction(() => window.__cv.state === 'gameover', null, { timeout: 30000, polling: 250 });
  await p.waitForTimeout(500); await p.screenshot({ path: 'shots/gameover.png' });
  for (let i = 0; i < 3 && (await p.evaluate(() => document.querySelector('#goName:not(.hidden)') !== null)); i++) await p.keyboard.press('Enter'); for (let i = 0; i < 4 && (await p.evaluate(() => document.activeElement.id)) !== 'btnMenu'; i++) await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  console.log(await p.evaluate(() => window.__cv.state), logs);
  await b.close();
})();

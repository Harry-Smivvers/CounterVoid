const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://localhost:5173/?q=0&pwr=3');
  await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(2500);
  await p.evaluate(() => { const g = window.__cv.game; g.invuln = 0; g.hitPlayer(); });
  await p.waitForTimeout(2500);
  const r = await p.evaluate(() => ({ lives: window.__cv.game.lives, pwr: window.__cv.game.weapon, pu: window.__cv.game.powerups.map((x) => x.kind) }));
  await p.keyboard.press('KeyM');
  await p.waitForTimeout(200);
  console.log(r, await p.evaluate(() => window.__cv.game.audio.muted), logs);
  await b.close();
  process.exit(r.pu.includes('weapon') ? 0 : 1);
})();

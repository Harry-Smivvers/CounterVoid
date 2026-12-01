const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://localhost:5173/?q=0&wave=4');
  await p.waitForTimeout(700); await p.keyboard.press('Space'); await p.waitForTimeout(2500);
  await p.evaluate(() => { const g = window.__cv.game; g.lives = 1; g.invuln = 0; g.respawn = 0; g.hitPlayer(); });
  await p.waitForFunction(() => window.__cv.state === 'gameover', null, { timeout: 30000, polling: 250 });
  await p.waitForTimeout(200);
  for (let i = 0; i < 3 && (await p.evaluate(() => document.querySelector('#goName:not(.hidden)') !== null)); i++) await p.keyboard.press('Enter');
  await p.screenshot({ path: 'shots/continue.png' });
  await p.click('#btnContinue');
  await p.waitForTimeout(2500);
  console.log(await p.evaluate(() => ({ st: window.__cv.state, wave: window.__cv.game.wave, score: window.__cv.game.score, pwr: window.__cv.game.weapon, cont: window.__cv.game.continues, splash: !!document.getElementById('splash') })), logs);
  await b.close();
})();

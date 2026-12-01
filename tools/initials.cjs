const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://localhost:5173/?q=0');
  await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(500);
  await p.evaluate(() => { const g = window.__cv.game; g.score = 12345; g.lives = 1; g.invuln = 0; g.hitPlayer(); });
  await p.waitForFunction(() => window.__cv.state === 'gameover', null, { timeout: 30000, polling: 250 });
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'shots/initials.png' });
  await p.keyboard.press('KeyC'); await p.keyboard.press('KeyV'); await p.keyboard.press('ArrowUp'); await p.keyboard.press('Enter');
  await p.waitForTimeout(200);
  await p.screenshot({ path: 'shots/initials-done.png' });
  const r = await p.evaluate(() => ({ table: JSON.parse(localStorage.getItem('cv_scores')), active: document.activeElement.id }));
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  console.log(JSON.stringify(r), await p.evaluate(() => window.__cv.state), logs);
  await b.close();
})();

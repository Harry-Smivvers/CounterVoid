const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  const logs = [];
  p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  p.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await p.goto((process.env.URL || 'http://localhost:5173/') + '?autoplay&q=2&wave=' + (process.env.WAVE || 3));
  await p.waitForTimeout(800);
  await p.keyboard.press('Space');
  for (let i = 0; i < 40; i++) {
    await p.waitForTimeout(1000);
    if (i === 6) await p.screenshot({ path: 'shots/w3-play.png' });
    const st = await p.evaluate(() => window.__cv.state);
    if (st === 'gameover') { await p.waitForTimeout(600); break; }
  }
  await p.screenshot({ path: 'shots/gameover.png' });
  console.log(await p.evaluate(() => ({ s: window.__cv.state, w: window.__cv.game.wave, score: window.__cv.game.score })), logs);
  await b.close();
})();

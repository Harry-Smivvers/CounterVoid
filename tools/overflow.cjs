const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://localhost:5173/?q=0&god');
  await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const g = window.__cv.game; g.lives = 5; g.bombs = 5; g.shield = true; const s0 = g.score;
    for (const k of ['life', 'bomb', 'shield']) g.collect({ kind: k, m: g.puPool[k][0], x: g.px, y: g.py, t: 0 });
    return { gained: g.score - s0, lives: g.lives, bombs: g.bombs }; });
  console.log(r, logs);
  await b.close();
  process.exit(r.gained >= 7500 && r.lives === 5 ? 0 : 1);
})();

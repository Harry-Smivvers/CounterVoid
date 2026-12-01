// Crystals must fly up to the HUD (never toward the ship) and credit points on arrival.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto('http://localhost:5173/?q=2&noaa&god');
  await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(600);
  const s0 = await p.evaluate(() => { const g = window.__cv.game; g.spawns.length = 0; g.waveT = -100; g.waveCleared = false; g.spawnGems(0, -4, 8); g.spawnGems(-5, 0, 2); return { score: g.score, n: g.gn, y: Array.from(g.gy.slice(0, g.gn)) }; });
  await p.waitForTimeout(250);
  await p.screenshot({ path: 'shots/gems.png' });
  const mid = await p.evaluate(() => { const g = window.__cv.game; return { n: g.gn, y: Array.from(g.gy.slice(0, g.gn)).map((v) => +v.toFixed(1)), py: +g.py.toFixed(1), tgt: [+g.hudTarget.x.toFixed(1), +g.hudTarget.y.toFixed(1)] }; });
  await p.waitForTimeout(2500);
  const end = await p.evaluate(() => ({ n: window.__cv.game.gn, score: window.__cv.game.score }));
  console.log(JSON.stringify({ s0, mid, end }), logs);
  await b.close();
  const ok = s0.n === 2 && end.n === 0 && end.score - s0.score === 100 && mid.y.every((y) => y > -1);
  process.exit(ok ? 0 : 1);
})();

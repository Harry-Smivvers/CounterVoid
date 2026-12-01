// Soak test: long autoplay run, watch entity counts / heap / errors.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto((process.env.URL || 'http://localhost:5173/') + '?q=0&autoplay&god&pwr=4&wave=' + (process.env.WAVE || 1));
  await p.waitForTimeout(500); await p.keyboard.press('Space');
  const secs = parseInt(process.env.SECS || '90', 10);
  for (let t = 0; t < secs; t += 10) {
    await p.waitForTimeout(10000);
    console.log(JSON.stringify(await p.evaluate(() => { const g = window.__cv.game; return { wave: g.wave, boss: !!g.boss, en: g.enemies.length, ps: g.pShots.n, es: g.eShots.n, sp: g.spawns.length, glow: g.glow.n, gems: g.gn, groups: g.groupLeft.size, score: g.score, fps: +g.fps.toFixed(0), heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null }; })));
  }
  console.log(logs.length ? logs : 'no errors');
  await b.close();
})();

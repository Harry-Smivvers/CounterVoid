const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  for (const [wave, pwr] of [[5, 4], [6, 5], [12, 5]]) {
    await p.goto(`http://localhost:5173/?q=2&noaa&god&autoplay&wave=${wave}&pwr=${pwr}`);
    await p.waitForTimeout(400); await p.keyboard.press('Space');
    let worst = { calls: 0 };
    for (let i = 0; i < 12; i++) {
      await p.waitForTimeout(700);
      const r = await p.evaluate(() => { const g = window.__cv.game; const info = g.renderer.info.render; return { calls: info.calls, tris: info.triangles, upd: +window.__cv.updateMs.toFixed(2), en: g.enemies.length, es: g.eShots.n, boss: !!g.boss, progs: g.renderer.info.programs.length, geos: g.renderer.info.memory.geometries }; });
      if (r.calls > worst.calls) worst = r;
    }
    console.log(`wave ${wave}`, JSON.stringify(worst));
  }
  await b.close();
})();

const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  await p.goto('http://localhost:5173/?god&q=2&noaa&wave=3&pwr=3');
  await p.waitForTimeout(500); await p.keyboard.press('Space');
  await p.waitForFunction(() => !!window.__cv.game.warden, null, { timeout: 40000, polling: 250 });
  await p.keyboard.down('Space');
  await p.waitForTimeout(3000);
  await p.evaluate(() => { const g = window.__cv.game; g.damageEnemy(g.warden, 9999, g.warden.x, g.warden.y); });
  for (let i = 0; i < 8; i++) {
    await p.waitForTimeout(500);
    await p.screenshot({ path: `shots/flk${i}.png` });
    console.log(i, JSON.stringify(await p.evaluate(() => { const g = window.__cv.game; return { q: g.quality, pr: g.renderer.getPixelRatio(), shield: g.player.shield.visible, od: +g.od.toFixed(2), odT: +g.odT.toFixed(1), ca: g.caPass.enabled, samples: g.composer.renderTarget1.samples, pu: g.powerups.map(x => x.kind) }; })));
  }
  console.log(logs.filter(l => !/GPU stall|vite|HMR/.test(l)).slice(0, 10));
  await b.close();
})();

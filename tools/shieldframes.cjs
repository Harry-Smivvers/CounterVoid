const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await p.goto('http://localhost:5173/?q=2&god' + (process.env.AA === '0' ? '&noaa' : ''));
  await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(1500);
  await p.evaluate(() => { const g = window.__cv.game; g.spawns.length = 0; g.waveT = -100; g.waveCleared = false; g.shield = true; });
  for (let i = 0; i < 4; i++) { await p.waitForTimeout(300); await p.screenshot({ path: `shots/sh${i}.png`, clip: { x: 0, y: 160, width: 640, height: 400 } }); }
  await b.close();
})();

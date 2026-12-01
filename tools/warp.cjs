const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message));
  await p.goto('http://localhost:5173/?q=2&noaa&god&wave=7');
  await p.waitForTimeout(500); await p.keyboard.press('Space');
  for (let i = 0; i < 40 && !(await p.evaluate(() => window.__cv.game.warp > 0.8)); i++) { await p.waitForTimeout(250); if (i % 8 === 0) console.log(await p.evaluate(() => [window.__cv.state, window.__cv.game.wave, +window.__cv.game.waveT.toFixed(1), +window.__cv.game.warp.toFixed(2)])); }
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'shots/warp.png' });
  console.log(await p.evaluate(() => ({ warp: window.__cv.game.warp, fov: window.__cv.game.camera.fov })), logs);
  await b.close();
})();

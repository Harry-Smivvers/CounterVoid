// Camera must not move with the ship's vertical movement (only shake may move it).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await p.goto('http://localhost:5173/?q=0&god');
  await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(800);
  await p.evaluate(() => { const g = window.__cv.game; g.spawns.length = 0; g.waveT = -100; g.waveCleared = false; g.settings.shake = false; });
  const cam = () => p.evaluate(() => { const c = window.__cv.game.camera; return [c.position.y, c.rotation.z]; });
  const a = await cam();
  await p.keyboard.down('ArrowUp'); await p.waitForTimeout(1200);
  const b2 = await cam(); await p.keyboard.up('ArrowUp');
  await p.keyboard.down('ArrowDown'); await p.waitForTimeout(1200);
  const c = await cam(); await p.keyboard.up('ArrowDown');
  const moved = Math.max(Math.abs(b2[0] - a[0]), Math.abs(c[0] - a[0]), Math.abs(b2[1] - a[1]), Math.abs(c[1] - a[1]));
  console.log({ a, b: b2, c, moved });
  await b.close();
  process.exit(moved < 1e-3 ? 0 : 1);
})();

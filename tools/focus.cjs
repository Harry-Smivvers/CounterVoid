const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message));
  await p.goto('http://localhost:5173/?q=2&noaa&god&wave=2');
  await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(2500);
  await p.keyboard.down('ShiftLeft'); await p.keyboard.down('Space'); await p.keyboard.down('ArrowUp');
  await p.waitForTimeout(1500);
  await p.screenshot({ path: 'shots/focus.png' });
  console.log(await p.evaluate(() => ({ focus: window.__cv.game.input.focus, ring: window.__cv.game.player.ring.visible, vy: window.__cv.game.pvy.toFixed(1) })), logs);
  await b.close();
})();

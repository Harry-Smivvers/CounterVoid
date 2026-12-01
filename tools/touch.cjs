// Multitouch test on iPhone 15 landscape: tap to start, hold stick + fire simultaneously.
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 15 landscape'] });
  const p = await ctx.newPage();
  const logs = [];
  p.on('pageerror', (e) => logs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && logs.push(m.text()));
  await p.goto((process.env.URL || 'http://localhost:5173/') + '?q=0&god');
  await p.waitForTimeout(800);
  const vp = p.viewportSize();
  await p.touchscreen.tap(vp.width / 2, vp.height / 2);
  await p.waitForTimeout(500);
  const st = await p.evaluate(() => window.__cv.state);
  const cdp = await ctx.newCDPSession(p);
  const y0 = await p.evaluate(() => window.__cv.game.py);
  const stick = { x: 120, y: vp.height - 100, id: 1 }, fire = { x: vp.width - 80, y: vp.height - 80, id: 2 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick, fire] });
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...stick, y: stick.y - i * 6 }, fire] });
    await p.waitForTimeout(30);
  }
  await p.waitForTimeout(900);
  const r = await p.evaluate(() => ({ py: window.__cv.game.py, shots: window.__cv.game.pShots.n, fireActive: document.getElementById('btnFire').classList.contains('active'), stickActive: document.getElementById('stickBase').classList.contains('active'), scrollY: window.scrollY, scale: window.visualViewport.scale }));
  await p.screenshot({ path: 'shots/touch.png' });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  console.log(JSON.stringify({ stateAfterTap: st, y0, ...r, logs }));
  const ok = st === 'playing' && r.py > y0 + 1 && r.shots > 0;
  console.log(ok ? 'TOUCH OK' : 'TOUCH FAIL');
  await b.close();
  process.exit(ok ? 0 : 1);
})();

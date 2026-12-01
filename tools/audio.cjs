// Audio smoke test: unlock via key, play through a few seconds, check context state & errors.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(m.text()));
  await p.goto('http://localhost:5173/?q=0&god&autoplay&wave=3&pwr=4');
  await p.waitForTimeout(400); await p.keyboard.press('Space');
  await p.waitForTimeout(6000);
  console.log(await p.evaluate(() => ({ ctx: window.__cv.game.audio.ctx && window.__cv.game.audio.ctx.state, t: window.__cv.game.audio.ctx && +window.__cv.game.audio.ctx.currentTime.toFixed(1) })), logs.filter((l) => !/GPU stall/.test(l)));
  await b.close();
})();

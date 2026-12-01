const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message));
  await p.goto('http://localhost:5173/?q=0');
  await p.waitForTimeout(600);
  const r = await p.evaluate(() => window.__cv.game.settings.shake);
  console.log({ shake: r }, logs);
  await b.close();
  process.exit(r === false && !logs.length ? 0 : 1);
})();

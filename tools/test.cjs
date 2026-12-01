// Playwright smoke test: desktop + iPhone 15 landscape. Screenshots, console errors, FPS.
const { chromium, devices } = require('playwright');
const path = require('path');
const URL_ = process.env.URL || 'http://localhost:5173/';
const OUT = process.env.OUT || path.join(__dirname, '../shots');
const PLAY = parseInt(process.env.PLAY || '8000', 10);
require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const iphone = devices['iPhone 15 landscape'] || { ...devices['iPhone 14 Pro Max landscape'] };
  const configs = [
    { name: 'desktop', ctx: { viewport: { width: 1280, height: 720 } } },
    { name: 'iphone15', ctx: { ...iphone } },
    { name: 'ipad', ctx: { ...devices['iPad Pro 11 landscape'] } },
  ];
  let errors = 0;
  for (const c of configs) {
    const ctx = await browser.newContext(c.ctx);
    const page = await ctx.newPage();
    const logs = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
    await page.goto(URL_ + '?autoplay&god' + (process.env.Q ? `&q=${process.env.Q}` : '') + (process.env.WAVE ? `&wave=${process.env.WAVE}` : '') + (process.env.PWR ? `&pwr=${process.env.PWR}` : ''), { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/${c.name}-menu.png` });
    const menuFps = await page.evaluate(() => window.__cv.fps);
    await page.evaluate(() => window.__cv.start());
    const samples = [];
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      await page.waitForTimeout(PLAY / steps);
      samples.push(await page.evaluate(() => window.__cv.fps));
      await page.screenshot({ path: `${OUT}/${c.name}-play${i}.png` });
    }
    const info = await page.evaluate(() => ({ tablet: window.__cv.game.tablet, field: +(window.__cv.game.bounds.maxX - window.__cv.game.bounds.minX).toFixed(1), updMs: +window.__cv.updateMs.toFixed(2), state: window.__cv.state, wave: window.__cv.game.wave, score: window.__cv.game.score, enemies: window.__cv.game.enemies.length, q: window.__cv.game.quality, calls: window.__cv.game.renderer.info.render.calls, tris: window.__cv.game.renderer.info.render.triangles }));
    const errs = logs.filter((l) => !/GPU stall|Automatic fallback|WebGL|swiftshader/i.test(l));
    errors += errs.filter((l) => l.startsWith('error') || l.startsWith('pageerror')).length;
    console.log(JSON.stringify({ cfg: c.name, menuFps: +menuFps.toFixed(1), fps: samples.map((s) => +s.toFixed(1)), ...info, logs: logs.slice(0, 10) }));
    await ctx.close();
  }
  await browser.close();
  console.log(errors ? `FAIL: ${errors} console errors` : 'OK: no console errors');
  process.exit(errors ? 1 : 0);
})();

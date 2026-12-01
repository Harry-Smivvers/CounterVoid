// Every lit mesh in the scene must have finite normals (NaN normals → NaN pixels → bloom smears them into flickering blocks).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const logs = []; p.on('pageerror', (e) => logs.push(e.message));
  await p.goto('http://localhost:5173/?q=0');
  await p.waitForTimeout(800);
  const bad = await p.evaluate(() => {
    const g = window.__cv.game, out = [], seen = new Set();
    const lit = (m) => !m.isMeshBasicMaterial && !m.isShaderMaterial;
    g.scene.traverse((o) => {
      if (!o.isMesh || !o.geometry || seen.has(o.geometry)) return;
      seen.add(o.geometry);
      const n = o.geometry.getAttribute('normal');
      if (!n) return;
      let nan = 0;
      const a = n.array;
      for (let i = 0; i < a.length; i += 3) {
        const l = Math.hypot(a[i], a[i + 1], a[i + 2]);
        if (!Number.isFinite(l) || l < 1e-6) nan++;
      }
      if (nan && lit(Array.isArray(o.material) ? o.material[0] : o.material)) out.push({ name: o.parent && o.parent.type, mat: (Array.isArray(o.material) ? o.material[0] : o.material).type, nan, verts: n.count });
    });
    return out;
  });
  console.log(JSON.stringify(bad), logs);
  await b.close();
  process.exit(bad.length ? 1 : 0);
})();

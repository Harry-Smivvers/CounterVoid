const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const svg = fs.readFileSync(path.join(__dirname, '../public/icon.svg'), 'utf8');
(async () => {
  const b = await chromium.launch();
  for (const s of [180, 192, 512]) {
    const p = await b.newPage({ viewport: { width: s, height: s } });
    await p.setContent(`<html><body style="margin:0">${svg.replace('<svg ', `<svg width="${s}" height="${s}" `)}</body></html>`);
    await p.screenshot({ path: path.join(__dirname, `../public/icon-${s}.png`) });
  }
  await b.close();
})();

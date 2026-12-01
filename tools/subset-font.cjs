// Reduce the typeface JSON to the glyphs needed by the 3D logo.
const fs = require('fs'); const path = require('path');
const src = require('three/examples/fonts/droid/droid_sans_bold.typeface.json');
const keep = new Set('COUNTERVID'.split(''));
const out = { ...src, glyphs: {} };
for (const k of Object.keys(src.glyphs)) if (keep.has(k)) out.glyphs[k] = src.glyphs[k];
fs.mkdirSync(path.join(__dirname, '../src/assets'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '../src/assets/logo-font.json'), JSON.stringify(out));
console.log('glyphs', Object.keys(out.glyphs).join(''));

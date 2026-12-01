// Extruded, glowing 3D "COUNTERVOID" logo for the start menu.
import * as THREE from 'three';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
// Droid Sans Bold (Apache 2.0), subset to logo glyphs via tools/subset-font.cjs
import fontJson from './assets/logo-font.json';
import { COLORS } from './models';

export function buildLogo() {
  const font = new FontLoader().parse(fontJson as any);
  const geo = new TextGeometry('COUNTERVOID', {
    font,
    size: 1.5,
    depth: 0.7,
    curveSegments: 4,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  geo.translate(-(bb.max.x + bb.min.x) / 2, -(bb.max.y + bb.min.y) / 2, -(bb.max.z + bb.min.z) / 2);
  const face = new THREE.MeshStandardMaterial({ color: 0x0a1a20, emissive: new THREE.Color(COLORS.accent), emissiveIntensity: 0.8, metalness: 0.3, roughness: 0.3 });
  const side = new THREE.MeshStandardMaterial({ color: 0x3a4660, metalness: 0.9, roughness: 0.25, flatShading: true });
  // TextGeometry groups: 0 = faces, 1 = sides
  const mesh = new THREE.Mesh(geo, [face, side]);
  const root = new THREE.Group();
  root.add(mesh);
  // underline bar
  const bar = new THREE.Mesh(new THREE.BoxGeometry(bb.max.x - bb.min.x, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: new THREE.Color(COLORS.hostile).multiplyScalar(1.6) }));
  bar.position.set(0, -1.25, 0.2);
  root.add(bar);
  const width = bb.max.x - bb.min.x;
  return { root, mesh, face, bar, width };
}

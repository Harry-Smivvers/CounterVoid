// Ribbon trail: a strip of N segments that streams behind a moving point (one draw call).
import * as THREE from 'three';

export class Trail {
  mesh: THREE.Mesh;
  private pts: THREE.Vector3[] = [];
  private pos: Float32Array;
  private geo: THREE.BufferGeometry;
  constructor(private n: number, color: number, private width = 0.12) {
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 2 * 3);
    const alpha = new Float32Array(n * 2);
    const idx: number[] = [];
    for (let i = 0; i < n; i++) {
      alpha[i * 2] = alpha[i * 2 + 1] = 1 - i / (n - 1);
      if (i < n - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
    this.geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(color).multiplyScalar(1.3) } },
      vertexShader: `attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uColor; varying float vA; void main(){ gl_FragColor = vec4(uColor * vA * vA, 1.0); }`,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) this.pts.push(new THREE.Vector3());
  }
  private init = false;
  update(head: THREE.Vector3, dt: number, scroll: number, visible: boolean) {
    this.mesh.visible = visible;
    if (!visible) {
      this.init = false;
      return;
    }
    if (!this.init) {
      for (const p of this.pts) p.copy(head);
      this.init = true;
    }
    // shift: older points drift with the scroll, head follows the ship
    for (let i = this.n - 1; i > 0; i--) {
      this.pts[i].copy(this.pts[i - 1]);
      this.pts[i].x += scroll * dt;
    }
    this.pts[0].copy(head);
    for (let i = 0; i < this.n; i++) {
      const p = this.pts[i];
      const q = this.pts[Math.min(this.n - 1, i + 1)];
      const r = this.pts[Math.max(0, i - 1)];
      // perpendicular in the XY plane
      let dx = r.x - q.x, dy = r.y - q.y;
      const l = Math.hypot(dx, dy) || 1;
      dx /= l; dy /= l;
      const w = this.width * (1 - i / this.n);
      this.pos[i * 6] = p.x - dy * w; this.pos[i * 6 + 1] = p.y + dx * w; this.pos[i * 6 + 2] = p.z;
      this.pos[i * 6 + 3] = p.x + dy * w; this.pos[i * 6 + 4] = p.y - dx * w; this.pos[i * 6 + 5] = p.z;
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}

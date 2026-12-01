// Keyboard + multitouch virtual stick / buttons (pointer events).
export class Input {
  keys = new Set<string>();
  moveX = 0;
  moveY = 0;
  fire = false;
  bombPressed = false; // edge
  pausePressed = false; // edge
  confirmPressed = false; // edge
  touchMode = false;
  focus = false;
  navDir = 0; // edge: -1 up, +1 down (menus)
  uiActivate = false; // edge: confirm in menus
  private padPrev: boolean[] = [];
  private padAxisPrev = 0;
  analog = false;

  private stickId: number | null = null;
  private stickOrigin = { x: 0, y: 0 };
  private stickVec = { x: 0, y: 0 };
  private fireIds = new Set<number>();
  private bombId: number | null = null;
  private stickBase = document.getElementById('stickBase')!;
  private stickKnob = document.getElementById('stickKnob')!;
  private btnFire = document.getElementById('btnFire')!;
  private btnBomb = document.getElementById('btnBomb')!;
  private touchLayer = document.getElementById('touch')!;
  private stickHome = { left: '', bottom: '' };
  onAnyInput: (() => void) | null = null;

  constructor(private target: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Space'].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyB' || e.code === 'KeyX') this.bombPressed = true;
      if (e.code === 'KeyP' || e.code === 'Escape') this.pausePressed = true;
      if (e.code === 'Space' || e.code === 'Enter') this.confirmPressed = true;
      this.onAnyInput?.();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    target.addEventListener('pointerdown', (e) => this.down(e), { passive: false });
    window.addEventListener('pointermove', (e) => this.move(e), { passive: false });
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    document.getElementById('btnPause')!.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.pausePressed = true;
    });
    // block pinch / double-tap zoom / scroll on iOS
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    let lastTouch = 0;
    document.addEventListener(
      'touchend',
      (e) => {
        const now = Date.now();
        if (now - lastTouch < 300) e.preventDefault();
        lastTouch = now;
      },
      { passive: false },
    );
    if (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) this.touchMode = true;
  }

  setTouchVisible(v: boolean) {
    this.touchLayer.classList.toggle('hidden', !(v && this.touchMode));
  }

  private inRect(el: HTMLElement, x: number, y: number, pad = 12) {
    const r = el.getBoundingClientRect();
    return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
  }

  private down(e: PointerEvent) {
    if (e.pointerType === 'mouse') {
      this.onAnyInput?.();
      return;
    }
    e.preventDefault();
    this.touchMode = true;
    this.onAnyInput?.();
    this.confirmPressed = true;
    const x = e.clientX, y = e.clientY;
    if (this.inRect(this.btnBomb, x, y, 6)) {
      this.bombId = e.pointerId;
      this.bombPressed = true;
      this.btnBomb.classList.add('active');
      return;
    }
    if (x < window.innerWidth * 0.45) {
      if (this.stickId === null) {
        this.stickId = e.pointerId;
        this.stickOrigin = { x, y };
        this.stickVec = { x: 0, y: 0 };
        // relative stick: base jumps under the thumb
        this.stickBase.style.left = `${x - 60}px`;
        this.stickBase.style.top = `${y - 60}px`;
        this.stickBase.style.bottom = 'auto';
        this.stickBase.classList.add('active');
        this.updateKnob();
      }
    } else {
      this.fireIds.add(e.pointerId);
      this.btnFire.classList.add('active');
    }
  }
  private move(e: PointerEvent) {
    if (e.pointerId !== this.stickId) return;
    e.preventDefault();
    const max = 55;
    let dx = e.clientX - this.stickOrigin.x;
    let dy = e.clientY - this.stickOrigin.y;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      // drag the origin along so direction changes stay responsive
      const k = (len - max) / len;
      this.stickOrigin.x += dx * k;
      this.stickOrigin.y += dy * k;
      this.stickBase.style.left = `${this.stickOrigin.x - 60}px`;
      this.stickBase.style.top = `${this.stickOrigin.y - 60}px`;
      dx *= max / len;
      dy *= max / len;
    }
    this.stickVec = { x: dx / max, y: dy / max };
    this.updateKnob();
  }
  private up(e: PointerEvent) {
    if (e.pointerId === this.stickId) {
      this.stickId = null;
      this.stickVec = { x: 0, y: 0 };
      this.stickBase.classList.remove('active');
      this.stickBase.style.left = this.stickHome.left;
      this.stickBase.style.top = '';
      this.stickBase.style.bottom = '';
      this.updateKnob();
    }
    if (this.fireIds.delete(e.pointerId) && this.fireIds.size === 0) this.btnFire.classList.remove('active');
    if (e.pointerId === this.bombId) {
      this.bombId = null;
      this.btnBomb.classList.remove('active');
    }
  }
  private updateKnob() {
    this.stickKnob.style.transform = `translate(${this.stickVec.x * 34}px, ${this.stickVec.y * 34}px)`;
  }

  update() {
    const k = this.keys;
    let x = 0, y = 0;
    if (k.has('ArrowLeft') || k.has('KeyA')) x -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) x += 1;
    if (k.has('ArrowUp') || k.has('KeyW')) y += 1;
    if (k.has('ArrowDown') || k.has('KeyS')) y -= 1;
    this.analog = false;
    if (this.stickId !== null) {
      // small deadzone + response curve
      const sx = this.stickVec.x, sy = -this.stickVec.y;
      const l = Math.hypot(sx, sy);
      if (l > 0.12) {
        const c = Math.min(1, (l - 0.12) / 0.88);
        x = (sx / l) * c;
        y = (sy / l) * c;
        this.analog = true;
      }
    } else if (x && y) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    // gamepad (standard mapping)
    let padFire = false;
    let padFocus = false;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp || !gp.connected) continue;
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
      const l = Math.hypot(ax, ay);
      const btn = (i: number) => !!gp.buttons[i]?.pressed;
      const dx = (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0), dy = (btn(12) ? 1 : 0) - (btn(13) ? 1 : 0);
      if (l > 0.18) {
        const c = Math.min(1, (l - 0.18) / 0.82);
        x = (ax / l) * c;
        y = (-ay / l) * c;
        this.analog = true;
      } else if (dx || dy) {
        x = dx; y = dy;
      }
      padFire = btn(0) || btn(7) || btn(5);
      padFocus = btn(6);
      const edge = (i: number) => btn(i) && !this.padPrev[i];
      if (edge(0)) { this.confirmPressed = true; this.uiActivate = true; this.onAnyInput?.(); }
      if (edge(1) || edge(2) || edge(4)) this.bombPressed = true;
      if (edge(9)) this.pausePressed = true;
      if (edge(12)) this.navDir = -1;
      if (edge(13)) this.navDir = 1;
      const axs = ay > 0.6 ? 1 : ay < -0.6 ? -1 : 0;
      if (axs && axs !== this.padAxisPrev) this.navDir = axs;
      this.padAxisPrev = axs;
      this.padPrev = gp.buttons.map((b) => b.pressed);
      break;
    }
    this.focus = k.has('ShiftLeft') || k.has('ShiftRight') || padFocus;
    this.moveX = x;
    this.moveY = y;
    this.fire = k.has('Space') || k.has('KeyJ') || k.has('KeyZ') || this.fireIds.size > 0 || padFire;
  }
  consumeEdges() {
    this.bombPressed = false;
    this.pausePressed = false;
    this.confirmPressed = false;
    this.navDir = 0;
    this.uiActivate = false;
  }
}

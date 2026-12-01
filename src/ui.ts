// DOM overlay: HUD, menus, banners.
const $ = (id: string) => document.getElementById(id)!;

export class UI {
  private els = {
    hud: $('hud'), score: $('score'), mult: $('mult'), lives: $('lives'), weapon: $('weapon'), bombs: $('bombs'),
    wave: $('wave'), bossbar: $('bossbar'), bossfill: $('bossfill'), banner: $('banner'),
    menu: $('menu'), menuHi: $('menuHi'), startText: $('startText'), controls: $('controlsHint'),
    pause: $('pause'), gameover: $('gameover'), goScore: $('goScore'), goHi: $('goHi'), goStats: $('goStats'), btnMute: $('btnMute'),
  };
  private bannerTimer = 0;
  private last = { score: -1, mult: -1, lives: -1, weapon: -1, bombs: -1 };
  private shownScore = 0;
  private chainW = -1;
  private targetScore = 0;

  chain(frac: number) {
    const w = Math.round(frac * 100);
    if (w === this.chainW) return;
    this.chainW = w;
    $('chainfill').style.width = `${w}%`;
  }
  setLevel(name: string) {
    $('diff').innerHTML = `<span>◀</span> ${name} <span>▶</span>`;
  }
  setSettings(shake: boolean, q: string, auto = true) {
    $('btnAuto').textContent = `AUTOFIRE (TOUCH): ${auto ? 'ON' : 'OFF'}`;
    $('btnFire').textContent = auto ? 'AUTO' : 'FIRE';
    $('btnFire').classList.toggle('auto', auto);
    $('btnShake').textContent = `SCREENSHAKE: ${shake ? 'ON' : 'OFF'}`;
    $('btnQuality').textContent = `GRAPHICS: ${q.toUpperCase()}`;
  }
  touchHint() {
    for (const id of ['hintMove', 'hintFire']) {
      $(id).classList.remove('hidden');
      setTimeout(() => $(id).classList.add('hidden'), 4500);
    if ($('btnFire').classList.contains('auto')) $('hintFire').textContent = 'AUTOFIRE ON';
    }
  }
  showContinue(wave: number) {
    $('btnContinue').classList.toggle('hidden', wave <= 1);
    $('btnContinue').textContent = `CONTINUE · WAVE ${wave}`;
  }
  bind(h: { resume: () => void; quit: () => void; restart: () => void; cont: () => void; menu: () => void; mute: () => void; start: () => void; shake: () => void; quality: () => void; autofire: () => void; level: () => void }) {
    const on = (id: string, fn: () => void) =>
      $(id).addEventListener('click', (e) => {
        e.stopPropagation();
        fn();
      });
    on('btnResume', h.resume);
    on('btnQuit', h.quit);
    on('btnRestart', h.restart);
    on('btnContinue', h.cont);
    on('btnMenu', h.menu);
    on('btnMute', h.mute);
    on('btnShake', h.shake);
    on('btnAuto', h.autofire);
    $('diff').addEventListener('pointerup', (e) => {
      e.stopPropagation();
      h.level();
    });
    on('btnQuality', h.quality);
    // whole menu screen is the start button (mouse, pen and touch)
    let menuShown = 0;
    new MutationObserver(() => (menuShown = performance.now())).observe(this.els.menu, { attributes: true, attributeFilter: ['class'] });
    this.els.menu.addEventListener('pointerup', (e) => {
      e.preventDefault();
      if (performance.now() - menuShown < 300) return; // ignore the tap that opened the menu
      h.start();
    });
    window.addEventListener('keydown', (e) => {
      if (!this.panelOpen() || e.repeat) return;
      if (this.entry) {
        e.preventDefault();
        if (e.code === 'ArrowUp') this.entryCycle(1);
        else if (e.code === 'ArrowDown') this.entryCycle(-1);
        else if (e.code === 'ArrowLeft' || e.code === 'Backspace') this.entryMove(-1);
        else if (e.code === 'ArrowRight') this.entryMove(1);
        else if (e.code === 'Enter' || e.code === 'Space') this.entryConfirm();
        else if (/^Key[A-Z]$|^Digit[0-9]$/.test(e.code)) {
          this.entry.name[this.entry.pos] = e.code.slice(-1);
          this.entryMove(1);
        }
        return;
      }
      if (e.code === 'ArrowUp' || e.code === 'KeyW') this.nav(-1);
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') this.nav(1);
      else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.activate();
      }
    });
    // animate score counter
    const tick = () => {
      if (this.shownScore !== this.targetScore) {
        const d = this.targetScore - this.shownScore;
        this.shownScore += Math.ceil(Math.abs(d) * 0.25) * Math.sign(d);
        this.els.score.textContent = this.shownScore.toLocaleString('en-US');
      }
      requestAnimationFrame(tick);
    };
    tick();
  }

  panelOpen() {
    return !this.els.pause.classList.contains('hidden') || !this.els.gameover.classList.contains('hidden');
  }
  private buttons() {
    const panel = !this.els.gameover.classList.contains('hidden') ? this.els.gameover : this.els.pause;
    return (Array.from(panel.querySelectorAll('button')) as HTMLButtonElement[]).filter((b) => !b.classList.contains('hidden'));
  }
  nav(dir: number) {
    if (this.entry) return this.entryCycle(-dir);
    const bs = this.buttons();
    const i = bs.indexOf(document.activeElement as HTMLButtonElement);
    bs[(i + dir + bs.length) % bs.length]?.focus();
  }
  activate() {
    if (this.entry) return this.entryConfirm();
    const bs = this.buttons();
    const el = document.activeElement as HTMLButtonElement;
    (bs.includes(el) ? el : bs[0])?.click();
  }

  private hideAll() {
    for (const k of ['hud', 'menu', 'pause', 'gameover'] as const) this.els[k].classList.add('hidden');
  }
  showMenu(hi: number, touch: boolean) {
    let table: { s: number; n?: string }[] = [];
    try {
      table = JSON.parse(localStorage.getItem('cv_scores') || '[]');
    } catch {}
    $('menuTop').innerHTML = table.length
      ? '<div class="mt-h">TOP PILOTS</div>' + table.slice(0, 3).map((r, i) => `<div>${i + 1}. ${r.n || '---'} ${r.s.toLocaleString('en-US')}</div>`).join('')
      : '';
    this.hideAll();
    this.els.menu.classList.remove('hidden');
    this.els.menuHi.textContent = hi.toLocaleString('en-US');
    this.els.startText.textContent = touch ? 'TAP TO START' : 'PRESS SPACE TO START';
    this.els.controls.textContent = touch
      ? 'LEFT THUMB: MOVE · AUTOFIRE ON · BOMB BUTTON · TAP BOX: DIFFICULTY'
      : 'DIFFICULTY: ←/→ · MOVE: WASD / ARROWS · FIRE: SPACE · FOCUS: SHIFT · BOMB: B · PAUSE: P/ESC · MUTE: M · FULLSCREEN: F · GAMEPAD OK';
    this.bossBar(null);
  }
  showHud() {
    this.hideAll();
    this.els.hud.classList.remove('hidden');
    this.last = { score: -1, mult: -1, lives: -1, weapon: -1, bombs: -1 };
    this.shownScore = 0;
    this.targetScore = 0;
    this.els.score.textContent = '0';
  }
  showPause(v: boolean, info = '') {
    this.els.pause.classList.toggle('hidden', !v);
    $('pauseInfo').textContent = info;
    if (v) ($('btnResume') as HTMLButtonElement).focus();
  }
  hurt(lives: number, flash = true) {
    const v = document.getElementById('vignette')!;
    v.classList.toggle('danger', lives === 1);
    if (flash) {
      v.classList.remove('hit');
      void v.offsetWidth;
      v.classList.add('hit');
    }
  }
  // ---- arcade initials entry
  private entry: { name: string[]; pos: number; done: (n: string) => void } | null = null;
  private static ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-';
  private renderTable(table: { s: number; w: number; n?: string }[], mine: number) {
    $('goTable').innerHTML = table
      .map((r, i) => `<div class="row${i === mine ? ' me' : ''}"><span>${i + 1}.</span><span>${i === mine && this.entry ? '' : (r.n || '---')}</span><span>${r.s.toLocaleString('en-US')}</span><span>W${r.w}</span></div>`)
      .join('');
  }
  private renderEntry() {
    const el = $('goName');
    if (!this.entry) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    el.innerHTML =
      '<div class="ne-label">ENTER YOUR CALLSIGN</div><div class="ne-slots">' +
      this.entry.name.map((c, i) => `<span class="slot${i === this.entry!.pos ? ' cur' : ''}" data-i="${i}">${c}</span>`).join('') +
      '<span class="slot ok" data-i="ok">OK</span></div>';
    el.querySelectorAll('.slot').forEach((sl) =>
      sl.addEventListener('pointerup', (e) => {
        e.stopPropagation();
        const i = (sl as HTMLElement).dataset.i!;
        if (i === 'ok') return this.entryConfirm(true);
        const n = +i;
        if (this.entry!.pos === n) this.entryCycle(1);
        else this.entry!.pos = n;
        this.renderEntry();
      }),
    );
  }
  entryActive() {
    return !!this.entry;
  }
  entryCycle(d: number) {
    const e = this.entry!;
    const A = UI.ABC;
    e.name[e.pos] = A[(A.indexOf(e.name[e.pos]) + d + A.length) % A.length];
    this.renderEntry();
  }
  entryMove(d: number) {
    this.entry!.pos = Math.max(0, Math.min(2, this.entry!.pos + d));
    this.renderEntry();
  }
  entryConfirm(all = false) {
    const e = this.entry!;
    if (!all && e.pos < 2) return this.entryMove(1);
    const name = e.name.join('');
    this.entry = null;
    this.renderEntry();
    e.done(name);
    ($('btnRestart') as HTMLButtonElement).focus();
  }
  showGameOver(score: number, hi: number, isNew: boolean, stats: string, table: { s: number; w: number; n?: string }[] = [], mine = -1, onName?: (n: string) => void) {
    this.entry = null;
    if (mine >= 0 && onName) {
      let last = 'ACE';
      try {
        last = (localStorage.getItem('cv_name') || 'ACE').slice(0, 3).padEnd(3, 'A');
      } catch {}
      this.entry = {
        name: last.split(''),
        pos: 0,
        done: (n) => {
          try {
            localStorage.setItem('cv_name', n);
          } catch {}
          table[mine].n = n;
          onName(n);
          this.renderTable(table, mine);
        },
      };
    }
    this.renderTable(table, mine);
    this.renderEntry();
    this.els.pause.classList.add('hidden');
    this.els.gameover.classList.remove('hidden');
    const t0 = performance.now();
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / 1100);
      this.els.goScore.textContent = Math.round(score * (1 - Math.pow(1 - k, 3))).toLocaleString('en-US');
      if (k < 1 && !this.els.gameover.classList.contains('hidden')) requestAnimationFrame(tick);
    };
    tick();
    this.els.goHi.textContent = isNew ? 'NEW HIGHSCORE!' : `HIGHSCORE ${hi.toLocaleString('en-US')}`;
    this.els.goHi.classList.toggle('new', isNew);
    this.els.goStats.textContent = stats;
    if (!this.entry) setTimeout(() => ($('btnRestart') as HTMLButtonElement).focus(), 50);
    else (document.activeElement as HTMLElement)?.blur?.();
  }
  setMute(m: boolean) {
    this.els.btnMute.textContent = m ? 'SOUND: OFF' : 'SOUND: ON';
  }
  setWave(w: number, boss: boolean) {
    this.els.wave.textContent = boss ? `WAVE ${w} · BOSS` : `WAVE ${w}`;
    // sector progress: 5 wave pips + boss marker
    const idx = (w - 1) % 6;
    let html = '';
    for (let i = 0; i < 6; i++) html += `<span class="${i === 5 ? 'pb' : i === 2 ? 'pw' : 'pp'}${i < idx ? ' done' : i === idx ? ' cur' : ''}"></span>`;
    $('pips').innerHTML = html;
  }
  hud(score: number, mult: number, lives: number, weapon: number, bombs: number, pop: boolean) {
    const bb = $('btnBomb');
    const label = `BOMB ${bombs}`;
    if (bb.textContent !== label) bb.textContent = label;
    bb.classList.toggle('empty', bombs <= 0);
    const bump = (el: HTMLElement) => {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    };
    if (this.last.lives >= 0 && lives !== this.last.lives) bump(this.els.lives);
    if (this.last.bombs >= 0 && bombs !== this.last.bombs) bump(this.els.bombs);
    if (this.last.weapon >= 0 && weapon !== this.last.weapon) bump(this.els.weapon);
    const L = this.last;
    if (score !== L.score) {
      this.targetScore = score;
      L.score = score;
    }
    const mt = Math.floor(mult * 10) / 10;
    if (mt !== L.mult) {
      this.els.mult.textContent = `x${mt.toFixed(1)}`;
      L.mult = mt;
      if (pop) {
        this.els.mult.classList.add('pop');
        setTimeout(() => this.els.mult.classList.remove('pop'), 120);
      }
    }
    if (lives !== L.lives) {
      this.els.lives.innerHTML = '<div class="life"></div>'.repeat(Math.max(0, lives));
      L.lives = lives;
    }
    if (weapon !== L.weapon) {
      this.els.weapon.textContent = weapon >= 5 ? 'PWR MAX' : `PWR ${weapon}`;
      L.weapon = weapon;
    }
    if (bombs !== L.bombs) {
      this.els.bombs.innerHTML = '<div class="bomb"></div>'.repeat(Math.max(0, bombs));
      L.bombs = bombs;
    }
  }
  odPulse() {
    const el = $('od');
    el.classList.remove('pulse');
    void el.offsetWidth;
    el.classList.add('pulse');
  }
  private odW = -1;
  overdrive(frac: number, active: boolean) {
    const w = Math.round(frac * 100) + (active ? 1000 : 0);
    if (w === this.odW) return;
    this.odW = w;
    $('odfill').style.width = `${Math.round(frac * 100)}%`;
    $('od').classList.toggle('active', active);
  }
  bossName(name: string) {
    this.els.bossbar.querySelector('span')!.textContent = name;
  }
  bossBar(frac: number | null) {
    if (frac === null) {
      this.els.bossbar.classList.add('hidden');
      return;
    }
    this.els.bossbar.classList.remove('hidden');
    this.els.bossfill.style.width = `${(frac * 100).toFixed(1)}%`;
  }
  banner(text: string, sub: string, warn = false) {
    const b = this.els.banner;
    b.className = 'banner' + (warn ? ' warn' : '');
    b.innerHTML = `${text}${sub ? `<span class="sub">${sub}</span>` : ''}`;
    // restart animation
    void b.offsetWidth;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => b.classList.add('hidden'), warn ? 2600 : 1600);
  }
  private pops: HTMLDivElement[] = [];
  private popIdx = 0;
  /** floating score number at a screen position (pooled DOM nodes, CSS animation) */
  scorePop(x: number, y: number, text: string, big = false) {
    if (!this.pops.length) {
      for (let i = 0; i < 18; i++) {
        const d = document.createElement('div');
        d.className = 'spop';
        document.body.appendChild(d);
        this.pops.push(d);
      }
    }
    const d = this.pops[this.popIdx++ % this.pops.length];
    d.textContent = text;
    d.className = 'spop';
    d.style.left = `${x}px`;
    d.style.top = `${y}px`;
    void d.offsetWidth;
    d.className = big ? 'spop go big' : 'spop go';
  }
  letterbox(on: boolean) {
    document.body.classList.toggle('cine', on);
  }
  popup(text: string, color: number, hold = 0) {
    const el = document.createElement('div');
    el.textContent = text;
    const hex = '#' + color.toString(16).padStart(6, '0');
    el.style.cssText = `position:fixed;left:50%;top:24%;transform:translateX(-50%);font-weight:800;letter-spacing:.3em;font-size:16px;color:${hex};text-shadow:0 0 12px ${hex};pointer-events:none;transition:all .8s ease-out;opacity:1;`;
    document.body.appendChild(el);
    if (hold) el.style.fontSize = '12px';
    setTimeout(() => {
      el.style.top = '19%';
      el.style.opacity = '0';
    }, hold || 16);
    setTimeout(() => el.remove(), 850 + hold);
  }
}

import '@fontsource/orbitron/500.css';
import '@fontsource/orbitron/700.css';
import '@fontsource/orbitron/800.css';
import './style.css';
import { Game } from './game';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const game = new Game(canvas);

let last = performance.now();
let updMs = 0;
function frame(now: number) {
  const dt = (now - last) / 1000;
  last = now;
  const t0 = performance.now();
  game.update(dt);
  const t1 = performance.now();
  updMs = updMs * 0.95 + (t1 - t0) * 0.05;
  game.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// fade out the HTML splash once the first frame is ready
const splash = document.getElementById('splash');
if (splash) {
  requestAnimationFrame(() => {
    splash.style.opacity = '0';
    setTimeout(() => splash.remove(), 600);
  });
}

// test / debug hook
(window as any).__cv = {
  game,
  get fps() { return game.fps; },
  get state() { return game.state; },
  get updateMs() { return updMs; },
  start: () => game.startGame(),
};

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

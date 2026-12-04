import './style.css';
import { App } from './app';
import { BUILD } from './core/build';

const root = document.getElementById('app')!;
try {
  const app = new App(root);
  (window as unknown as { __kk: unknown }).__kk = app;
} catch (e) {
  // Most likely no WebGL (blocked, or switched off in the browser): say so instead of a blank screen.
  console.error(e);
  const msg = document.createElement('div');
  msg.className = 'no-webgl';
  msg.innerHTML = `<h1>Kiwi Kart</h1><p>This browser could not start 3D graphics (WebGL), so the race cannot run here.</p>
    <p>Try a recent Chrome, Edge, Firefox or Safari with hardware acceleration switched on.</p><small>build ${BUILD}</small>`;
  root.replaceChildren(msg);
}
console.info(`Kiwi Kart build ${BUILD}`);

if ('serviceWorker' in navigator && import.meta.env.PROD && window.top === window) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}

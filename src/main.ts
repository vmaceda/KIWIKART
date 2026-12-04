import './style.css';
import { App } from './app';
import { BUILD } from './core/build';

const root = document.getElementById('app')!;
const app = new App(root);
(window as unknown as { __kk: unknown }).__kk = app;
console.info(`Kiwi Kart build ${BUILD}`);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}

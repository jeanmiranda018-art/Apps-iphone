import { render } from 'preact';
import { App } from './app';
import { store } from './store';
import { sync } from './sync-client';
import './styles.css';

const isNative = !!(window as unknown as { Capacitor?: unknown }).Capacitor || /Electron/i.test(navigator.userAgent);

async function boot() {
  render(<App />, document.getElementById('app')!);
  await store.load();
  if (store.prefs.syncEnabled) sync.enable();
  registerSW();
}

function registerSW() {
  if (isNative || !('serviceWorker' in navigator) || location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const offer = (w: ServiceWorker | null) => {
      if (!w) return;
      window.dispatchEvent(new CustomEvent('mb:update', { detail: () => w.postMessage('skipWaiting') }));
    };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
    setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
  }).catch(() => {});
  // só recarrega quando é uma ATUALIZAÇÃO (na primeira instalação não há controlador anterior)
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) { reloaded = true; location.reload(); }
  });
}

boot();

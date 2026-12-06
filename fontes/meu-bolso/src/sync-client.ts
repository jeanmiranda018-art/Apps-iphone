import { useEffect, useState } from 'preact/hooks';
import { store } from './store';
import { createSupabaseBackend, SyncEngine, type SyncStatus } from './sync';

/** Liga o motor de sincronização ao estado do app. */

export let syncStatus: SyncStatus = { state: 'desligado' };
const listeners = new Set<() => void>();
let engine: SyncEngine | null = null;
let starting: Promise<SyncEngine> | null = null;

function setStatus(s: SyncStatus) {
  syncStatus = s;
  listeners.forEach((f) => f());
}

async function getEngine(): Promise<SyncEngine> {
  if (engine) return engine;
  starting ??= (async () => {
    const backend = await createSupabaseBackend();
    engine = new SyncEngine(backend, {
      getData: () => store.data,
      applyRemote: (d) => store.replaceFromRemote(d),
      onStatus: setStatus,
      isOnline: () => navigator.onLine !== false,
      storage: {
        get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
        set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
        del: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
      },
    });
    return engine;
  })();
  return starting;
}

store.onLocalChange = () => { if (store.prefs.syncEnabled) engine?.schedule(); };

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { if (store.prefs.syncEnabled) engine?.sync(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && store.prefs.syncEnabled) engine?.sync();
  });
}

export const sync = {
  async enable() {
    setStatus({ ...syncStatus, state: 'sincronizando' });
    try {
      const e = await getEngine();
      await e.start();
    } catch (err) {
      setStatus({ state: 'erro', message: 'Não foi possível carregar a sincronização. Verifique a internet.' });
      console.error(err);
    }
  },
  disable() { engine?.stop(); setStatus({ state: 'desligado' }); },
  async login(email: string, pass: string) { await (await getEngine()).login(email, pass); },
  async signup(email: string, pass: string) { await (await getEngine()).signup(email, pass); },
  async logout() { await (await getEngine()).logout(); },
  async now() { await (await getEngine()).sync(); },
  async joinByCode(code: string) { await (await getEngine()).joinByCode(code); },
};

export function useSync() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  return syncStatus;
}

import { useEffect, useState } from 'preact/hooks';
import { compact, materializeRecurrences, seedData, isData } from './domain/logic';
import type { Data } from './domain/types';

// ---------- armazenamento local (IndexedDB, com localStorage de reserva) ----------

const DB_NAME = 'meu-bolso';
const STORE = 'kv';
const LS_KEY = 'meu-bolso:data';

function openDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (!('indexedDB' in globalThis)) return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

let dbp: Promise<IDBDatabase | null> | null = null;
const db = () => (dbp ??= openDB());

export async function idbGet<T>(key: string): Promise<T | undefined> {
  const d = await db();
  if (!d) {
    try { const v = localStorage.getItem(`${LS_KEY}:${key}`); return v ? JSON.parse(v) : undefined; } catch { return undefined; }
  }
  return new Promise((resolve) => {
    const r = d.transaction(STORE, 'readonly').objectStore(STORE).get(key);
    r.onsuccess = () => resolve(r.result as T);
    r.onerror = () => resolve(undefined);
  });
}

export async function idbSet(key: string, value: unknown): Promise<void> {
  const d = await db();
  if (!d) {
    try { localStorage.setItem(`${LS_KEY}:${key}`, JSON.stringify(value)); } catch { /* cheio */ }
    return;
  }
  return new Promise((resolve, reject) => {
    const tx = d.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ---------- preferências deste aparelho (não sincronizam) ----------

export interface Prefs {
  theme: 'auto' | 'claro' | 'escuro';
  hideValues: boolean;
  syncEnabled: boolean;
  lastBackup?: number;
}

const PREFS_KEY = 'meu-bolso:prefs';
const defaultPrefs: Prefs = { theme: 'auto', hideValues: false, syncEnabled: false };

export function loadPrefs(): Prefs {
  try { return { ...defaultPrefs, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; } catch { return { ...defaultPrefs }; }
}

// ---------- estado central ----------

type Listener = () => void;

class Store {
  data: Data = seedData(0);
  prefs: Prefs = loadPrefs();
  ready = false;
  private listeners = new Set<Listener>();
  private saving: Promise<void> = Promise.resolve();
  /** chamado depois de cada mudança local (a sincronização se pendura aqui) */
  onLocalChange: (() => void) | null = null;

  async load(): Promise<void> {
    const saved = await idbGet<Data>('data');
    this.data = saved && isData(saved) ? saved : seedData();
    const m = materializeRecurrences(this.data);
    this.data = m.data;
    if (!saved || m.created) await this.persist();
    this.ready = true;
    this.emit();
  }

  subscribe(fn: Listener) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private emit() { this.listeners.forEach((f) => f()); }

  private persist() {
    const snapshot = this.data;
    this.saving = this.saving.then(() => idbSet('data', snapshot)).catch((e) => console.error('Falha ao salvar', e));
    return this.saving;
  }

  /** Mudança feita pela pessoa neste aparelho. */
  commit(fn: (d: Data) => Data) {
    const next = fn(this.data);
    if (next === this.data) return;
    this.data = materializeRecurrences(next).data;
    this.persist();
    this.emit();
    this.onLocalChange?.();
  }

  /** Dados que chegaram da nuvem (já mesclados). Não dispara novo envio. */
  replaceFromRemote(next: Data) {
    this.data = compact(materializeRecurrences(next).data);
    this.persist();
    this.emit();
  }

  setPrefs(patch: Partial<Prefs>) {
    this.prefs = { ...this.prefs, ...patch };
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs)); } catch { /* ignore */ }
    this.emit();
  }

  flush() { return this.saving; }
}

export const store = new Store();

/** Hook: re-renderiza o componente quando os dados mudam. */
export function useStore() {
  const [, force] = useState(0);
  useEffect(() => store.subscribe(() => force((n) => n + 1)), []);
  return store;
}

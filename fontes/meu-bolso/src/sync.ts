import { compact, mergeData, isData, emptyData } from './domain/logic';
import type { Data } from './domain/types';

/**
 * Sincronização com o Supabase (o mesmo projeto já usado pelos apps da família).
 * Os dados ficam num "cofre pessoal" (uma família só sua, chamada "Meu Bolso"),
 * gravados pela função save_state, que controla versões e faz backup diário.
 * Ninguém além de você enxerga, a não ser que você passe o código do cofre.
 */

export const SUPABASE_URL = 'https://hjnkwpinzomgwvoxkaxc.supabase.co';
// chave pública ("publishable"): feita para ficar no app; a proteção é feita pelo RLS no banco
export const SUPABASE_KEY = 'sb_publishable_qWOQ7c4olEOrM0dSOHEU4Q_TiW7VrTH';
export const APP_KEY = 'meu-bolso';
export const VAULT_NAME = 'Meu Bolso';

export type SyncState = 'desligado' | 'entrar' | 'sincronizando' | 'ok' | 'offline' | 'erro';

export interface SyncStatus {
  state: SyncState;
  email?: string;
  lastSync?: number;
  message?: string;
  vaultCode?: string;
}

/** O pedaço do cliente Supabase que usamos (permite testar com um falso). */
export interface Backend {
  getUser(): Promise<{ id: string; email?: string } | null>;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }>;
  signOut(): Promise<void>;
  findVaults(): Promise<Array<{ id: string; name: string; invite_code: string; created_by: string | null }>>;
  createVault(name: string, display: string): Promise<{ id: string; invite_code: string }>;
  joinVault(code: string, display: string): Promise<{ id: string; name: string; invite_code: string }>;
  load(vault: string): Promise<{ data: unknown; version: number } | null>;
  save(vault: string, data: Data, version: number): Promise<number>;
  subscribe(vault: string, onChange: (version: number | null) => void): () => void;
}

export interface Host {
  getData(): Data;
  applyRemote(d: Data): void;
  onStatus(s: SyncStatus): void;
  isOnline(): boolean;
  storage: { get(k: string): string | null; set(k: string, v: string): void; del(k: string): void };
}

const VAULT_KEY = 'meu-bolso:vault';

export function isConflict(e: unknown): boolean {
  return /conflict|version mismatch/i.test(String((e as { message?: string })?.message ?? e));
}

export class SyncEngine {
  status: SyncStatus = { state: 'desligado' };
  private vault: string | null = null;
  private version = 0;
  private dirty = false;
  private running: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private unsub: (() => void) | null = null;

  constructor(private backend: Backend, private host: Host, private debounceMs = 1200) {}

  private set(patch: Partial<SyncStatus>) {
    this.status = { ...this.status, ...patch };
    this.host.onStatus(this.status);
  }

  /** Liga a sincronização se já houver login salvo. */
  async start(): Promise<void> {
    const user = await this.backend.getUser().catch(() => null);
    if (!user) return this.set({ state: 'entrar', email: undefined });
    this.set({ email: user.email });
    await this.openVault(user.id, user.email ?? '');
  }

  async login(email: string, password: string) {
    await this.backend.signIn(email.trim(), password);
    await this.start();
  }

  async signup(email: string, password: string) {
    const r = await this.backend.signUp(email.trim(), password);
    if (r.needsConfirmation) {
      this.set({ state: 'entrar', message: 'Enviamos um e-mail de confirmação. Confirme e depois toque em Entrar.' });
      return r;
    }
    await this.start();
    return r;
  }

  async logout() {
    this.unsub?.();
    this.unsub = null;
    await this.backend.signOut().catch(() => {});
    this.vault = null;
    this.version = 0;
    this.host.storage.del(VAULT_KEY);
    this.set({ state: 'entrar', email: undefined, vaultCode: undefined, lastSync: undefined });
  }

  stop() {
    this.unsub?.();
    this.unsub = null;
    if (this.timer) clearTimeout(this.timer);
    this.set({ state: 'desligado' });
  }

  /** Usa o cofre "Meu Bolso" desta conta; cria se ainda não existir. */
  private async openVault(userId: string, email: string) {
    this.set({ state: 'sincronizando', message: undefined });
    try {
      let id = this.host.storage.get(VAULT_KEY);
      const vaults = await this.backend.findVaults();
      let v = vaults.find((x) => x.id === id) ?? vaults.find((x) => x.name === VAULT_NAME && x.created_by === userId) ?? vaults.find((x) => x.name === VAULT_NAME);
      if (!v) {
        const created = await this.backend.createVault(VAULT_NAME, email.split('@')[0]);
        v = { id: created.id, name: VAULT_NAME, invite_code: created.invite_code, created_by: userId };
      }
      id = v.id;
      this.vault = id;
      this.host.storage.set(VAULT_KEY, id);
      this.set({ vaultCode: v.invite_code });
      this.unsub?.();
      this.unsub = this.backend.subscribe(id, (ver) => {
        if (ver !== null && ver === this.version) return;
        this.sync().catch(() => {});
      });
      this.dirty = true; // na primeira vez, envia o que existe neste aparelho
      await this.sync();
    } catch (e) {
      this.fail(e);
    }
  }

  /** Entrar num cofre pelo código (ex.: usar o mesmo cofre com outra conta). */
  async joinByCode(code: string) {
    const user = await this.backend.getUser();
    if (!user) throw new Error('Entre na sua conta primeiro.');
    const v = await this.backend.joinVault(code.trim().toUpperCase(), (user.email ?? '').split('@')[0]);
    this.host.storage.set(VAULT_KEY, v.id);
    this.version = 0;
    await this.openVault(user.id, user.email ?? '');
  }

  /** Chamar a cada mudança local. Junta várias mudanças seguidas num envio só. */
  schedule() {
    this.dirty = true;
    if (!this.vault) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.sync().catch(() => {}); }, this.debounceMs);
  }

  /** Busca, mescla e envia. Seguro para chamar várias vezes. */
  sync(): Promise<void> {
    if (!this.vault) return Promise.resolve();
    if (this.running) {
      // já está rodando: roda de novo ao terminar para pegar o que mudou nesse meio-tempo
      return this.running.then(() => this.sync());
    }
    this.running = this.doSync().finally(() => { this.running = null; });
    return this.running;
  }

  private async doSync() {
    const vault = this.vault!;
    if (!this.host.isOnline()) return this.set({ state: 'offline' });
    this.set({ state: 'sincronizando' });
    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        const remote = await this.backend.load(vault);
        const local = this.host.getData();
        const remoteData = remote && isData(remote.data) ? (remote.data as Data) : null;
        const merged = remoteData ? compact(mergeData(local, remoteData)) : compact(local);
        const remoteVersion = remote ? Number(remote.version) : 0;
        const sameAsRemote = remoteData !== null && JSON.stringify(merged) === JSON.stringify(compact(mergeData(remoteData, emptyData())));
        if (JSON.stringify(merged) !== JSON.stringify(compact(mergeData(local, emptyData())))) this.host.applyRemote(merged);
        this.version = remoteVersion;
        if (sameAsRemote) {
          this.dirty = false;
          break;
        }
        try {
          this.version = await this.backend.save(vault, merged, remoteVersion);
          this.dirty = false;
          break;
        } catch (e) {
          if (isConflict(e) && attempt < 4) continue; // outro aparelho salvou antes: busca de novo e mescla
          throw e;
        }
      }
      this.set({ state: 'ok', lastSync: Date.now(), message: undefined });
    } catch (e) {
      this.fail(e);
    }
  }

  private fail(e: unknown) {
    const msg = String((e as { message?: string })?.message ?? e);
    if (!this.host.isOnline() || /fetch|network|Failed to fetch|NetworkError/i.test(msg)) {
      return this.set({ state: 'offline', message: 'Sem internet. Tudo fica salvo aqui e sobe quando a conexão voltar.' });
    }
    let friendly = msg;
    if (/function .*save_state|create_household|does not exist|schema cache/i.test(msg)) {
      friendly = 'O banco de dados ainda não está configurado. Rode o script financas/supabase.sql no Supabase.';
    } else if (/JWT|not authenticated|session/i.test(msg)) {
      friendly = 'Sua sessão expirou. Entre de novo.';
    }
    this.set({ state: 'erro', message: friendly });
  }

  get isDirty() { return this.dirty; }
}

// ---------- cliente real (carregado só quando a pessoa liga a sincronização) ----------

export async function createSupabaseBackend(): Promise<Backend> {
  const { createClient } = await import('@supabase/supabase-js');
  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'meu-bolso-auth' },
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const unwrap = (r: { data: any; error: { message: string } | null }): any => {
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };
  const one = (x: any) => (Array.isArray(x) ? x[0] : x); // eslint-disable-line @typescript-eslint/no-explicit-any
  return {
    async getUser() {
      const { data } = await sb.auth.getSession();
      const u = data.session?.user;
      return u ? { id: u.id, email: u.email } : null;
    },
    async signIn(email, password) {
      unwrap(await sb.auth.signInWithPassword({ email, password }));
    },
    async signUp(email, password) {
      const d = unwrap(await sb.auth.signUp({ email, password }));
      return { needsConfirmation: !d.session };
    },
    async signOut() { await sb.auth.signOut(); },
    async findVaults() {
      return (unwrap(await sb.from('households').select('id,name,invite_code,created_by').order('created_at')) ?? []) as Array<{ id: string; name: string; invite_code: string; created_by: string | null }>;
    },
    async createVault(name, display) {
      return one(unwrap(await sb.rpc('create_household', { p_name: name, p_display: display })));
    },
    async joinVault(code, display) {
      return one(unwrap(await sb.rpc('join_household', { p_code: code, p_display: display })));
    },
    async load(vault) {
      const d = unwrap(await sb.from('app_state').select('data,version').eq('household_id', vault).eq('app', APP_KEY).maybeSingle());
      return d ? { data: d.data, version: Number(d.version) } : null;
    },
    async save(vault, data, version) {
      return Number(unwrap(await sb.rpc('save_state', { p_household: vault, p_app: APP_KEY, p_data: data, p_version: version })));
    },
    subscribe(vault, onChange) {
      const ch = sb.channel(`mb-${vault}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'app_state', filter: `household_id=eq.${vault}` }, (p) => {
          const row = p.new as { app?: string; version?: number } | null;
          if (row && row.app && row.app !== APP_KEY) return;
          onChange(row?.version != null ? Number(row.version) : null);
        })
        .subscribe();
      return () => { sb.removeChannel(ch); };
    },
  };
}

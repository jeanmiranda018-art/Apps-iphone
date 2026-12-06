import { describe, expect, it } from 'vitest';
import { seedData, upsert, mergeData } from '../../src/domain/logic';
import type { Data } from '../../src/domain/types';
import { SyncEngine, type Backend, type Host, type SyncStatus } from '../../src/sync';

/** Servidor falso que imita o Supabase: versão por documento e conflito se a versão não bater. */
class FakeServer {
  doc: { data: Data; version: number } | null = null;
  vaults: Array<{ id: string; name: string; invite_code: string; created_by: string | null }> = [];
  saves = 0;
  subs: Array<(v: number | null) => void> = [];
  failNext: string | null = null;

  backend(userId: string): Backend {
    return {
      getUser: async () => ({ id: userId, email: `${userId}@x.com` }),
      signIn: async () => {},
      signUp: async () => ({ needsConfirmation: false }),
      signOut: async () => {},
      findVaults: async () => this.vaults,
      createVault: async (name) => {
        const v = { id: `v${this.vaults.length + 1}`, name, invite_code: 'ABC12345', created_by: userId };
        this.vaults.push(v);
        return v;
      },
      joinVault: async (code) => {
        const v = this.vaults.find((x) => x.invite_code === code);
        if (!v) throw new Error('invalid code');
        return v;
      },
      load: async () => (this.doc ? { data: structuredClone(this.doc.data), version: this.doc.version } : null),
      save: async (_vault, data, version) => {
        if (this.failNext) { const m = this.failNext; this.failNext = null; throw new Error(m); }
        const cur = this.doc?.version ?? 0;
        if (cur !== version) throw new Error('conflict: version mismatch');
        this.saves++;
        this.doc = { data: structuredClone(data), version: cur + 1 };
        this.subs.forEach((f) => f(cur + 1));
        return cur + 1;
      },
      subscribe: (_v, fn) => { this.subs.push(fn); return () => {}; },
    };
  }
}

function device(server: FakeServer, user = 'u1', data = seedData(1)) {
  const state = { data, statuses: [] as SyncStatus[], online: true, kv: new Map<string, string>() };
  const host: Host = {
    getData: () => state.data,
    applyRemote: (d) => { state.data = d; },
    onStatus: (s) => state.statuses.push(s),
    isOnline: () => state.online,
    storage: { get: (k) => state.kv.get(k) ?? null, set: (k, v) => { state.kv.set(k, v); }, del: (k) => { state.kv.delete(k); } },
  };
  const engine = new SyncEngine(server.backend(user), host, 0);
  return { state, engine, last: () => state.statuses[state.statuses.length - 1] };
}

const addTx = (d: Data, id: string, desc: string, at: number) =>
  upsert(d, 'txs', { id, type: 'despesa', amount: 1000, date: '2026-12-05', accountId: 'acc_banco', desc, paid: true, updatedAt: 0 }, at);

describe('SyncEngine', () => {
  it('cria o cofre pessoal e envia os dados na primeira vez', async () => {
    const server = new FakeServer();
    const a = device(server);
    a.state.data = addTx(a.state.data, 't1', 'café', 100);
    await a.engine.start();
    expect(server.vaults).toHaveLength(1);
    expect(server.vaults[0].name).toBe('Meu Bolso');
    expect(server.doc?.version).toBe(1);
    expect(server.doc?.data.txs.some((t) => t.id === 't1')).toBe(true);
    expect(a.last().state).toBe('ok');
    expect(a.last().vaultCode).toBe('ABC12345');
  });

  it('dois aparelhos com lançamentos diferentes terminam iguais', async () => {
    const server = new FakeServer();
    const a = device(server);
    const b = device(server);
    a.state.data = addTx(a.state.data, 'ta', 'no iPhone', 100);
    b.state.data = addTx(b.state.data, 'tb', 'no Android', 200);
    await a.engine.start();
    await b.engine.start(); // b recebe ta e envia tb
    await a.engine.sync(); // a recebe tb
    const ids = (d: Data) => d.txs.map((t) => t.id).sort();
    expect(ids(a.state.data)).toContain('ta');
    expect(ids(a.state.data)).toContain('tb');
    expect(ids(a.state.data)).toEqual(ids(b.state.data));
    expect(server.vaults).toHaveLength(1); // o segundo aparelho reaproveita o mesmo cofre
  });

  it('resolve conflito quando outro aparelho salvou no meio', async () => {
    const server = new FakeServer();
    const a = device(server);
    await a.engine.start();
    const b = device(server);
    await b.engine.start();
    // b salva direto no servidor, a fica com versão antiga
    b.state.data = addTx(b.state.data, 'tb', 'b', 300);
    await b.engine.sync();
    a.state.data = addTx(a.state.data, 'ta', 'a', 400);
    await a.engine.sync();
    expect(server.doc!.data.txs.map((t) => t.id)).toEqual(expect.arrayContaining(['ta', 'tb']));
    expect(a.last().state).toBe('ok');
  });

  it('tenta de novo quando o servidor responde conflito', async () => {
    const server = new FakeServer();
    const a = device(server);
    await a.engine.start();
    server.failNext = 'conflict: version mismatch';
    a.state.data = addTx(a.state.data, 'retry', 'retry', 450);
    await a.engine.sync();
    await new Promise((r) => setTimeout(r, 20)); // aviso em tempo real do próprio envio
    expect(server.doc!.data.txs.some((t) => t.id === 'retry')).toBe(true);
    expect(a.last().state).toBe('ok');
  });

  it('não reenvia quando nada mudou', async () => {
    const server = new FakeServer();
    const a = device(server);
    await a.engine.start();
    const n = server.saves;
    await a.engine.sync();
    await a.engine.sync();
    expect(server.saves).toBe(n);
  });

  it('fica offline sem perder dados e envia ao voltar', async () => {
    const server = new FakeServer();
    const a = device(server);
    await a.engine.start();
    a.state.online = false;
    a.state.data = addTx(a.state.data, 'off', 'sem internet', 500);
    await a.engine.sync();
    expect(a.last().state).toBe('offline');
    expect(server.doc!.data.txs.some((t) => t.id === 'off')).toBe(false);
    a.state.online = true;
    await a.engine.sync();
    expect(server.doc!.data.txs.some((t) => t.id === 'off')).toBe(true);
  });

  it('mostra mensagem clara se o banco não estiver configurado', async () => {
    const server = new FakeServer();
    const a = device(server);
    await a.engine.start();
    server.failNext = 'Could not find the function public.save_state in the schema cache';
    a.state.data = addTx(a.state.data, 'x', 'x', 600);
    await a.engine.sync();
    expect(a.last().state).toBe('erro');
    expect(a.last().message).toMatch(/supabase\.sql/);
  });

  it('a mesclagem do servidor é estável', () => {
    const d = seedData(1);
    expect(JSON.stringify(mergeData(d, d))).toBe(JSON.stringify(mergeData(mergeData(d, d), d)));
  });
});

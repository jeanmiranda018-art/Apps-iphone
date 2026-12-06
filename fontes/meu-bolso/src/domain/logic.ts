import { addDays, addMonths, monthBounds, monthKey, parseISO, shiftMonth, today, isValidISO } from './money';
import type { Account, Budget, Category, CollectionName, Data, Freq, Goal, ISODate, Recurrence, Tx, Base } from './types';
import { COLLECTIONS } from './types';

export function uid(prefix = ''): string {
  const r = (globalThis.crypto && 'randomUUID' in globalThis.crypto)
    ? globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  return prefix + r;
}

export const live = <T extends Base>(list: T[]): T[] => list.filter((x) => !x.deleted);

// ---------------- dados iniciais ----------------

const CATS: Array<[string, Category['kind'], string, string]> = [
  ['Mercado', 'despesa', '🛒', '#16a34a'],
  ['Alimentação', 'despesa', '🍽️', '#f97316'],
  ['Moradia', 'despesa', '🏠', '#6366f1'],
  ['Contas da casa', 'despesa', '💡', '#eab308'],
  ['Transporte', 'despesa', '🚗', '#0ea5e9'],
  ['Saúde', 'despesa', '🩺', '#ef4444'],
  ['Educação', 'despesa', '📚', '#8b5cf6'],
  ['Lazer', 'despesa', '🎉', '#ec4899'],
  ['Compras', 'despesa', '🛍️', '#d946ef'],
  ['Assinaturas', 'despesa', '📺', '#64748b'],
  ['Pets', 'despesa', '🐾', '#a16207'],
  ['Beleza', 'despesa', '💅', '#f43f5e'],
  ['Impostos e taxas', 'despesa', '🧾', '#78716c'],
  ['Dívidas', 'despesa', '💳', '#b91c1c'],
  ['Outros gastos', 'despesa', '📦', '#94a3b8'],
  ['Salário', 'receita', '💼', '#059669'],
  ['Serviços / freelas', 'receita', '🧰', '#0d9488'],
  ['Rendimentos', 'receita', '📈', '#2563eb'],
  ['Presentes', 'receita', '🎁', '#c026d3'],
  ['Outras receitas', 'receita', '💰', '#65a30d'],
];

export function emptyData(): Data {
  return { schema: 1, accounts: [], categories: [], txs: [], recurrences: [], budgets: [], goals: [] };
}

export function seedData(now = Date.now()): Data {
  const d = emptyData();
  d.accounts.push({ id: 'acc_carteira', name: 'Carteira', type: 'carteira', initial: 0, color: '#16a34a', updatedAt: now });
  d.accounts.push({ id: 'acc_banco', name: 'Conta corrente', type: 'corrente', initial: 0, color: '#2563eb', updatedAt: now });
  CATS.forEach(([name, kind, icon, color], i) => {
    d.categories.push({ id: `cat_${i + 1}`, name, kind, icon, color, updatedAt: now });
  });
  return d;
}

// ---------------- saldos ----------------

/** Efeito de um lançamento no saldo de uma conta (centavos). */
export function txEffect(tx: Tx, accountId: string): number {
  if (tx.deleted || !tx.paid) return 0;
  if (tx.type === 'receita') return tx.accountId === accountId ? tx.amount : 0;
  if (tx.type === 'despesa') return tx.accountId === accountId ? -tx.amount : 0;
  let v = 0;
  if (tx.accountId === accountId) v -= tx.amount;
  if (tx.toAccountId === accountId) v += tx.amount;
  return v;
}

export function accountBalance(data: Data, accountId: string, upTo?: ISODate): number {
  const acc = data.accounts.find((a) => a.id === accountId);
  let bal = acc ? acc.initial : 0;
  for (const tx of data.txs) {
    if (upTo && tx.date > upTo) continue;
    bal += txEffect(tx, accountId);
  }
  return bal;
}

export function balances(data: Data): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of data.accounts) out[a.id] = a.initial;
  for (const tx of data.txs) {
    if (tx.deleted || !tx.paid) continue;
    if (tx.type === 'receita') out[tx.accountId] = (out[tx.accountId] ?? 0) + tx.amount;
    else if (tx.type === 'despesa') out[tx.accountId] = (out[tx.accountId] ?? 0) - tx.amount;
    else {
      out[tx.accountId] = (out[tx.accountId] ?? 0) - tx.amount;
      if (tx.toAccountId) out[tx.toAccountId] = (out[tx.toAccountId] ?? 0) + tx.amount;
    }
  }
  return out;
}

export function totalBalance(data: Data): number {
  const b = balances(data);
  return live(data.accounts).filter((a) => !a.archived).reduce((s, a) => s + (b[a.id] ?? 0), 0);
}

// ---------------- resumo do mês ----------------

export interface MonthSummary {
  income: number; // receitas pagas
  expense: number; // despesas pagas
  pendingIncome: number;
  pendingExpense: number;
  result: number; // income - expense
  forecast: number; // incluindo pendentes
}

export function txsInMonth(data: Data, key: string): Tx[] {
  const { start, end } = monthBounds(key);
  return live(data.txs).filter((t) => t.date >= start && t.date <= end);
}

export function monthSummary(data: Data, key: string): MonthSummary {
  const s: MonthSummary = { income: 0, expense: 0, pendingIncome: 0, pendingExpense: 0, result: 0, forecast: 0 };
  for (const t of txsInMonth(data, key)) {
    if (t.type === 'receita') t.paid ? (s.income += t.amount) : (s.pendingIncome += t.amount);
    if (t.type === 'despesa') t.paid ? (s.expense += t.amount) : (s.pendingExpense += t.amount);
  }
  s.result = s.income - s.expense;
  s.forecast = s.income + s.pendingIncome - s.expense - s.pendingExpense;
  return s;
}

export interface CatSlice { categoryId: string; total: number; }

/** Gastos (ou receitas) por categoria no mês, do maior para o menor. Inclui pendentes se pedir. */
export function byCategory(data: Data, key: string, kind: 'despesa' | 'receita' = 'despesa', includePending = true): CatSlice[] {
  const map = new Map<string, number>();
  for (const t of txsInMonth(data, key)) {
    if (t.type !== kind) continue;
    if (!includePending && !t.paid) continue;
    const c = t.categoryId || '_sem';
    map.set(c, (map.get(c) ?? 0) + t.amount);
  }
  return [...map.entries()].map(([categoryId, total]) => ({ categoryId, total })).sort((a, b) => b.total - a.total);
}

export function lastMonths(key: string, n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(shiftMonth(key, -i));
  return out;
}

export function series(data: Data, key: string, n = 6) {
  return lastMonths(key, n).map((m) => {
    const s = monthSummary(data, m);
    return { month: m, income: s.income + s.pendingIncome, expense: s.expense + s.pendingExpense };
  });
}

// ---------------- orçamentos ----------------

export interface BudgetUse { budget: Budget; spent: number; pct: number; status: 'ok' | 'alerta' | 'estourado'; }

export function budgetUse(data: Data, key: string): BudgetUse[] {
  const spentBy = new Map(byCategory(data, key, 'despesa', true).map((s) => [s.categoryId, s.total]));
  return live(data.budgets)
    .filter((b) => data.categories.some((c) => c.id === b.categoryId && !c.deleted))
    .map((budget) => {
      const spent = spentBy.get(budget.categoryId) ?? 0;
      const pct = budget.amount > 0 ? spent / budget.amount : 0;
      const status: BudgetUse['status'] = pct > 1 ? 'estourado' : pct >= 0.8 ? 'alerta' : 'ok';
      return { budget, spent, pct, status };
    })
    .sort((a, b) => b.pct - a.pct);
}

// ---------------- recorrências ----------------

/** Datas de ocorrência de uma recorrência entre start e until (inclusive). */
export function occurrences(rec: Pick<Recurrence, 'freq' | 'start' | 'end'>, until: ISODate, max = 500): ISODate[] {
  const out: ISODate[] = [];
  if (!isValidISO(rec.start)) return out;
  const anchor = parseISO(rec.start).getDate();
  const stop = rec.end && rec.end < until ? rec.end : until;
  for (let i = 0; i < max; i++) {
    let d: ISODate;
    if (rec.freq === 'semanal') d = addDays(rec.start, i * 7);
    else if (rec.freq === 'anual') d = addMonths(rec.start, i * 12, anchor);
    else d = addMonths(rec.start, i, anchor);
    if (d > stop) break;
    out.push(d);
  }
  return out;
}

export const recTxId = (recId: string, date: ISODate) => `rec_${recId}_${date}`;

/**
 * Cria os lançamentos das recorrências até o fim do mês atual (ou até "until").
 * Os IDs são determinísticos: dois aparelhos geram o mesmo lançamento sem duplicar.
 * Lançamentos já existentes (mesmo apagados) não são recriados.
 */
export function materializeRecurrences(data: Data, until?: ISODate, now = Date.now()): { data: Data; created: number } {
  const limit = until ?? monthBounds(monthKey(today())).end;
  const existing = new Set(data.txs.map((t) => t.id));
  const added: Tx[] = [];
  for (const rec of live(data.recurrences)) {
    for (const date of occurrences(rec, limit)) {
      const id = recTxId(rec.id, date);
      if (existing.has(id)) continue;
      existing.add(id);
      added.push({
        id, type: rec.type, amount: rec.amount, date, accountId: rec.accountId, toAccountId: rec.toAccountId,
        categoryId: rec.categoryId, desc: rec.desc, paid: false, recurrenceId: rec.id, updatedAt: now,
      });
    }
  }
  if (!added.length) return { data, created: 0 };
  return { data: { ...data, txs: [...data.txs, ...added] }, created: added.length };
}

export function nextOccurrence(rec: Recurrence, from = today()): ISODate | null {
  const list = occurrences(rec, addMonths(from, rec.freq === 'anual' ? 13 : 2));
  return list.find((d) => d >= from) ?? null;
}

// ---------------- parcelamento ----------------

/** Divide uma compra em N parcelas mensais. A diferença de centavos vai na 1ª parcela. */
export function makeInstallments(base: Omit<Tx, 'id' | 'installment' | 'updatedAt'>, total: number, now = Date.now()): Tx[] {
  const n = Math.max(1, Math.min(120, Math.floor(total)));
  const group = uid('p');
  const each = Math.floor(base.amount / n);
  const rest = base.amount - each * n;
  const anchor = parseISO(base.date).getDate();
  const out: Tx[] = [];
  for (let i = 0; i < n; i++) {
    const date = addMonths(base.date, i, anchor);
    out.push({
      ...base, id: `${group}_${i + 1}`, amount: each + (i === 0 ? rest : 0), date,
      paid: i === 0 ? base.paid : date <= today() ? base.paid : false,
      desc: base.desc, installment: { group, n: i + 1, total: n }, updatedAt: now,
    });
  }
  return out;
}

// ---------------- contas a pagar / receber ----------------

export function upcoming(data: Data, days = 30, from = today()): Tx[] {
  const until = addDays(from, days);
  return live(data.txs)
    .filter((t) => !t.paid && t.date <= until && t.type !== 'transferencia')
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function overdue(data: Data, from = today()): Tx[] {
  return live(data.txs).filter((t) => !t.paid && t.date < from && t.type !== 'transferencia');
}

// ---------------- metas ----------------

export function goalProgress(g: Goal, from = today()) {
  const pct = g.target > 0 ? Math.min(1, g.saved / g.target) : 0;
  const left = Math.max(0, g.target - g.saved);
  let perMonth: number | null = null;
  if (g.deadline && left > 0) {
    const a = parseISO(from), b = parseISO(g.deadline);
    const months = Math.max(1, (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()));
    perMonth = Math.ceil(left / months);
  }
  return { pct, left, perMonth };
}

// ---------------- busca ----------------

export function searchTxs(data: Data, q: string, catName: (id?: string) => string): Tx[] {
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const nq = norm(q.trim());
  return live(data.txs)
    .filter((t) => !nq || norm(`${t.desc} ${t.notes ?? ''} ${catName(t.categoryId)}`).includes(nq))
    .sort((a, b) => (b.date === a.date ? b.updatedAt - a.updatedAt : b.date.localeCompare(a.date)));
}

// ---------------- mesclagem entre aparelhos ----------------

function newer<T extends Base>(a: T, b: T): T {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? a : b;
  // empate: escolha determinística para todos os aparelhos chegarem ao mesmo resultado
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}

/** Junta dois conjuntos de dados registro a registro (vence a alteração mais recente). */
export function mergeData(a: Data, b: Data): Data {
  const out = emptyData();
  for (const col of COLLECTIONS) {
    const map = new Map<string, Base>();
    for (const item of (a[col] as Base[]) ?? []) map.set(item.id, item);
    for (const item of (b[col] as Base[]) ?? []) {
      const cur = map.get(item.id);
      map.set(item.id, cur ? newer(cur, item) : item);
    }
    (out[col] as Base[]) = [...map.values()].sort((x, y) => x.id.localeCompare(y.id));
  }
  return out;
}

/** Remove lápides antigas (mais de 180 dias) para o arquivo não crescer para sempre. */
export function compact(data: Data, now = Date.now()): Data {
  const limit = now - 180 * 86400000;
  const out = { ...data } as Data;
  for (const col of COLLECTIONS) {
    (out[col] as Base[]) = (data[col] as Base[]).filter((x) => !(x.deleted && x.updatedAt < limit && !x.id.startsWith('rec_')));
  }
  return out;
}

// ---------------- validação de backup ----------------

export function isData(x: unknown): x is Data {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return o.schema === 1 && COLLECTIONS.every((c) => Array.isArray(o[c]));
}

/** Confere e normaliza um backup importado. Lança erro com mensagem clara. */
export function sanitizeImport(raw: unknown): Data {
  const obj = (raw && typeof raw === 'object' && 'data' in (raw as object)) ? (raw as { data: unknown }).data : raw;
  if (!isData(obj)) throw new Error('Este arquivo não é um backup do Meu Bolso.');
  const out = emptyData();
  for (const col of COLLECTIONS) {
    (out[col] as Base[]) = (obj[col] as Base[]).filter(
      (x) => x && typeof x.id === 'string' && typeof x.updatedAt === 'number',
    );
  }
  out.txs = out.txs.filter((t) => Number.isInteger(t.amount) && t.amount >= 0 && isValidISO(t.date));
  return out;
}

// ---------------- CSV ----------------

export function toCSV(data: Data, txs: Tx[]): string {
  const cat = (id?: string) => data.categories.find((c) => c.id === id)?.name ?? '';
  const acc = (id?: string) => data.accounts.find((a) => a.id === id)?.name ?? '';
  const esc = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const rows = [['Data', 'Tipo', 'Descrição', 'Categoria', 'Conta', 'Conta destino', 'Valor', 'Situação', 'Parcela', 'Observações']];
  for (const t of [...txs].sort((a, b) => a.date.localeCompare(b.date))) {
    const signed = t.type === 'despesa' ? -t.amount : t.amount;
    rows.push([
      t.date.split('-').reverse().join('/'), t.type, t.desc, cat(t.categoryId), acc(t.accountId), acc(t.toAccountId),
      (signed / 100).toFixed(2).replace('.', ','), t.paid ? 'pago' : 'pendente',
      t.installment ? `${t.installment.n}/${t.installment.total}` : '', t.notes ?? '',
    ]);
  }
  return '﻿' + rows.map((r) => r.map(esc).join(';')).join('\r\n');
}

// ---------------- utilidades de coleção ----------------

export function upsert<K extends CollectionName>(data: Data, col: K, item: Data[K][number], now = Date.now()): Data {
  const list = data[col] as Base[];
  const next = { ...(item as Base), updatedAt: now };
  const idx = list.findIndex((x) => x.id === next.id);
  const copy = [...list];
  if (idx >= 0) copy[idx] = next; else copy.push(next);
  return { ...data, [col]: copy } as Data;
}

export function remove<K extends CollectionName>(data: Data, col: K, id: string, now = Date.now()): Data {
  const list = (data[col] as Base[]).map((x) => (x.id === id ? { ...x, deleted: true, updatedAt: now } : x));
  return { ...data, [col]: list } as Data;
}

export type { Account, Budget, Category, Freq, Goal, Recurrence, Tx };

/** Desfaz: volta os registros que mudaram para como estavam em "before" (com data nova, para vencer na sincronização). */
export function restore(current: Data, before: Data, now = Date.now()): Data {
  const out = { ...current } as Data;
  for (const col of COLLECTIONS) {
    const prev = new Map((before[col] as Base[]).map((x) => [x.id, x]));
    (out[col] as Base[]) = (current[col] as Base[]).map((x) => {
      const p = prev.get(x.id);
      if (!p) return { ...x, deleted: true, updatedAt: now };
      return JSON.stringify(p) === JSON.stringify(x) ? x : { ...p, updatedAt: now };
    });
  }
  return out;
}

import { describe, expect, it } from 'vitest';
import {
  accountBalance, balances, budgetUse, byCategory, compact, emptyData, goalProgress, makeInstallments, materializeRecurrences,
  mergeData, monthSummary, occurrences, overdue, recTxId, remove, restore, sanitizeImport, searchTxs, seedData, toCSV, totalBalance, upsert,
} from '../../src/domain/logic';
import { addMonths, brl, monthBounds, parseMoney, shiftMonth, today, isValidISO } from '../../src/domain/money';
import type { Data, Tx } from '../../src/domain/types';

const tx = (p: Partial<Tx>): Tx => ({
  id: Math.random().toString(36).slice(2), type: 'despesa', amount: 1000, date: '2026-12-05', accountId: 'acc_banco',
  desc: 'x', paid: true, updatedAt: 1, ...p,
});

function base(): Data {
  const d = seedData(1);
  d.accounts = d.accounts.map((a) => (a.id === 'acc_banco' ? { ...a, initial: 100000 } : a));
  return d;
}

describe('dinheiro', () => {
  it('interpreta valores digitados no padrão brasileiro', () => {
    expect(parseMoney('50')).toBe(5000);
    expect(parseMoney('50,5')).toBe(5050);
    expect(parseMoney('1.234,56')).toBe(123456);
    expect(parseMoney('R$ 10,00')).toBe(1000);
    expect(parseMoney('1234.56')).toBe(123456);
    expect(parseMoney('1.234')).toBe(123400);
    expect(parseMoney('1,234.56')).toBe(123456);
    expect(parseMoney('-25,90')).toBe(-2590);
    expect(parseMoney('abc')).toBeNull();
    expect(parseMoney('')).toBeNull();
    expect(parseMoney('1.2.3,4.5')).toBeNull();
  });
  it('formata em reais', () => {
    expect(brl(123456)).toBe('R$ 1.234,56');
    expect(brl(-500)).toMatch(/-R\$ 5,00|R\$ -5,00/);
  });
  it('soma meses respeitando fim de mês', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-01-31', 2, 31)).toBe('2026-03-31');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(monthBounds('2026-02')).toEqual({ start: '2026-02-01', end: '2026-02-28' });
    expect(isValidISO('2026-02-30')).toBe(false);
    expect(isValidISO('2026-02-28')).toBe(true);
  });
});

describe('saldos e resumo', () => {
  it('calcula saldos com receitas, despesas, transferências e pendentes', () => {
    const d = base();
    d.txs.push(tx({ type: 'receita', amount: 500000 }));
    d.txs.push(tx({ type: 'despesa', amount: 12000 }));
    d.txs.push(tx({ type: 'despesa', amount: 99999, paid: false })); // pendente não mexe no saldo
    d.txs.push(tx({ type: 'transferencia', amount: 20000, toAccountId: 'acc_carteira' }));
    d.txs.push(tx({ type: 'despesa', amount: 7000, deleted: true })); // apagado
    const b = balances(d);
    expect(b.acc_banco).toBe(100000 + 500000 - 12000 - 20000);
    expect(b.acc_carteira).toBe(20000);
    expect(accountBalance(d, 'acc_banco')).toBe(b.acc_banco);
    expect(totalBalance(d)).toBe(100000 + 500000 - 12000);
    const s = monthSummary(d, '2026-12');
    expect(s).toMatchObject({ income: 500000, expense: 12000, pendingExpense: 99999, result: 488000 });
    expect(s.forecast).toBe(500000 - 12000 - 99999);
  });

  it('agrupa por categoria e calcula orçamento', () => {
    let d = base();
    d.txs.push(tx({ categoryId: 'cat_1', amount: 30000 }), tx({ categoryId: 'cat_1', amount: 15000 }), tx({ categoryId: 'cat_2', amount: 5000 }));
    d.txs.push(tx({ categoryId: 'cat_1', amount: 99000, date: '2026-11-30' })); // outro mês
    const cats = byCategory(d, '2026-12');
    expect(cats[0]).toEqual({ categoryId: 'cat_1', total: 45000 });
    d = upsert(d, 'budgets', { id: 'b1', categoryId: 'cat_1', amount: 50000, updatedAt: 0 });
    d = upsert(d, 'budgets', { id: 'b2', categoryId: 'cat_2', amount: 4000, updatedAt: 0 });
    const u = budgetUse(d, '2026-12');
    expect(u.find((x) => x.budget.id === 'b1')?.status).toBe('alerta');
    expect(u.find((x) => x.budget.id === 'b2')?.status).toBe('estourado');
    expect(u[0].budget.id).toBe('b2'); // mais estourado primeiro
  });

  it('lista atrasados', () => {
    const d = base();
    d.txs.push(tx({ paid: false, date: '2020-01-01' }), tx({ paid: false, date: '2999-01-01' }));
    expect(overdue(d).length).toBe(1);
  });
});

describe('recorrências e parcelas', () => {
  it('gera ocorrências mensais, semanais e anuais', () => {
    expect(occurrences({ freq: 'mensal', start: '2026-01-31' }, '2026-04-30')).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
    expect(occurrences({ freq: 'semanal', start: '2026-12-01' }, '2026-12-20')).toEqual(['2026-12-01', '2026-12-08', '2026-12-15']);
    expect(occurrences({ freq: 'anual', start: '2024-02-29' }, '2026-12-31')).toEqual(['2024-02-29', '2025-02-28', '2026-02-28']);
    expect(occurrences({ freq: 'mensal', start: '2026-01-10', end: '2026-02-15' }, '2026-12-31')).toEqual(['2026-01-10', '2026-02-10']);
  });

  it('materializa sem duplicar e respeita lançamentos apagados', () => {
    let d = base();
    d = upsert(d, 'recurrences', { id: 'r1', type: 'despesa', amount: 15000, accountId: 'acc_banco', desc: 'Internet', freq: 'mensal', start: '2026-10-10', updatedAt: 0 });
    const r1 = materializeRecurrences(d, '2026-12-31');
    expect(r1.created).toBe(3);
    const r2 = materializeRecurrences(r1.data, '2026-12-31');
    expect(r2.created).toBe(0);
    const apagado = remove(r1.data, 'txs', recTxId('r1', '2026-11-10'));
    expect(materializeRecurrences(apagado, '2026-12-31').created).toBe(0);
    // dois aparelhos geram os mesmos IDs
    const outro = materializeRecurrences(d, '2026-12-31').data;
    expect(outro.txs.map((t) => t.id).sort()).toEqual(r1.data.txs.map((t) => t.id).sort());
  });

  it('divide parcelas com os centavos certos', () => {
    const list = makeInstallments({ type: 'despesa', amount: 10000, date: '2026-01-31', accountId: 'acc_banco', desc: 'Celular', paid: true }, 3);
    expect(list.map((t) => t.amount)).toEqual([3334, 3333, 3333]);
    expect(list.reduce((s, t) => s + t.amount, 0)).toBe(10000);
    expect(list.map((t) => t.date)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31']);
    expect(list[2].installment).toMatchObject({ n: 3, total: 3 });
  });
});

describe('sincronização (mesclagem)', () => {
  it('vence a alteração mais recente de cada registro', () => {
    const a = base();
    const b = base();
    a.txs.push(tx({ id: 't1', desc: 'antigo', updatedAt: 10 }));
    b.txs.push(tx({ id: 't1', desc: 'novo', updatedAt: 20 }));
    a.txs.push(tx({ id: 'só-no-a', updatedAt: 5 }));
    b.txs.push(tx({ id: 'só-no-b', updatedAt: 5 }));
    const m = mergeData(a, b);
    expect(m.txs.find((t) => t.id === 't1')?.desc).toBe('novo');
    expect(m.txs.some((t) => t.id === 'só-no-a') && m.txs.some((t) => t.id === 'só-no-b')).toBe(true);
    expect(JSON.stringify(mergeData(a, b))).toBe(JSON.stringify(mergeData(b, a))); // ordem não importa
  });

  it('apagar em um aparelho apaga no outro', () => {
    const a = base();
    a.txs.push(tx({ id: 't1', updatedAt: 10 }));
    const b = remove(a, 'txs', 't1', 20);
    expect(mergeData(a, b).txs.find((t) => t.id === 't1')?.deleted).toBe(true);
  });

  it('compacta lápides antigas', () => {
    const d = base();
    d.txs.push(tx({ id: 'velho', deleted: true, updatedAt: 1 }), tx({ id: 'rec_x_2020-01-01', deleted: true, updatedAt: 1 }));
    const c = compact(d, Date.now());
    expect(c.txs.some((t) => t.id === 'velho')).toBe(false);
    expect(c.txs.some((t) => t.id.startsWith('rec_'))).toBe(true); // mantém para não recriar recorrência
  });

  it('desfaz alterações', () => {
    const before = base();
    before.txs.push(tx({ id: 't1', updatedAt: 1 }));
    const after = remove(before, 'txs', 't1', 50);
    const back = restore(after, before, 60);
    const t1 = back.txs.find((t) => t.id === 't1')!;
    expect(t1.deleted).toBeFalsy();
    expect(t1.updatedAt).toBe(60);
  });
});

describe('backup, busca, metas e CSV', () => {
  it('valida backup importado', () => {
    const d = base();
    d.txs.push(tx({ id: 'ok' }), { ...tx({ id: 'ruim' }), amount: 1.5 } as Tx);
    const imported = sanitizeImport({ app: 'meu-bolso', data: d });
    expect(imported.txs.map((t) => t.id)).toEqual(['ok']);
    expect(() => sanitizeImport({ foo: 1 })).toThrow(/backup/);
    expect(() => sanitizeImport(emptyData())).not.toThrow();
  });

  it('busca sem acento e por categoria', () => {
    const d = base();
    d.txs.push(tx({ desc: 'Padaria São João', categoryId: 'cat_2' }), tx({ desc: 'Uber', categoryId: 'cat_5' }));
    const name = (id?: string) => d.categories.find((c) => c.id === id)?.name ?? '';
    expect(searchTxs(d, 'sao joao', name).length).toBe(1);
    expect(searchTxs(d, 'transporte', name)[0].desc).toBe('Uber');
  });

  it('calcula quanto guardar por mês numa meta', () => {
    const p = goalProgress({ id: 'g', name: 'Reserva', target: 120000, saved: 20000, deadline: '2027-10-05', icon: '', color: '', updatedAt: 0 }, '2026-12-05');
    expect(p.left).toBe(100000);
    expect(p.perMonth).toBe(10000);
    expect(p.pct).toBeCloseTo(1 / 6);
  });

  it('exporta CSV com ponto e vírgula e valores brasileiros', () => {
    const d = base();
    d.txs.push(tx({ desc: 'Mercado; feira', amount: 12345, categoryId: 'cat_1' }));
    const csv = toCSV(d, d.txs);
    expect(csv.startsWith('﻿Data;Tipo')).toBe(true);
    expect(csv).toContain('"Mercado; feira"');
    expect(csv).toContain('-123,45');
    expect(csv).toContain('05/12/2026');
  });

  it('hoje é uma data válida', () => {
    expect(isValidISO(today())).toBe(true);
  });
});

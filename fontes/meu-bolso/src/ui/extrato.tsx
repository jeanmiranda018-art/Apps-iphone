import { useState } from 'preact/hooks';
import { live, monthSummary, searchTxs, toCSV } from '../domain/logic';
import { dateLabel, monthBounds } from '../domain/money';
import type { Tx } from '../domain/types';
import { useStore } from '../store';
import { Empty, Icon, Money, useUI } from './common';
import { MonthBar, TxRow, catOf } from './home';
import { download } from './util';

type Filter = 'todos' | 'despesa' | 'receita' | 'transferencia' | 'pendentes';

export function Extrato({ initialFilter }: { initialFilter?: string }) {
  const st = useStore();
  const ui = useUI();
  const data = st.data;
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>((initialFilter as Filter) || 'todos');
  const [acc, setAcc] = useState('');
  const { start, end } = monthBounds(ui.month);
  const searching = q.trim().length > 0;

  let list = searchTxs(data, q, (id) => catOf(data, id)?.name ?? '');
  if (!searching && filter !== 'pendentes') list = list.filter((t) => t.date >= start && t.date <= end);
  if (filter === 'pendentes') list = list.filter((t) => !t.paid && t.type !== 'transferencia' && t.date <= end);
  else if (filter !== 'todos') list = list.filter((t) => t.type === filter);
  if (acc) list = list.filter((t) => t.accountId === acc || t.toAccountId === acc);

  const groups = new Map<string, Tx[]>();
  for (const t of list) {
    if (!groups.has(t.date)) groups.set(t.date, []);
    groups.get(t.date)!.push(t);
  }
  const sum = monthSummary(data, ui.month);
  const dayTotal = (txs: Tx[]) => txs.reduce((s, t) => s + (t.type === 'receita' ? t.amount : t.type === 'despesa' ? -t.amount : 0), 0);

  return (
    <div class="page">
      <h1 class="page-title">Extrato</h1>
      <div class="search">
        <Icon n="search" size={18} />
        <input type="search" placeholder="Buscar em todos os lançamentos" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} aria-label="Buscar" />
      </div>
      {!searching && <MonthBar />}
      <div class="filters" role="toolbar" aria-label="Filtros">
        {([['todos', 'Todos'], ['despesa', 'Despesas'], ['receita', 'Receitas'], ['transferencia', 'Transferências'], ['pendentes', 'Pendentes']] as Array<[Filter, string]>).map(([v, t]) => (
          <button key={v} class={`chip ${filter === v ? 'on' : ''}`} aria-pressed={filter === v} onClick={() => setFilter(v)}>{t}</button>
        ))}
        <select class="chip" value={acc} onChange={(e) => setAcc((e.target as HTMLSelectElement).value)} aria-label="Filtrar por conta">
          <option value="">Todas as contas</option>
          {live(data.accounts).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>

      {!searching && filter === 'todos' && !acc && (
        <div class="mini-sum">
          <span>Entradas <Money v={sum.income + sum.pendingIncome} cls="inc" /></span>
          <span>Saídas <Money v={sum.expense + sum.pendingExpense} cls="exp" /></span>
        </div>
      )}

      {list.length === 0 ? (
        <Empty icon="list" title={searching ? 'Nada encontrado' : 'Nenhum lançamento aqui'} text={searching ? 'Tente outra palavra.' : 'Toque no + para lançar.'} />
      ) : (
        [...groups.entries()].map(([date, txs]) => (
          <section class="day" key={date}>
            <div class="day-head"><span>{dateLabel(date)}</span><Money v={dayTotal(txs)} sign /></div>
            <div class="tx-list card flat">{txs.map((t) => <TxRow tx={t} key={t.id} />)}</div>
          </section>
        ))
      )}

      {list.length > 0 && (
        <button class="btn ghost center" onClick={() => { download(`meu-bolso-${searching ? 'busca' : ui.month}.csv`, toCSV(data, list), 'text/csv;charset=utf-8'); ui.toast('Planilha CSV exportada'); }}>
          <Icon n="download" size={18} /> Exportar esta lista (CSV)
        </button>
      )}
    </div>
  );
}

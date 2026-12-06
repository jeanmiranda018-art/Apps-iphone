import { balances, budgetUse, byCategory, live, monthSummary, overdue, series, totalBalance, upcoming } from '../domain/logic';
import { cap, dateLabel, monthKey, monthLabel, shiftMonth, today } from '../domain/money';
import type { Data, Tx } from '../domain/types';
import { store, useStore } from '../store';
import { Bars, Donut, Empty, Icon, Money, Progress, useUI } from './common';
import { togglePaid } from './editor';

export const catOf = (data: Data, id?: string) => data.categories.find((c) => c.id === id);
export const accOf = (data: Data, id?: string) => data.accounts.find((a) => a.id === id);

export function MonthBar() {
  const ui = useUI();
  const isNow = ui.month === monthKey(today());
  return (
    <div class="monthbar">
      <button class="icon-btn" onClick={() => ui.setMonth(shiftMonth(ui.month, -1))} aria-label="Mês anterior"><Icon n="left" /></button>
      <button class="month-name" onClick={() => ui.setMonth(monthKey(today()))} title="Voltar para o mês atual">
        {cap(monthLabel(ui.month))}{!isNow && <small>toque para voltar ao mês atual</small>}
      </button>
      <button class="icon-btn" onClick={() => ui.setMonth(shiftMonth(ui.month, 1))} aria-label="Próximo mês"><Icon n="right" /></button>
    </div>
  );
}

export function TxRow({ tx, showDate = false }: { tx: Tx; showDate?: boolean }) {
  const ui = useUI();
  const data = store.data;
  const cat = catOf(data, tx.categoryId);
  const acc = accOf(data, tx.accountId);
  const to = accOf(data, tx.toAccountId);
  const late = !tx.paid && tx.date < today();
  const signed = tx.type === 'despesa' ? -tx.amount : tx.type === 'receita' ? tx.amount : 0;
  return (
    <div class={`tx ${tx.paid ? '' : 'pending'}`}>
      <button class="tx-main" onClick={() => ui.openEditor({ tx })} aria-label={`Editar ${tx.desc}`}>
        <span class="tx-ic" style={{ '--c': tx.type === 'transferencia' ? '#64748b' : cat?.color ?? '#94a3b8' }}>
          {tx.type === 'transferencia' ? '⇄' : cat?.icon ?? (tx.type === 'receita' ? '💰' : '📦')}
        </span>
        <span class="tx-txt">
          <strong>{tx.desc}{tx.installment && <em> {tx.installment.n}/{tx.installment.total}</em>}</strong>
          <small>
            {showDate && `${dateLabel(tx.date)} • `}
            {tx.type === 'transferencia' ? `${acc?.name ?? '?'} → ${to?.name ?? '?'}` : `${cat?.name ?? 'Sem categoria'} • ${acc?.name ?? '?'}`}
            {tx.recurrenceId && ' • fixo'}
          </small>
        </span>
        <span class={`tx-val ${tx.type}`}>
          {tx.type === 'transferencia' ? <Money v={tx.amount} /> : <Money v={signed} sign />}
          {!tx.paid && <small class={late ? 'late' : ''}>{late ? 'atrasado' : tx.type === 'receita' ? 'a receber' : 'a pagar'}</small>}
        </span>
      </button>
      <button class={`tx-check ${tx.paid ? 'on' : ''}`} onClick={() => { togglePaid(tx); ui.toast(tx.paid ? 'Marcado como pendente' : tx.type === 'receita' ? 'Marcado como recebido' : 'Marcado como pago'); }}
        aria-label={tx.paid ? 'Marcar como pendente' : 'Marcar como pago'} aria-pressed={tx.paid}>
        <Icon n="check" size={16} stroke={3} />
      </button>
    </div>
  );
}

export function Home() {
  const st = useStore();
  const ui = useUI();
  const data = st.data;
  const key = ui.month;
  const sum = monthSummary(data, key);
  const bal = balances(data);
  const accounts = live(data.accounts).filter((a) => !a.archived);
  const cats = byCategory(data, key, 'despesa', true);
  const totalCats = cats.reduce((s, c) => s + c.total, 0);
  const late = overdue(data);
  const next = upcoming(data, 15).slice(0, 5);
  const budgets = budgetUse(data, key).slice(0, 4);
  const hist = series(data, key, 6).map((m) => ({ label: monthLabel(m.month, true), a: m.income, b: m.expense }));
  const noTx = live(data.txs).length === 0;

  return (
    <div class="page">
      <section class="hero">
        <div class="hero-top">
          <span>Saldo em contas</span>
          <button class="icon-btn light" onClick={() => st.setPrefs({ hideValues: !st.prefs.hideValues })} aria-label={st.prefs.hideValues ? 'Mostrar valores' : 'Esconder valores'}>
            <Icon n={st.prefs.hideValues ? 'eyeoff' : 'eye'} size={20} />
          </button>
        </div>
        <div class="hero-total" data-testid="saldo-total"><Money v={totalBalance(data)} /></div>
        <div class="hero-split">
          <div><small>Receitas de {monthLabel(key, true)}</small><Money v={sum.income + sum.pendingIncome} cls="inc" /></div>
          <div><small>Despesas de {monthLabel(key, true)}</small><Money v={sum.expense + sum.pendingExpense} cls="exp" /></div>
        </div>
      </section>

      <MonthBar />

      {noTx && (
        <div class="card welcome">
          <h3>Bem-vinda ao Meu Bolso 👋</h3>
          <p>Comece ajustando o saldo das suas contas e lançando seus gastos. Tudo fica salvo neste aparelho e funciona sem internet.</p>
          <div class="actions">
            <button class="btn" onClick={() => ui.go('#/mais/contas')}>Ajustar contas</button>
            <button class="btn primary" onClick={() => ui.openEditor()}>Primeiro lançamento</button>
          </div>
        </div>
      )}

      {late.length > 0 && (
        <button class="card alert" onClick={() => ui.go('#/extrato?f=pendentes')}>
          <Icon n="alert" /> <span><strong>{late.length} {late.length === 1 ? 'conta atrasada' : 'contas atrasadas'}</strong> — toque para ver</span>
        </button>
      )}

      <section class="card">
        <div class="card-head"><h3>Resultado do mês</h3></div>
        <div class="kpis">
          <div><small>Já entrou</small><Money v={sum.income} cls="inc" /></div>
          <div><small>Já saiu</small><Money v={sum.expense} cls="exp" /></div>
          <div><small>Sobra até agora</small><Money v={sum.result} cls={sum.result >= 0 ? 'inc' : 'exp'} /></div>
          <div><small>Previsão do mês</small><Money v={sum.forecast} cls={sum.forecast >= 0 ? 'inc' : 'exp'} /></div>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>Contas</h3><button class="link" onClick={() => ui.go('#/mais/contas')}>Gerenciar</button></div>
        {accounts.length === 0 ? <p class="muted">Nenhuma conta.</p> : (
          <ul class="acc-list">
            {accounts.map((a) => (
              <li key={a.id}>
                <span class="dot" style={{ background: a.color }} />
                <span class="grow">{a.name}<small>{ACC_LABEL[a.type]}</small></span>
                <Money v={bal[a.id] ?? 0} cls={(bal[a.id] ?? 0) < 0 ? 'exp' : ''} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section class="card">
        <div class="card-head"><h3>Gastos por categoria</h3></div>
        {cats.length === 0 ? <Empty icon="chart" title="Sem gastos neste mês" /> : (
          <div class="donut-row">
            <Donut slices={cats.map((c) => ({ value: c.total, color: catOf(data, c.categoryId)?.color ?? '#94a3b8' }))}
              center={<><small>Total</small><Money v={totalCats} /></>} />
            <ul class="legend">
              {cats.slice(0, 6).map((c) => {
                const cat = catOf(data, c.categoryId);
                return (
                  <li key={c.categoryId}>
                    <span class="dot" style={{ background: cat?.color ?? '#94a3b8' }} />
                    <span class="grow">{cat ? `${cat.icon} ${cat.name}` : 'Sem categoria'}</span>
                    <span class="pct">{Math.round((c.total / totalCats) * 100)}%</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {budgets.length > 0 && (
        <section class="card">
          <div class="card-head"><h3>Orçamentos</h3><button class="link" onClick={() => ui.go('#/planejar')}>Ver todos</button></div>
          {budgets.map((b) => {
            const cat = catOf(data, b.budget.categoryId);
            return (
              <div class="budget" key={b.budget.id}>
                <div class="budget-top"><span>{cat?.icon} {cat?.name}</span><span><Money v={b.spent} /> de <Money v={b.budget.amount} /></span></div>
                <Progress pct={b.pct} status={b.status} />
              </div>
            );
          })}
        </section>
      )}

      <section class="card">
        <div class="card-head"><h3>Próximos vencimentos</h3><button class="link" onClick={() => ui.go('#/extrato?f=pendentes')}>Ver tudo</button></div>
        {next.length === 0 ? <p class="muted">Nada pendente nos próximos 15 dias. 🎉</p> : (
          <div class="tx-list">{next.map((t) => <TxRow tx={t} key={t.id} showDate />)}</div>
        )}
      </section>

      <section class="card">
        <div class="card-head"><h3>Últimos 6 meses</h3><span class="legend-inline"><i class="inc" /> receitas <i class="exp" /> despesas</span></div>
        <Bars data={hist} />
      </section>
    </div>
  );
}

export const ACC_LABEL: Record<string, string> = {
  corrente: 'Conta corrente', poupanca: 'Poupança', carteira: 'Dinheiro', cartao: 'Cartão de crédito', investimento: 'Investimento',
};

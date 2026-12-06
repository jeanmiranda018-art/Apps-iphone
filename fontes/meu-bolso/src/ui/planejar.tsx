import { useState } from 'preact/hooks';
import { budgetUse, goalProgress, live, nextOccurrence, remove, uid, upsert } from '../domain/logic';
import { brl, centsToInput, dateLabel, monthLabel, parseMoney, today } from '../domain/money';
import type { Budget, Freq, Goal, Recurrence } from '../domain/types';
import { store, useStore } from '../store';
import { Empty, Icon, Money, Progress, Segmented, Sheet, useUI } from './common';
import { MonthBar, catOf, accOf } from './home';

type Tab = 'orcamentos' | 'metas' | 'fixos';

export function Planejar() {
  const st = useStore();
  const [tab, setTab] = useState<Tab>('orcamentos');
  return (
    <div class="page">
      <h1 class="page-title">Planejar</h1>
      <Segmented label="Seção" value={tab} onChange={setTab} options={[['orcamentos', 'Orçamentos'], ['metas', 'Metas'], ['fixos', 'Fixos']]} />
      {tab === 'orcamentos' && <Orcamentos key={st.data.budgets.length} />}
      {tab === 'metas' && <Metas />}
      {tab === 'fixos' && <Fixos />}
    </div>
  );
}

// ---------------- orçamentos ----------------

function Orcamentos() {
  const ui = useUI();
  const data = store.data;
  const [edit, setEdit] = useState<Budget | 'novo' | null>(null);
  const uses = budgetUse(data, ui.month);
  const total = uses.reduce((s, u) => s + u.budget.amount, 0);
  const spent = uses.reduce((s, u) => s + u.spent, 0);
  return (
    <>
      <MonthBar />
      {uses.length === 0 ? (
        <Empty icon="target" title="Nenhum orçamento" text="Defina quanto quer gastar por mês em cada categoria. O app avisa quando chegar perto do limite."
          action={<button class="btn primary" onClick={() => setEdit('novo')}>Criar orçamento</button>} />
      ) : (
        <>
          <section class="card">
            <div class="budget-top big"><span>Total planejado em {monthLabel(ui.month, true)}</span><span><Money v={spent} /> de <Money v={total} /></span></div>
            <Progress pct={total ? spent / total : 0} status={spent > total ? 'estourado' : spent > total * 0.8 ? 'alerta' : 'ok'} />
          </section>
          <section class="card">
            {uses.map((u) => {
              const cat = catOf(data, u.budget.categoryId);
              const left = u.budget.amount - u.spent;
              return (
                <button class="budget as-btn" key={u.budget.id} onClick={() => setEdit(u.budget)}>
                  <div class="budget-top"><span>{cat?.icon} {cat?.name}</span><span><Money v={u.spent} /> de <Money v={u.budget.amount} /></span></div>
                  <Progress pct={u.pct} status={u.status} />
                  <small class={left < 0 ? 'exp' : 'muted'}>{left >= 0 ? `Ainda pode gastar ${store.prefs.hideValues ? '•••' : brl(left)}` : `Passou ${store.prefs.hideValues ? '•••' : brl(-left)} do limite`}</small>
                </button>
              );
            })}
          </section>
          <button class="btn ghost center" onClick={() => setEdit('novo')}><Icon n="plus" size={18} /> Novo orçamento</button>
        </>
      )}
      {edit && <BudgetEditor budget={edit === 'novo' ? undefined : edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function BudgetEditor({ budget, onClose }: { budget?: Budget; onClose: () => void }) {
  const ui = useUI();
  const data = store.data;
  const used = new Set(live(data.budgets).map((b) => b.categoryId));
  const cats = live(data.categories).filter((c) => c.kind === 'despesa' && (!used.has(c.id) || c.id === budget?.categoryId));
  const [cat, setCat] = useState(budget?.categoryId ?? cats[0]?.id ?? '');
  const [val, setVal] = useState(budget ? centsToInput(budget.amount) : '');
  const [err, setErr] = useState('');
  return (
    <Sheet title={budget ? 'Editar orçamento' : 'Novo orçamento'} onClose={onClose}>
      <form class="editor" onSubmit={(e) => {
        e.preventDefault();
        const v = parseMoney(val);
        if (!cat) return setErr('Escolha uma categoria.');
        if (!v || v <= 0) return setErr('Informe o limite mensal.');
        store.commit((s) => upsert(s, 'budgets', { id: budget?.id ?? uid('b'), categoryId: cat, amount: v, updatedAt: 0 }));
        ui.toast('Orçamento salvo');
        onClose();
      }}>
        <label class="field"><span>Categoria</span>
          <select value={cat} onChange={(e) => setCat((e.target as HTMLSelectElement).value)} name="categoria">
            {cats.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
          </select>
        </label>
        <label class="field"><span>Limite por mês (R$)</span>
          <input data-autofocus inputMode="decimal" name="limite" value={val} placeholder="0,00" onInput={(e) => setVal((e.target as HTMLInputElement).value)} />
        </label>
        {err && <p class="error" role="alert">{err}</p>}
        <div class="actions">
          {budget && <button type="button" class="btn danger ghost" onClick={async () => {
            if (await ui.confirm({ title: 'Apagar orçamento?', ok: 'Apagar', danger: true })) { store.commit((s) => remove(s, 'budgets', budget.id)); onClose(); ui.toast('Orçamento apagado'); }
          }}><Icon n="trash" size={18} /> Apagar</button>}
          <button class="btn primary grow" type="submit">Salvar</button>
        </div>
      </form>
    </Sheet>
  );
}

// ---------------- metas ----------------

function Metas() {
  const ui = useUI();
  const data = store.data;
  const goals = live(data.goals);
  const [edit, setEdit] = useState<Goal | 'novo' | null>(null);
  const [deposit, setDeposit] = useState<Goal | null>(null);
  return (
    <>
      {goals.length === 0 ? (
        <Empty icon="target" title="Nenhuma meta" text="Reserva de emergência, viagem, um curso... Defina o valor e acompanhe quanto já guardou."
          action={<button class="btn primary" onClick={() => setEdit('novo')}>Criar meta</button>} />
      ) : (
        <>
          {goals.map((g) => {
            const p = goalProgress(g);
            return (
              <section class="card goal" key={g.id}>
                <button class="goal-head as-btn" onClick={() => setEdit(g)}>
                  <span class="goal-ic" style={{ '--c': g.color }}>{g.icon}</span>
                  <span class="grow"><strong>{g.name}</strong><small>{g.deadline ? `até ${dateLabel(g.deadline)}` : 'sem prazo'}</small></span>
                  <span class="pct">{Math.round(p.pct * 100)}%</span>
                </button>
                <Progress pct={p.pct} />
                <div class="goal-foot">
                  <span><Money v={g.saved} /> de <Money v={g.target} /></span>
                  {p.pct >= 1 ? <strong class="inc">Meta alcançada! 🎉</strong> : p.perMonth ? <small>Guarde <Money v={p.perMonth} />/mês</small> : null}
                </div>
                <button class="btn small" onClick={() => setDeposit(g)}>Guardar / retirar</button>
              </section>
            );
          })}
          <button class="btn ghost center" onClick={() => setEdit('novo')}><Icon n="plus" size={18} /> Nova meta</button>
        </>
      )}
      {edit && <GoalEditor goal={edit === 'novo' ? undefined : edit} onClose={() => setEdit(null)} />}
      {deposit && (
        <AmountPrompt title={`Guardar em "${deposit.name}"`} allowNegative onClose={() => setDeposit(null)} onSave={(v) => {
          store.commit((s) => upsert(s, 'goals', { ...deposit, saved: Math.max(0, deposit.saved + v) }));
          ui.toast(v >= 0 ? `${brl(v)} guardados` : `${brl(-v)} retirados`);
        }} />
      )}
    </>
  );
}

const GOAL_ICONS = ['🎯', '🏝️', '✈️', '🏠', '🚗', '🎓', '💍', '🛟', '💻', '🐾', '🇪🇸', '💅'];
const COLORS = ['#0f9d76', '#2563eb', '#8b5cf6', '#ec4899', '#f97316', '#eab308', '#ef4444', '#0ea5e9', '#64748b', '#16a34a'];

function GoalEditor({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const ui = useUI();
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(goal ? centsToInput(goal.target) : '');
  const [saved, setSaved] = useState(goal ? centsToInput(goal.saved) : '');
  const [deadline, setDeadline] = useState(goal?.deadline ?? '');
  const [icon, setIcon] = useState(goal?.icon ?? '🎯');
  const [color, setColor] = useState(goal?.color ?? COLORS[0]);
  const [err, setErr] = useState('');
  return (
    <Sheet title={goal ? 'Editar meta' : 'Nova meta'} onClose={onClose}>
      <form class="editor" onSubmit={(e) => {
        e.preventDefault();
        const t = parseMoney(target);
        const s = parseMoney(saved || '0') ?? 0;
        if (!name.trim()) return setErr('Dê um nome para a meta.');
        if (!t || t <= 0) return setErr('Informe o valor da meta.');
        store.commit((d) => upsert(d, 'goals', { id: goal?.id ?? uid('g'), name: name.trim(), target: t, saved: Math.max(0, s), deadline: deadline || undefined, icon, color, updatedAt: 0 }));
        ui.toast('Meta salva');
        onClose();
      }}>
        <label class="field"><span>Nome</span><input data-autofocus name="nome" value={name} maxLength={40} placeholder="Ex.: Reserva de emergência" onInput={(e) => setName((e.target as HTMLInputElement).value)} /></label>
        <div class="row2">
          <label class="field"><span>Valor da meta</span><input inputMode="decimal" name="alvo" value={target} placeholder="0,00" onInput={(e) => setTarget((e.target as HTMLInputElement).value)} /></label>
          <label class="field"><span>Já guardado</span><input inputMode="decimal" name="guardado" value={saved} placeholder="0,00" onInput={(e) => setSaved((e.target as HTMLInputElement).value)} /></label>
        </div>
        <label class="field"><span>Prazo (opcional)</span><input type="date" name="prazo" value={deadline} onInput={(e) => setDeadline((e.target as HTMLInputElement).value)} /></label>
        <div class="field"><span>Ícone</span><div class="pick">{GOAL_ICONS.map((i) => <button type="button" key={i} class={icon === i ? 'on' : ''} onClick={() => setIcon(i)} aria-label={`Ícone ${i}`}>{i}</button>)}</div></div>
        <div class="field"><span>Cor</span><div class="pick">{COLORS.map((c) => <button type="button" key={c} class={`swatch ${color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Cor ${c}`} />)}</div></div>
        {err && <p class="error" role="alert">{err}</p>}
        <div class="actions">
          {goal && <button type="button" class="btn danger ghost" onClick={async () => {
            if (await ui.confirm({ title: 'Apagar meta?', text: goal.name, ok: 'Apagar', danger: true })) { store.commit((d) => remove(d, 'goals', goal.id)); onClose(); ui.toast('Meta apagada'); }
          }}><Icon n="trash" size={18} /> Apagar</button>}
          <button class="btn primary grow" type="submit">Salvar</button>
        </div>
      </form>
    </Sheet>
  );
}

export function AmountPrompt({ title, onSave, onClose, allowNegative = false }: { title: string; onSave: (v: number) => void; onClose: () => void; allowNegative?: boolean }) {
  const [val, setVal] = useState('');
  const [neg, setNeg] = useState(false);
  const [err, setErr] = useState('');
  return (
    <Sheet title={title} onClose={onClose}>
      <form class="editor" onSubmit={(e) => {
        e.preventDefault();
        const v = parseMoney(val);
        if (!v || v <= 0) return setErr('Informe um valor.');
        onSave(neg ? -v : v);
        onClose();
      }}>
        {allowNegative && <Segmented label="Operação" value={neg ? 'r' : 'g'} onChange={(x) => setNeg(x === 'r')} options={[['g', 'Guardar'], ['r', 'Retirar']]} />}
        <label class="field"><span>Valor (R$)</span><input data-autofocus inputMode="decimal" name="valor" value={val} placeholder="0,00" onInput={(e) => setVal((e.target as HTMLInputElement).value)} /></label>
        {err && <p class="error" role="alert">{err}</p>}
        <div class="actions"><button class="btn primary grow" type="submit">Confirmar</button></div>
      </form>
    </Sheet>
  );
}

// ---------------- fixos (recorrências) ----------------

const FREQ: Record<Freq, string> = { mensal: 'todo mês', semanal: 'toda semana', anual: 'todo ano' };

function Fixos() {
  const ui = useUI();
  const data = store.data;
  const recs = live(data.recurrences);
  const [edit, setEdit] = useState<Recurrence | null>(null);
  const totalMes = recs.reduce((s, r) => s + (r.type === 'despesa' ? (r.freq === 'semanal' ? r.amount * 4 : r.freq === 'anual' ? Math.round(r.amount / 12) : r.amount) : 0), 0);
  return (
    <>
      {recs.length === 0 ? (
        <Empty icon="repeat" title="Nenhum lançamento fixo" text="Aluguel, internet, salário... Ao lançar, escolha “Fixo” em Repetição e o app cria os próximos sozinho."
          action={<button class="btn primary" onClick={() => ui.openEditor({ defaults: { type: 'despesa' } })}>Novo lançamento</button>} />
      ) : (
        <>
          <section class="card"><div class="budget-top big"><span>Gastos fixos por mês (aprox.)</span><Money v={totalMes} cls="exp" /></div></section>
          <section class="card">
            {recs.map((r) => {
              const cat = catOf(data, r.categoryId);
              const nx = nextOccurrence(r);
              return (
                <button class="rec as-btn" key={r.id} onClick={() => setEdit(r)}>
                  <span class="tx-ic" style={{ '--c': cat?.color ?? '#64748b' }}>{r.type === 'transferencia' ? '⇄' : cat?.icon ?? '🔁'}</span>
                  <span class="grow"><strong>{r.desc}</strong><small>{FREQ[r.freq]} • {accOf(data, r.accountId)?.name}{nx ? ` • próximo: ${dateLabel(nx)}` : ' • encerrado'}</small></span>
                  <Money v={r.type === 'despesa' ? -r.amount : r.amount} sign cls={r.type === 'despesa' ? 'exp' : 'inc'} />
                </button>
              );
            })}
          </section>
        </>
      )}
      {edit && <RecEditor rec={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function RecEditor({ rec, onClose }: { rec: Recurrence; onClose: () => void }) {
  const ui = useUI();
  const [amount, setAmount] = useState(centsToInput(rec.amount));
  const [desc, setDesc] = useState(rec.desc);
  const [end, setEnd] = useState(rec.end ?? '');
  const [err, setErr] = useState('');
  return (
    <Sheet title="Lançamento fixo" onClose={onClose}>
      <form class="editor" onSubmit={(e) => {
        e.preventDefault();
        const v = parseMoney(amount);
        if (!v || v <= 0) return setErr('Informe um valor.');
        store.commit((s) => {
          let next = upsert(s, 'recurrences', { ...rec, amount: v, desc: desc.trim() || rec.desc, end: end || undefined });
          // atualiza os próximos lançamentos ainda não pagos
          for (const t of next.txs) {
            if (t.recurrenceId === rec.id && !t.paid && !t.deleted) {
              if (end && t.date > end) next = remove(next, 'txs', t.id);
              else next = upsert(next, 'txs', { ...t, amount: v, desc: desc.trim() || rec.desc });
            }
          }
          return next;
        });
        ui.toast('Fixo atualizado (os próximos lançamentos pendentes também)');
        onClose();
      }}>
        <label class="field"><span>Descrição</span><input name="descricao" value={desc} onInput={(e) => setDesc((e.target as HTMLInputElement).value)} /></label>
        <label class="field"><span>Valor (R$)</span><input inputMode="decimal" name="valor" value={amount} onInput={(e) => setAmount((e.target as HTMLInputElement).value)} /></label>
        <label class="field"><span>Encerrar em (opcional)</span><input type="date" name="fim" value={end} onInput={(e) => setEnd((e.target as HTMLInputElement).value)} /></label>
        <p class="hint">Repete {FREQ[rec.freq]} desde {dateLabel(rec.start)}.</p>
        {err && <p class="error" role="alert">{err}</p>}
        <div class="actions">
          <button type="button" class="btn danger ghost" onClick={async () => {
            if (!(await ui.confirm({ title: 'Parar de repetir?', text: 'Os lançamentos já pagos continuam no extrato; os pendentes futuros são apagados.', ok: 'Parar', danger: true }))) return;
            store.commit((s) => {
              let next = remove(s, 'recurrences', rec.id);
              const hoje = today();
              for (const t of next.txs) if (t.recurrenceId === rec.id && !t.paid && !t.deleted && t.date >= hoje) next = remove(next, 'txs', t.id);
              return next;
            });
            onClose();
            ui.toast('Fixo encerrado');
          }}><Icon n="trash" size={18} /> Parar</button>
          <button class="btn primary grow" type="submit">Salvar</button>
        </div>
      </form>
    </Sheet>
  );
}

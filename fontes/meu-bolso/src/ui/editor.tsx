import { useMemo, useState } from 'preact/hooks';
import { live, makeInstallments, recTxId, remove, restore, uid, upsert } from '../domain/logic';
import { brl, centsToInput, isValidISO, parseMoney, today } from '../domain/money';
import type { Freq, Tx, TxType } from '../domain/types';
import { store } from '../store';
import { Icon, Segmented, Sheet, useUI, type EditorSeed } from './common';

type Repeat = 'nao' | 'parcelado' | 'repete';

export function TxEditor({ seed, onClose }: { seed: EditorSeed; onClose: () => void }) {
  const ui = useUI();
  const data = store.data;
  const editing = seed.tx;
  const d = seed.defaults ?? {};
  const accounts = live(data.accounts).filter((a) => !a.archived || a.id === editing?.accountId);

  const [type, setType] = useState<TxType>(editing?.type ?? d.type ?? 'despesa');
  const [amount, setAmount] = useState(editing ? centsToInput(editing.amount) : d.amount ? centsToInput(d.amount) : '');
  const [desc, setDesc] = useState(editing?.desc ?? d.desc ?? '');
  const initialCat = useMemo(() => {
    if (editing?.categoryId) return editing.categoryId;
    if (d.categoryId) return d.categoryId;
    if (d.categoryName) {
      const n = d.categoryName.toLowerCase();
      return live(data.categories).find((c) => c.name.toLowerCase() === n || c.name.toLowerCase().startsWith(n))?.id ?? '';
    }
    return '';
  }, []);
  const [categoryId, setCategoryId] = useState(initialCat);
  // conta padrão: a usada no último lançamento (ou a primeira)
  const lastUsed = useMemo(() => {
    const t = live(data.txs).filter((x) => accounts.some((a) => a.id === x.accountId)).sort((a, b) => b.updatedAt - a.updatedAt)[0];
    return t?.accountId;
  }, []);
  const [accountId, setAccountId] = useState(editing?.accountId ?? d.accountId ?? lastUsed ?? accounts[0]?.id ?? '');
  const [toAccountId, setTo] = useState(editing?.toAccountId ?? d.toAccountId ?? accounts[1]?.id ?? '');
  const [date, setDate] = useState(editing?.date ?? d.date ?? today());
  const [paid, setPaid] = useState(editing ? editing.paid : d.paid ?? true);
  const [notes, setNotes] = useState(editing?.notes ?? '');
  const [repeat, setRepeat] = useState<Repeat>('nao');
  const [parcelas, setParcelas] = useState('2');
  const [freq, setFreq] = useState<Freq>('mensal');
  const [err, setErr] = useState('');

  const cats = live(data.categories).filter((c) => c.kind === (type === 'receita' ? 'receita' : 'despesa'));
  const cents = parseMoney(amount);
  const nParc = Math.max(2, Math.min(120, parseInt(parcelas) || 2));

  function save(e: Event) {
    e.preventDefault();
    if (cents === null || cents <= 0) return setErr('Informe um valor maior que zero.');
    if (!accountId) return setErr('Cadastre uma conta primeiro (Mais › Contas).');
    if (type === 'transferencia' && (!toAccountId || toAccountId === accountId)) return setErr('Escolha contas de origem e destino diferentes.');
    if (!isValidISO(date)) return setErr('Data inválida.');
    const catOk = type === 'transferencia' ? undefined : categoryId || undefined;
    const description = desc.trim() || (type === 'transferencia' ? 'Transferência' : data.categories.find((c) => c.id === catOk)?.name ?? (type === 'receita' ? 'Receita' : 'Despesa'));
    const base = {
      type, amount: cents, date, accountId, toAccountId: type === 'transferencia' ? toAccountId : undefined,
      categoryId: catOk, desc: description, paid, notes: notes.trim() || undefined,
    };

    if (editing) {
      store.commit((s) => upsert(s, 'txs', { ...editing, ...base }));
      ui.toast('Lançamento atualizado');
    } else if (repeat === 'parcelado') {
      const list = makeInstallments(base, nParc);
      store.commit((s) => ({ ...s, txs: [...s.txs, ...list] }));
      ui.toast(`${nParc} parcelas de ${brl(list[list.length - 1].amount)} criadas`);
    } else if (repeat === 'repete') {
      const recId = uid('r');
      const now = Date.now();
      store.commit((s) => {
        let next = upsert(s, 'recurrences', { id: recId, ...base, freq, start: date, updatedAt: now });
        // o primeiro lançamento já sai com a situação escolhida (pago ou não)
        const firstId = recTxId(recId, date);
        next = { ...next, txs: [...next.txs, { id: firstId, ...base, recurrenceId: recId, updatedAt: now }] };
        return next;
      });
      ui.toast('Lançamento recorrente criado');
    } else {
      const id = uid('t');
      store.commit((s) => upsert(s, 'txs', { id, ...base, updatedAt: 0 }));
      ui.toast(type === 'receita' ? 'Receita salva' : type === 'despesa' ? 'Despesa salva' : 'Transferência salva');
    }
    onClose();
  }

  async function del() {
    if (!editing) return;
    let scope: 'um' | 'futuros' = 'um';
    if (editing.recurrenceId || editing.installment) {
      const choice = await ui.choose({
        title: 'Apagar só este ou também os próximos?',
        text: editing.recurrenceId ? 'Este lançamento se repete.' : 'Esta compra é parcelada.',
        options: [['um', 'Só este'], ['futuros', 'Este e os próximos']],
      });
      if (!choice) return;
      scope = choice as 'um' | 'futuros';
    } else if (!(await ui.confirm({ title: 'Apagar lançamento?', text: `${editing.desc} • ${brl(editing.amount)}`, ok: 'Apagar', danger: true }))) {
      return;
    }
    const before = store.data;
    store.commit((s) => {
      let next = remove(s, 'txs', editing.id);
      if (scope === 'futuros') {
        if (editing.recurrenceId) {
          next = remove(next, 'recurrences', editing.recurrenceId);
          for (const t of next.txs) if (t.recurrenceId === editing.recurrenceId && t.date > editing.date && !t.paid && !t.deleted) next = remove(next, 'txs', t.id);
        }
        if (editing.installment) {
          for (const t of next.txs) if (t.installment?.group === editing.installment.group && t.date >= editing.date && !t.deleted) next = remove(next, 'txs', t.id);
        }
      }
      return next;
    });
    onClose();
    ui.toast('Lançamento apagado', () => store.commit((s) => restore(s, before)));
  }

  const title = editing ? 'Editar lançamento' : type === 'receita' ? 'Nova receita' : type === 'transferencia' ? 'Nova transferência' : 'Nova despesa';

  return (
    <Sheet title={title} onClose={onClose}>
      <form class={`editor t-${type}`} onSubmit={save} noValidate>
        <Segmented label="Tipo" value={type} onChange={(v) => { setType(v); setCategoryId(''); }}
          options={[['despesa', 'Despesa'], ['receita', 'Receita'], ['transferencia', 'Transferência']]} />

        <label class="amount-field">
          <span>Valor</span>
          <div class="amount-input">
            <span class="cur">R$</span>
            <input data-autofocus name="valor" inputMode="decimal" autoComplete="off" placeholder="0,00" value={amount}
              onInput={(e) => { setAmount((e.target as HTMLInputElement).value); setErr(''); }} aria-label="Valor" />
          </div>
        </label>

        <label class="field">
          <span>Descrição</span>
          <input name="descricao" value={desc} maxLength={80} placeholder={type === 'receita' ? 'Ex.: salário, cliente' : 'Ex.: mercado, aluguel'}
            onInput={(e) => setDesc((e.target as HTMLInputElement).value)} />
        </label>

        {type !== 'transferencia' && (
          <div class="field">
            <span>Categoria</span>
            <div class="chips" role="radiogroup" aria-label="Categoria">
              {cats.map((c) => (
                <button type="button" role="radio" aria-checked={categoryId === c.id} class={`chip ${categoryId === c.id ? 'on' : ''}`} key={c.id}
                  style={{ '--c': c.color }} onClick={() => setCategoryId(categoryId === c.id ? '' : c.id)}>
                  <span>{c.icon}</span>{c.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div class="row2">
          <label class="field">
            <span>{type === 'transferencia' ? 'De' : type === 'receita' ? 'Entra em' : 'Sai de'}</span>
            <select name="conta" value={accountId} onChange={(e) => setAccountId((e.target as HTMLSelectElement).value)}>
              {accounts.map((a) => <option value={a.id} key={a.id}>{a.name}</option>)}
            </select>
          </label>
          {type === 'transferencia' ? (
            <label class="field">
              <span>Para</span>
              <select name="destino" value={toAccountId} onChange={(e) => setTo((e.target as HTMLSelectElement).value)}>
                {accounts.map((a) => <option value={a.id} key={a.id}>{a.name}</option>)}
              </select>
            </label>
          ) : (
            <label class="field">
              <span>Data</span>
              <input type="date" name="data" value={date} onInput={(e) => setDate((e.target as HTMLInputElement).value)} />
            </label>
          )}
        </div>
        {type === 'transferencia' && (
          <label class="field">
            <span>Data</span>
            <input type="date" name="data" value={date} onInput={(e) => setDate((e.target as HTMLInputElement).value)} />
          </label>
        )}

        <label class="toggle">
          <input type="checkbox" name="pago" checked={paid} onChange={(e) => setPaid((e.target as HTMLInputElement).checked)} />
          <span class="switch" aria-hidden="true" />
          <span>{type === 'receita' ? 'Já recebi' : type === 'transferencia' ? 'Já transferi' : 'Já paguei'}</span>
        </label>

        {!editing && type !== 'transferencia' && (
          <div class="field">
            <span>Repetição</span>
            <Segmented label="Repetição" value={repeat} onChange={setRepeat}
              options={[['nao', 'Não repete'], ['parcelado', 'Parcelado'], ['repete', 'Fixo']]} />
            {repeat === 'parcelado' && (
              <div class="inline-opt">
                <input name="parcelas" inputMode="numeric" value={parcelas} onInput={(e) => setParcelas((e.target as HTMLInputElement).value.replace(/\D/g, ''))} aria-label="Número de parcelas" />
                <span>parcelas{cents ? ` de ${brl(Math.floor(cents / nParc))}` : ''} (valor total acima)</span>
              </div>
            )}
            {repeat === 'repete' && (
              <div class="inline-opt">
                <select value={freq} onChange={(e) => setFreq((e.target as HTMLSelectElement).value as Freq)} aria-label="Frequência">
                  <option value="mensal">Todo mês</option>
                  <option value="semanal">Toda semana</option>
                  <option value="anual">Todo ano</option>
                </select>
                <span>a partir da data escolhida</span>
              </div>
            )}
          </div>
        )}

        {editing?.installment && <p class="hint"><Icon n="repeat" size={14} /> Parcela {editing.installment.n} de {editing.installment.total}</p>}
        {editing?.recurrenceId && <p class="hint"><Icon n="repeat" size={14} /> Lançamento fixo (se repete)</p>}

        <label class="field">
          <span>Observações</span>
          <textarea name="obs" rows={2} maxLength={500} value={notes} onInput={(e) => setNotes((e.target as HTMLTextAreaElement).value)} />
        </label>

        {err && <p class="error" role="alert">{err}</p>}

        <div class="actions">
          {editing && <button type="button" class="btn danger ghost" onClick={del}><Icon n="trash" size={18} /> Apagar</button>}
          <button type="submit" class="btn primary grow">Salvar</button>
        </div>
      </form>
    </Sheet>
  );
}

/** Marca um lançamento como pago/recebido (ou volta para pendente). */
export function togglePaid(tx: Tx) {
  store.commit((s) => upsert(s, 'txs', { ...tx, paid: !tx.paid }));
}

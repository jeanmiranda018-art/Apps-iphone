import { useState } from 'preact/hooks';
import { balances, byCategory, live, mergeData, monthSummary, remove, sanitizeImport, toCSV, txsInMonth, uid, upsert } from '../domain/logic';
import { brl, centsToInput, monthLabel, parseMoney, shiftMonth } from '../domain/money';
import type { Account, AccountType, Category } from '../domain/types';
import { store, useStore } from '../store';
import { sync, syncStatus, useSync } from '../sync-client';
import { Empty, Icon, Money, Segmented, Sheet, useUI } from './common';
import { ACC_LABEL, MonthBar, catOf } from './home';
import { download, readFile } from './util';

declare const __APP_VERSION__: string;

export function Mais({ sub }: { sub?: string }) {
  if (sub === 'contas') return <Contas />;
  if (sub === 'categorias') return <Categorias />;
  if (sub === 'relatorios') return <Relatorios />;
  if (sub === 'sincronizacao') return <Sincronizacao />;
  if (sub === 'backup') return <Backup />;
  if (sub === 'atalhos') return <Atalhos />;
  return <MaisMenu />;
}

function Item({ icon, title, sub, href, onClick }: { icon: string; title: string; sub?: string; href?: string; onClick?: () => void }) {
  const ui = useUI();
  return (
    <button class="menu-item" onClick={() => (href ? ui.go(href) : onClick?.())}>
      <span class="menu-ic"><Icon n={icon} size={20} /></span>
      <span class="grow"><strong>{title}</strong>{sub && <small>{sub}</small>}</span>
      <Icon n="right" size={18} />
    </button>
  );
}

function MaisMenu() {
  const st = useStore();
  const s = useSync();
  const syncLabel = s.state === 'ok' ? `Conectado • ${s.email ?? ''}` : s.state === 'desligado' ? 'Desligada — dados só neste aparelho' : s.state === 'entrar' ? 'Entre para sincronizar' : s.state === 'offline' ? 'Sem internet' : s.state === 'sincronizando' ? 'Sincronizando…' : 'Erro — toque para ver';
  return (
    <div class="page">
      <h1 class="page-title">Mais</h1>
      <div class="card menu">
        <Item icon="wallet" title="Contas e cartões" sub="Saldos iniciais, cartões, arquivar" href="#/mais/contas" />
        <Item icon="tag" title="Categorias" sub="Criar, editar e mudar cores" href="#/mais/categorias" />
        <Item icon="chart" title="Relatórios" sub="Resumo por mês e por categoria" href="#/mais/relatorios" />
      </div>
      <div class="card menu">
        <Item icon="cloud" title="Sincronização" sub={syncLabel} href="#/mais/sincronizacao" />
        <Item icon="download" title="Backup" sub={st.prefs.lastBackup ? `Último: ${new Date(st.prefs.lastBackup).toLocaleDateString('pt-BR')}` : 'Exportar ou restaurar seus dados'} href="#/mais/backup" />
        <Item icon="phone" title="Atalhos e Siri" sub="Lançar rápido pelo iPhone" href="#/mais/atalhos" />
      </div>
      <div class="card">
        <div class="field"><span><Icon n="palette" size={16} /> Aparência</span>
          <Segmented label="Tema" value={st.prefs.theme} onChange={(v) => st.setPrefs({ theme: v })} options={[['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']]} />
        </div>
        <label class="toggle">
          <input type="checkbox" checked={st.prefs.hideValues} onChange={(e) => st.setPrefs({ hideValues: (e.target as HTMLInputElement).checked })} />
          <span class="switch" aria-hidden="true" /><span>Esconder valores na tela</span>
        </label>
      </div>
      <p class="about">Meu Bolso v{__APP_VERSION__} • seus dados ficam neste aparelho{s.state === 'ok' ? ' e no seu cofre na nuvem' : ''}.</p>
    </div>
  );
}

function Back({ title }: { title: string }) {
  const ui = useUI();
  return (
    <div class="subhead">
      <button class="icon-btn" onClick={() => ui.go('#/mais')} aria-label="Voltar"><Icon n="left" /></button>
      <h1 class="page-title">{title}</h1>
    </div>
  );
}

// ---------------- contas ----------------

const ACC_COLORS = ['#16a34a', '#2563eb', '#8b5cf6', '#ec4899', '#f97316', '#eab308', '#ef4444', '#0ea5e9', '#64748b', '#111827'];

function Contas() {
  const st = useStore();
  const data = st.data;
  const bal = balances(data);
  const [edit, setEdit] = useState<Account | 'nova' | null>(null);
  const accs = live(data.accounts);
  return (
    <div class="page">
      <Back title="Contas e cartões" />
      <div class="card">
        {accs.map((a) => (
          <button class="acc-row as-btn" key={a.id} onClick={() => setEdit(a)}>
            <span class="dot big" style={{ background: a.color }} />
            <span class="grow"><strong>{a.name}{a.archived && <em> (arquivada)</em>}</strong><small>{ACC_LABEL[a.type]}</small></span>
            <Money v={bal[a.id] ?? 0} cls={(bal[a.id] ?? 0) < 0 ? 'exp' : ''} />
          </button>
        ))}
      </div>
      <button class="btn ghost center" onClick={() => setEdit('nova')}><Icon n="plus" size={18} /> Nova conta ou cartão</button>
      <p class="hint pad">Dica: o “saldo atual” é calculado a partir do saldo inicial mais os lançamentos pagos. Para corrigir, edite a conta e informe o saldo de hoje.</p>
      {edit && <AccountEditor acc={edit === 'nova' ? undefined : edit} current={edit === 'nova' ? 0 : bal[edit.id] ?? 0} onClose={() => setEdit(null)} />}
    </div>
  );
}

function AccountEditor({ acc, current, onClose }: { acc?: Account; current: number; onClose: () => void }) {
  const ui = useUI();
  const [name, setName] = useState(acc?.name ?? '');
  const [type, setType] = useState<AccountType>(acc?.type ?? 'corrente');
  const [balance, setBalance] = useState(centsToInput(current));
  const [color, setColor] = useState(acc?.color ?? ACC_COLORS[1]);
  const [archived, setArchived] = useState(!!acc?.archived);
  const [err, setErr] = useState('');
  return (
    <Sheet title={acc ? 'Editar conta' : 'Nova conta'} onClose={onClose}>
      <form class="editor" onSubmit={(e) => {
        e.preventDefault();
        const b = parseMoney(balance);
        if (!name.trim()) return setErr('Dê um nome para a conta.');
        if (b === null) return setErr('Saldo inválido.');
        // ajusta o saldo inicial para que o saldo atual fique igual ao informado
        const initial = (acc?.initial ?? 0) + (b - current);
        store.commit((s) => upsert(s, 'accounts', { id: acc?.id ?? uid('a'), name: name.trim(), type, initial, color, archived, updatedAt: 0 }));
        ui.toast('Conta salva');
        onClose();
      }}>
        <label class="field"><span>Nome</span><input data-autofocus name="nome" value={name} maxLength={30} placeholder="Ex.: Nubank, Caixa, Carteira" onInput={(e) => setName((e.target as HTMLInputElement).value)} /></label>
        <label class="field"><span>Tipo</span>
          <select name="tipo" value={type} onChange={(e) => setType((e.target as HTMLSelectElement).value as AccountType)}>
            {Object.entries(ACC_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label class="field"><span>{type === 'cartao' ? 'Saldo atual (use negativo para fatura em aberto, ex.: -350,00)' : 'Saldo atual (R$)'}</span>
          <input inputMode="decimal" name="saldo" value={balance} onInput={(e) => setBalance((e.target as HTMLInputElement).value)} />
        </label>
        <div class="field"><span>Cor</span><div class="pick">{ACC_COLORS.map((c) => <button type="button" key={c} class={`swatch ${color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Cor ${c}`} />)}</div></div>
        {acc && (
          <label class="toggle"><input type="checkbox" checked={archived} onChange={(e) => setArchived((e.target as HTMLInputElement).checked)} /><span class="switch" aria-hidden="true" /><span>Arquivar (some do saldo e das listas)</span></label>
        )}
        {err && <p class="error" role="alert">{err}</p>}
        <div class="actions">
          {acc && <button type="button" class="btn danger ghost" onClick={async () => {
            const used = store.data.txs.some((t) => !t.deleted && (t.accountId === acc.id || t.toAccountId === acc.id));
            if (used) { await ui.confirm({ title: 'Esta conta tem lançamentos', text: 'Para não perder o histórico, arquive a conta em vez de apagar.', ok: 'Entendi' }); return; }
            if (await ui.confirm({ title: 'Apagar conta?', text: acc.name, ok: 'Apagar', danger: true })) { store.commit((s) => remove(s, 'accounts', acc.id)); onClose(); ui.toast('Conta apagada'); }
          }}><Icon n="trash" size={18} /> Apagar</button>}
          <button class="btn primary grow" type="submit">Salvar</button>
        </div>
      </form>
    </Sheet>
  );
}

// ---------------- categorias ----------------

const CAT_ICONS = ['🛒', '🍽️', '🏠', '💡', '🚗', '🩺', '📚', '🎉', '🛍️', '📺', '🐾', '💅', '🧾', '💳', '📦', '💼', '🧰', '📈', '🎁', '💰', '☕', '⛽', '💊', '👶', '🏋️', '✂️', '📱', '🧹', '✈️', '⚖️'];

function Categorias() {
  const st = useStore();
  const [kind, setKind] = useState<'despesa' | 'receita'>('despesa');
  const [edit, setEdit] = useState<Category | 'nova' | null>(null);
  const cats = live(st.data.categories).filter((c) => c.kind === kind);
  return (
    <div class="page">
      <Back title="Categorias" />
      <Segmented label="Tipo" value={kind} onChange={setKind} options={[['despesa', 'Despesas'], ['receita', 'Receitas']]} />
      <div class="card">
        {cats.map((c) => (
          <button class="acc-row as-btn" key={c.id} onClick={() => setEdit(c)}>
            <span class="tx-ic" style={{ '--c': c.color }}>{c.icon}</span>
            <span class="grow"><strong>{c.name}</strong></span>
            <Icon n="right" size={18} />
          </button>
        ))}
      </div>
      <button class="btn ghost center" onClick={() => setEdit('nova')}><Icon n="plus" size={18} /> Nova categoria</button>
      {edit && <CatEditor cat={edit === 'nova' ? undefined : edit} kind={kind} onClose={() => setEdit(null)} />}
    </div>
  );
}

function CatEditor({ cat, kind, onClose }: { cat?: Category; kind: 'despesa' | 'receita'; onClose: () => void }) {
  const ui = useUI();
  const [name, setName] = useState(cat?.name ?? '');
  const [icon, setIcon] = useState(cat?.icon ?? '📦');
  const [color, setColor] = useState(cat?.color ?? ACC_COLORS[0]);
  const [err, setErr] = useState('');
  return (
    <Sheet title={cat ? 'Editar categoria' : 'Nova categoria'} onClose={onClose}>
      <form class="editor" onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return setErr('Dê um nome.');
        store.commit((s) => upsert(s, 'categories', { id: cat?.id ?? uid('c'), name: name.trim(), kind: cat?.kind ?? kind, icon, color, updatedAt: 0 }));
        ui.toast('Categoria salva');
        onClose();
      }}>
        <label class="field"><span>Nome</span><input data-autofocus name="nome" value={name} maxLength={30} onInput={(e) => setName((e.target as HTMLInputElement).value)} /></label>
        <div class="field"><span>Ícone</span><div class="pick">{CAT_ICONS.map((i) => <button type="button" key={i} class={icon === i ? 'on' : ''} onClick={() => setIcon(i)} aria-label={`Ícone ${i}`}>{i}</button>)}</div></div>
        <div class="field"><span>Cor</span><div class="pick">{ACC_COLORS.map((c) => <button type="button" key={c} class={`swatch ${color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Cor ${c}`} />)}</div></div>
        {err && <p class="error" role="alert">{err}</p>}
        <div class="actions">
          {cat && <button type="button" class="btn danger ghost" onClick={async () => {
            if (await ui.confirm({ title: 'Apagar categoria?', text: 'Os lançamentos continuam, mas ficam “sem categoria”.', ok: 'Apagar', danger: true })) { store.commit((s) => remove(s, 'categories', cat.id)); onClose(); ui.toast('Categoria apagada'); }
          }}><Icon n="trash" size={18} /> Apagar</button>}
          <button class="btn primary grow" type="submit">Salvar</button>
        </div>
      </form>
    </Sheet>
  );
}

// ---------------- relatórios ----------------

function Relatorios() {
  const st = useStore();
  const ui = useUI();
  const data = st.data;
  const [kind, setKind] = useState<'despesa' | 'receita'>('despesa');
  const cur = byCategory(data, ui.month, kind, true);
  const prev = new Map(byCategory(data, shiftMonth(ui.month, -1), kind, true).map((c) => [c.categoryId, c.total]));
  const total = cur.reduce((s, c) => s + c.total, 0);
  const sum = monthSummary(data, ui.month);
  const months = Array.from({ length: 12 }, (_, i) => shiftMonth(ui.month, -11 + i));
  return (
    <div class="page">
      <Back title="Relatórios" />
      <MonthBar />
      <section class="card">
        <div class="kpis">
          <div><small>Receitas</small><Money v={sum.income + sum.pendingIncome} cls="inc" /></div>
          <div><small>Despesas</small><Money v={sum.expense + sum.pendingExpense} cls="exp" /></div>
          <div><small>Saldo do mês</small><Money v={sum.forecast} cls={sum.forecast >= 0 ? 'inc' : 'exp'} /></div>
          <div><small>Taxa de economia</small><span class="money">{sum.income + sum.pendingIncome > 0 ? `${Math.round((sum.forecast / (sum.income + sum.pendingIncome)) * 100)}%` : '—'}</span></div>
        </div>
      </section>
      <Segmented label="Tipo" value={kind} onChange={setKind} options={[['despesa', 'Despesas'], ['receita', 'Receitas']]} />
      <section class="card">
        {cur.length === 0 ? <Empty icon="chart" title="Nada neste mês" /> : (
          <table class="report">
            <thead><tr><th>Categoria</th><th>Valor</th><th>%</th><th>vs mês anterior</th></tr></thead>
            <tbody>
              {cur.map((c) => {
                const cat = catOf(data, c.categoryId);
                const p = prev.get(c.categoryId) ?? 0;
                const diff = p ? Math.round(((c.total - p) / p) * 100) : null;
                return (
                  <tr key={c.categoryId}>
                    <td>{cat ? `${cat.icon} ${cat.name}` : 'Sem categoria'}</td>
                    <td><Money v={c.total} /></td>
                    <td>{Math.round((c.total / total) * 100)}%</td>
                    <td class={diff === null ? 'muted' : (diff > 0) === (kind === 'despesa') ? 'exp' : 'inc'}>{diff === null ? 'novo' : `${diff > 0 ? '+' : ''}${diff}%`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
      <section class="card">
        <div class="card-head"><h3>Últimos 12 meses</h3></div>
        <table class="report">
          <thead><tr><th>Mês</th><th>Receitas</th><th>Despesas</th><th>Saldo</th></tr></thead>
          <tbody>
            {months.map((m) => {
              const s = monthSummary(data, m);
              const r = s.income + s.pendingIncome, d = s.expense + s.pendingExpense;
              return <tr key={m}><td>{monthLabel(m, true)}</td><td class="inc"><Money v={r} /></td><td class="exp"><Money v={d} /></td><td class={r - d >= 0 ? 'inc' : 'exp'}><Money v={r - d} /></td></tr>;
            })}
          </tbody>
        </table>
      </section>
      <button class="btn ghost center" onClick={() => { download(`meu-bolso-${ui.month}.csv`, toCSV(data, txsInMonth(data, ui.month)), 'text/csv;charset=utf-8'); ui.toast('CSV exportado'); }}>
        <Icon n="download" size={18} /> Exportar lançamentos do mês (CSV)
      </button>
    </div>
  );
}

// ---------------- sincronização ----------------

function Sincronizacao() {
  const st = useStore();
  const s = useSync();
  const ui = useUI();
  const [email, setEmail] = useState(s.email ?? '');
  const [pass, setPass] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setErr('');
    try { await fn(); } catch (e) { setErr(friendlyAuth(String((e as Error)?.message ?? e))); } finally { setBusy(false); }
  };
  return (
    <div class="page">
      <Back title="Sincronização" />
      <div class="card">
        <p>Use o app no iPhone, no Android e no computador com os <strong>mesmos dados</strong>. Entre com a mesma conta usada no app Finanças 2028 (ou crie uma). Seus dados do Meu Bolso ficam num <strong>cofre pessoal</strong> só seu.</p>
        {!st.prefs.syncEnabled ? (
          <button class="btn primary" onClick={() => { st.setPrefs({ syncEnabled: true }); sync.enable(); }}>Ligar sincronização</button>
        ) : s.state === 'entrar' || s.state === 'desligado' ? (
          <form class="editor" onSubmit={(e) => { e.preventDefault(); run(() => sync.login(email, pass)); }}>
            <label class="field"><span>E-mail</span><input type="email" name="email" autoComplete="username" value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} required /></label>
            <label class="field"><span>Senha</span><input type="password" name="senha" autoComplete="current-password" value={pass} onInput={(e) => setPass((e.target as HTMLInputElement).value)} required minLength={6} /></label>
            {(err || s.message) && <p class={err ? 'error' : 'hint'} role="alert">{err || s.message}</p>}
            <div class="actions">
              <button type="button" class="btn" disabled={busy} onClick={() => run(() => sync.signup(email, pass))}>Criar conta</button>
              <button type="submit" class="btn primary grow" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
            </div>
          </form>
        ) : (
          <>
            <div class={`sync-state ${s.state}`}>
              <Icon n="cloud" /> <span><strong>{STATE_LABEL[s.state]}</strong>{s.email && <small>{s.email}</small>}{s.lastSync && <small>Última sincronização: {new Date(s.lastSync).toLocaleString('pt-BR')}</small>}</span>
            </div>
            {s.message && <p class={s.state === 'erro' ? 'error' : 'hint'}>{s.message}</p>}
            <div class="actions">
              <button class="btn" disabled={busy} onClick={() => run(() => sync.now())}>Sincronizar agora</button>
              <button class="btn danger ghost" onClick={async () => { if (await ui.confirm({ title: 'Sair da conta?', text: 'Os dados continuam neste aparelho.', ok: 'Sair' })) sync.logout(); }}>Sair</button>
            </div>
            {s.vaultCode && (
              <details class="details">
                <summary>Código do cofre e entrar em outro cofre</summary>
                <p class="hint">Código do seu cofre: <strong class="code">{s.vaultCode}</strong>. Só passe para quem você quer que veja suas finanças pessoais.</p>
                <form class="inline-opt" onSubmit={(e) => { e.preventDefault(); run(() => sync.joinByCode(code)); }}>
                  <input value={code} placeholder="Código" onInput={(e) => setCode((e.target as HTMLInputElement).value)} aria-label="Código do cofre" />
                  <button class="btn small" disabled={busy || code.length < 6}>Entrar</button>
                </form>
                {err && <p class="error">{err}</p>}
              </details>
            )}
          </>
        )}
        {st.prefs.syncEnabled && (
          <button class="link" onClick={() => { st.setPrefs({ syncEnabled: false }); sync.disable(); }}>Desligar sincronização neste aparelho</button>
        )}
      </div>
    </div>
  );
}

const STATE_LABEL: Record<string, string> = { ok: 'Sincronizado', sincronizando: 'Sincronizando…', offline: 'Sem internet — vai sincronizar quando voltar', erro: 'Erro na sincronização', entrar: 'Entre na sua conta', desligado: 'Desligada' };

function friendlyAuth(m: string) {
  if (/invalid login|invalid credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/already registered|already exists/i.test(m)) return 'Este e-mail já tem conta. Toque em Entrar.';
  if (/email not confirmed/i.test(m)) return 'Confirme seu e-mail (veja a caixa de entrada) e tente de novo.';
  if (/password/i.test(m) && /6|short|weak/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/fetch|network/i.test(m)) return 'Sem internet no momento.';
  if (/invalid code/i.test(m)) return 'Código não encontrado.';
  return m;
}

// ---------------- backup ----------------

function Backup() {
  const st = useStore();
  const ui = useUI();
  const [err, setErr] = useState('');
  const exportJSON = () => {
    const payload = { app: 'meu-bolso', exportedAt: new Date().toISOString(), data: st.data };
    download(`meu-bolso-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 1));
    st.setPrefs({ lastBackup: Date.now() });
    ui.toast('Backup exportado');
  };
  const importJSON = async (file: File | undefined) => {
    setErr('');
    if (!file) return;
    try {
      const incoming = sanitizeImport(JSON.parse(await readFile(file)));
      const mode = await ui.choose({
        title: 'Restaurar backup',
        text: `${live(incoming.txs).length} lançamentos e ${live(incoming.accounts).length} contas no arquivo.`,
        options: [['juntar', 'Juntar com o que já tenho'], ['substituir', 'Substituir tudo']],
      });
      if (!mode) return;
      if (mode === 'substituir' && !(await ui.confirm({ title: 'Substituir tudo?', text: 'Os dados atuais deste aparelho serão trocados pelos do arquivo.', ok: 'Substituir', danger: true }))) return;
      const now = Date.now();
      store.commit((cur) => {
        if (mode === 'juntar') return mergeData(cur, incoming);
        // substituir: tudo que não está no arquivo vira apagado; o do arquivo ganha data nova
        const next = mergeData(cur, incoming);
        const keep = new Set<string>();
        for (const col of ['accounts', 'categories', 'txs', 'recurrences', 'budgets', 'goals'] as const) for (const x of incoming[col]) keep.add(`${col}:${x.id}`);
        for (const col of ['accounts', 'categories', 'txs', 'recurrences', 'budgets', 'goals'] as const) {
          (next[col] as Array<{ id: string; updatedAt: number; deleted?: boolean }>) = (next[col] as Array<{ id: string; updatedAt: number; deleted?: boolean }>).map((x) => {
            const inFile = incoming[col].find((y) => y.id === x.id);
            return keep.has(`${col}:${x.id}`) ? { ...(inFile ?? x), updatedAt: now } : { ...x, deleted: true, updatedAt: now };
          });
        }
        return next;
      });
      ui.toast('Backup restaurado');
    } catch (e) {
      setErr((e as Error).message?.includes('JSON') ? 'Arquivo inválido ou corrompido.' : (e as Error).message);
    }
  };
  return (
    <div class="page">
      <Back title="Backup" />
      <div class="card">
        <p>Guarde uma cópia dos seus dados (arquivo .json) no Arquivos, Google Drive ou e-mail. Recomendado uma vez por mês, mesmo com a sincronização ligada.</p>
        <button class="btn primary" onClick={exportJSON}><Icon n="download" size={18} /> Exportar backup</button>
      </div>
      <div class="card">
        <p>Restaurar a partir de um arquivo de backup do Meu Bolso.</p>
        <label class="btn file-btn"><Icon n="upload" size={18} /> Escolher arquivo
          <input type="file" accept="application/json,.json" onChange={(e) => { const i = e.target as HTMLInputElement; importJSON(i.files?.[0]); i.value = ''; }} />
        </label>
        {err && <p class="error" role="alert">{err}</p>}
      </div>
      <div class="card">
        <p>Planilha com todos os lançamentos (abre no Excel e no Google Planilhas).</p>
        <button class="btn" onClick={() => { download('meu-bolso-todos.csv', toCSV(st.data, live(st.data.txs)), 'text/csv;charset=utf-8'); ui.toast('CSV exportado'); }}><Icon n="download" size={18} /> Exportar tudo em CSV</button>
      </div>
    </div>
  );
}

// ---------------- atalhos ----------------

function Atalhos() {
  const ui = useUI();
  const base = `${location.origin}${location.pathname}`;
  const ex = `${base}#/novo?tipo=despesa&valor=25,90&cat=Mercado&desc=Padaria`;
  return (
    <div class="page">
      <Back title="Atalhos e Siri" />
      <div class="card">
        <h3>Lançar gasto pela Siri (iPhone)</h3>
        <ol class="steps">
          <li>Abra o app <strong>Atalhos</strong> e toque em <strong>+</strong>.</li>
          <li>Adicione <strong>Pedir Entrada</strong> (tipo Número) com a pergunta “Quanto gastei?”.</li>
          <li>Adicione <strong>Pedir Entrada</strong> (Texto) com “Com o quê?”.</li>
          <li>Adicione <strong>URL</strong> com o endereço abaixo, trocando o valor e a descrição pelas variáveis das respostas.</li>
          <li>Adicione <strong>Abrir URLs</strong>.</li>
          <li>Renomeie o atalho para <strong>“Anotar gasto”</strong>. Agora é só dizer “E aí Siri, anotar gasto”.</li>
        </ol>
        <p class="hint">Endereço (exemplo):</p>
        <code class="url">{ex}</code>
        <button class="btn small" onClick={() => { navigator.clipboard?.writeText(ex).then(() => ui.toast('Endereço copiado')); }}>Copiar endereço</button>
      </div>
      <div class="card">
        <h3>Parâmetros aceitos</h3>
        <ul class="params">
          <li><code>tipo</code> despesa, receita ou transferencia</li>
          <li><code>valor</code> ex.: 25,90</li>
          <li><code>desc</code> descrição</li>
          <li><code>cat</code> nome (ou começo do nome) da categoria</li>
          <li><code>data</code> AAAA-MM-DD (padrão: hoje)</li>
          <li><code>pago</code> 1 ou 0</li>
        </ul>
        <p class="hint">Outros endereços: <code>#/extrato</code>, <code>#/planejar</code>, <code>#/extrato?f=pendentes</code>.</p>
      </div>
    </div>
  );
}

export { syncStatus };

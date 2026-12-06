import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { monthKey, parseMoney, today, isValidISO } from './domain/money';
import type { TxType } from './domain/types';
import { store, useStore } from './store';
import { useSync } from './sync-client';
import { Icon, Sheet, UICtx, type EditorSeed, type UI } from './ui/common';
import { TxEditor } from './ui/editor';
import { Extrato } from './ui/extrato';
import { Home } from './ui/home';
import { Mais } from './ui/mais';
import { Planejar } from './ui/planejar';

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  return { parts: path.split('/').filter(Boolean), params: new URLSearchParams(qs ?? '') };
}

interface Toast { id: number; msg: string; undo?: () => void; }
interface Dialog { title: string; text?: string; options: Array<[string, string]>; danger?: boolean; resolve: (v: string | null) => void; }

export function App() {
  const st = useStore();
  const syncS = useSync();
  const [route, setRoute] = useState(parseHash());
  const [month, setMonth] = useState(monthKey(today()));
  const [editor, setEditor] = useState<EditorSeed | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [update, setUpdate] = useState<null | (() => void)>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // rotas (inclui atalhos: #/novo?tipo=despesa&valor=10&desc=...)
  useEffect(() => {
    const onHash = () => {
      const r = parseHash();
      if (r.parts[0] === 'novo') {
        const p = r.params;
        const tipo = (['despesa', 'receita', 'transferencia'].includes(p.get('tipo') ?? '') ? p.get('tipo') : 'despesa') as TxType;
        const valor = parseMoney(p.get('valor') ?? '');
        const data = p.get('data') ?? '';
        setEditor({
          defaults: {
            type: tipo, amount: valor && valor > 0 ? valor : undefined, desc: p.get('desc') ?? undefined,
            categoryName: p.get('cat') ?? undefined, date: isValidISO(data) ? data : undefined,
            paid: p.has('pago') ? p.get('pago') !== '0' : undefined,
          },
        });
        history.replaceState(null, '', '#/');
        setRoute(parseHash());
        return;
      }
      setRoute(r);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    onHash();
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // tema
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = st.prefs.theme;
    const dark = st.prefs.theme === 'escuro' || (st.prefs.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.querySelector('meta[name="theme-color"]:not([media])')?.setAttribute('content', dark ? '#0b1210' : '#f4f6f5');
  }, [st.prefs.theme]);

  // aviso de nova versão (service worker)
  useEffect(() => {
    const onUpd = (e: Event) => setUpdate(() => (e as CustomEvent).detail as () => void);
    window.addEventListener('mb:update', onUpd);
    return () => window.removeEventListener('mb:update', onUpd);
  }, []);

  const ui: UI = useMemo(() => ({
    month: '',
    setMonth,
    openEditor: (seed) => setEditor(seed ?? {}),
    toast: (msg, undo) => {
      clearTimeout(toastTimer.current);
      setToast({ id: Date.now(), msg, undo });
      toastTimer.current = setTimeout(() => setToast(null), undo ? 5000 : 2600);
    },
    confirm: (o) => new Promise<boolean>((resolve) => setDialog({ title: o.title, text: o.text, danger: o.danger, options: [['ok', o.ok ?? 'Confirmar']], resolve: (v) => resolve(v === 'ok') })),
    choose: (o) => new Promise<string | null>((resolve) => setDialog({ ...o, resolve })),
    go: (h) => { location.hash = h; },
  }), []);
  ui.month = month;

  const tab = route.parts[0] || 'inicio';
  let page;
  if (tab === 'extrato') page = <Extrato key={route.params.get('f') ?? ''} initialFilter={route.params.get('f') ?? undefined} />;
  else if (tab === 'planejar') page = <Planejar />;
  else if (tab === 'mais') page = <Mais sub={route.parts[1]} />;
  else page = <Home />;

  const closeDialog = (v: string | null) => { dialog?.resolve(v); setDialog(null); };

  return (
    <UICtx.Provider value={{ ...ui, month }}>
      <div class="app">
        {syncS.state === 'erro' && st.prefs.syncEnabled && tab !== 'mais' && (
          <button class="banner" onClick={() => ui.go('#/mais/sincronizacao')}><Icon n="alert" size={16} /> {syncS.message ?? 'Erro na sincronização'}</button>
        )}
        {update && <button class="banner info" onClick={() => update()}>Nova versão disponível — toque para atualizar</button>}
        <main id="main">{st.ready ? page : <div class="loading">Carregando…</div>}</main>

        <nav class="tabbar" aria-label="Navegação principal">
          <a href="#/" class={tab === 'inicio' ? 'on' : ''} aria-current={tab === 'inicio' ? 'page' : undefined}><Icon n="home" /><span>Início</span></a>
          <a href="#/extrato" class={tab === 'extrato' ? 'on' : ''} aria-current={tab === 'extrato' ? 'page' : undefined}><Icon n="list" /><span>Extrato</span></a>
          <button class="fab" onClick={() => setEditor({})} aria-label="Novo lançamento"><Icon n="plus" size={28} stroke={2.5} /></button>
          <a href="#/planejar" class={tab === 'planejar' ? 'on' : ''} aria-current={tab === 'planejar' ? 'page' : undefined}><Icon n="target" /><span>Planejar</span></a>
          <a href="#/mais" class={tab === 'mais' ? 'on' : ''} aria-current={tab === 'mais' ? 'page' : undefined}><Icon n="more" /><span>Mais</span></a>
        </nav>

        {editor && <TxEditor seed={editor} onClose={() => setEditor(null)} />}

        {dialog && (
          <Sheet title={dialog.title} onClose={() => closeDialog(null)}>
            {dialog.text && <p class="dialog-text">{dialog.text}</p>}
            <div class="dialog-actions">
              {dialog.options.map(([v, label], i) => (
                <button key={v} class={`btn ${i === dialog.options.length - 1 ? (dialog.danger ? 'danger' : 'primary') : ''}`} onClick={() => closeDialog(v)}>{label}</button>
              ))}
              <button class="btn ghost" onClick={() => closeDialog(null)}>Cancelar</button>
            </div>
          </Sheet>
        )}

        {toast && (
          <div class="toast" role="status" key={toast.id}>
            <span>{toast.msg}</span>
            {toast.undo && <button onClick={() => { toast.undo!(); setToast(null); }}>Desfazer</button>}
          </div>
        )}
      </div>
    </UICtx.Provider>
  );
}

export { store };

import type { ComponentChildren } from 'preact';
import { createContext } from 'preact';
import { useContext, useEffect, useRef } from 'preact/hooks';
import { brl } from '../domain/money';
import { store } from '../store';
import type { Tx } from '../domain/types';

// ---------- contexto da interface ----------

export interface EditorSeed { tx?: Tx; defaults?: Partial<Tx> & { categoryName?: string }; }

export interface UI {
  month: string;
  setMonth(m: string): void;
  openEditor(seed?: EditorSeed): void;
  toast(msg: string, undo?: () => void): void;
  confirm(opts: { title: string; text?: string; ok?: string; danger?: boolean }): Promise<boolean>;
  choose(opts: { title: string; text?: string; options: Array<[string, string]> }): Promise<string | null>;
  go(hash: string): void;
}

export const UICtx = createContext<UI>(null as unknown as UI);
export const useUI = () => useContext(UICtx);

// ---------- dinheiro ----------

export function Money({ v, sign = false, cls = '' }: { v: number; sign?: boolean; cls?: string }) {
  if (store.prefs.hideValues) return <span class={`money ${cls}`}>R$ •••••</span>;
  const txt = sign && v > 0 ? `+${brl(v)}` : brl(v);
  return <span class={`money ${cls}`}>{txt}</span>;
}

// ---------- ícones (SVG próprios) ----------

const P: Record<string, string> = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  plus: 'M12 5v14M5 12h14',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeoff: 'M3 3l18 18M10.6 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  left: 'M15 18l-6-6 6-6',
  right: 'M9 18l6-6-6-6',
  close: 'M18 6 6 18M6 6l12 12',
  check: 'M20 6 9 17l-5-5',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
  cloud: 'M17.5 19H7a5 5 0 1 1 1.1-9.9A6 6 0 0 1 19.6 11 4 4 0 0 1 17.5 19z',
  repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  wallet: 'M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14h.01',
  arrows: 'M7 16V4m0 0L3 8m4-4 4 4M17 8v12m0 0 4-4m-4 4-4-4',
  download: 'M12 3v12m0 0-4-4m4 4 4-4M4 21h16',
  upload: 'M12 21V9m0 0-4 4m4-4 4 4M4 3h16',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  tag: 'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01',
  phone: 'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2',
  palette: 'M12 22a10 10 0 1 1 10-10c0 2.8-2.2 3-4 3h-2a2 2 0 0 0-1.4 3.4A2 2 0 0 1 12 22zM7.5 10.5h.01M12 7h.01M16.5 10.5h.01',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
  alert: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
};

export function Icon({ n, size = 22, stroke = 2 }: { n: keyof typeof P | string; size?: number; stroke?: number }) {
  return (
    <svg class="ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={P[n] ?? ''} />
    </svg>
  );
}

// ---------- folha (modal de baixo para cima) ----------

export function Sheet({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('noscroll');
    const first = ref.current?.querySelector<HTMLElement>('[data-autofocus]');
    if (first && window.matchMedia('(pointer: fine)').matches) setTimeout(() => first.focus(), 60);
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('noscroll'); };
  }, []);
  return (
    <div class="sheet-wrap" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div class={`sheet ${wide ? 'wide' : ''}`} ref={ref} role="dialog" aria-modal="true" aria-label={title}>
        <div class="sheet-head">
          <h2>{title}</h2>
          <button class="icon-btn" onClick={onClose} aria-label="Fechar"><Icon n="close" /></button>
        </div>
        <div class="sheet-body">{children}</div>
      </div>
    </div>
  );
}

// ---------- gráficos ----------

export function Donut({ slices, size = 150, thickness = 22, center }: { slices: Array<{ value: number; color: string }>; size?: number; thickness?: number; center?: ComponentChildren }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div class="donut" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Gráfico de gastos por categoria">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" stroke-width={thickness} />
        {total > 0 && slices.map((s, i) => {
          const len = (s.value / total) * c;
          const el = (
            <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} stroke-width={thickness}
              stroke-dasharray={`${Math.max(0, len - 1.5)} ${c}`} stroke-dashoffset={-acc} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
          );
          acc += len;
          return el;
        })}
      </svg>
      {center && <div class="donut-center">{center}</div>}
    </div>
  );
}

export function Bars({ data }: { data: Array<{ label: string; a: number; b: number }> }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  return (
    <div class="bars" role="img" aria-label="Receitas e despesas dos últimos meses">
      {data.map((d) => (
        <div class="bar-col" key={d.label}>
          <div class="bar-pair">
            <div class="bar inc" style={{ height: `${(d.a / max) * 100}%` }} title={brl(d.a)} />
            <div class="bar exp" style={{ height: `${(d.b / max) * 100}%` }} title={brl(d.b)} />
          </div>
          <span class="bar-label">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Progress({ pct, status }: { pct: number; status?: 'ok' | 'alerta' | 'estourado' }) {
  return (
    <div class={`progress ${status ?? 'ok'}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)}>
      <div style={{ width: `${Math.min(100, Math.max(0, pct * 100))}%` }} />
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: string; title: string; text?: string; action?: ComponentChildren }) {
  return (
    <div class="empty">
      <div class="empty-ic"><Icon n={icon} size={28} /></div>
      <strong>{title}</strong>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: Array<[T, string]>; onChange: (v: T) => void; label: string }) {
  return (
    <div class="segmented" role="tablist" aria-label={label}>
      {options.map(([v, t]) => (
        <button type="button" role="tab" aria-selected={v === value} class={v === value ? 'on' : ''} onClick={() => onChange(v)} key={v}>{t}</button>
      ))}
    </div>
  );
}

import type { ISODate } from './types';

const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 12345 -> "R$ 123,45" */
export function brl(cents: number): string {
  return fmt.format((cents || 0) / 100).replace(/ /g, ' ');
}

/**
 * Converte o que a pessoa digitou em centavos.
 * Aceita "50", "50,5", "1.234,56", "1234.56", "R$ 10,00". Retorna null se inválido.
 */
export function parseMoney(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number') return Number.isFinite(input) ? Math.round(input * 100) : null;
  let s = String(input).trim().replace(/r\$\s*/i, '').replace(/\s/g, '');
  if (!s) return null;
  const neg = s.startsWith('-');
  if (neg) s = s.slice(1);
  if (!/^[\d.,]+$/.test(s)) return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastComma > lastDot) {
    // vírgula decimal (padrão brasileiro): pontos são milhar
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (lastDot > -1 && lastComma > -1) {
    // ponto decimal com vírgula de milhar (1,234.56)
    s = s.replace(/,/g, '');
  } else if (lastDot > -1) {
    // só pontos: "1.234" (milhar) ou "12.5" (decimal)
    const parts = s.split('.');
    const tail = parts[parts.length - 1];
    if (parts.length > 2 || tail.length === 3) s = s.replace(/\./g, '');
  }
  if ((s.match(/\./g) || []).length > 1) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  const cents = Math.round(n * 100);
  return neg ? -cents : cents;
}

/** Valor em centavos -> texto para campo de edição ("1234,50") */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',');
}

// ---------- datas (sempre no fuso local, sem horário) ----------

export function toISO(d: Date): ISODate {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function today(): ISODate {
  return toISO(new Date());
}

export function parseISO(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isValidISO(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toISO(parseISO(s)) === s;
}

export function daysInMonth(y: number, m0: number): number {
  return new Date(y, m0 + 1, 0).getDate();
}

/** Soma meses mantendo o dia "âncora" (31 vira 28/29/30 quando o mês é menor). */
export function addMonths(s: ISODate, n: number, anchorDay?: number): ISODate {
  const d = parseISO(s);
  const day = anchorDay ?? d.getDate();
  const total = d.getFullYear() * 12 + d.getMonth() + n;
  const y = Math.floor(total / 12);
  const m0 = total - y * 12;
  return toISO(new Date(y, m0, Math.min(day, daysInMonth(y, m0))));
}

export function addDays(s: ISODate, n: number): ISODate {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** '2026-12' */
export function monthKey(s: ISODate): string {
  return s.slice(0, 7);
}

export function monthBounds(key: string): { start: ISODate; end: ISODate } {
  const [y, m] = key.split('-').map(Number);
  return { start: `${key}-01`, end: `${key}-${String(daysInMonth(y, m - 1)).padStart(2, '0')}` };
}

export function shiftMonth(key: string, n: number): string {
  return monthKey(addMonths(`${key}-01`, n, 1));
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function monthLabel(key: string, short = false): string {
  const [y, m] = key.split('-').map(Number);
  return short ? `${MESES_CURTOS[m - 1]}/${String(y).slice(2)}` : `${MESES[m - 1]} de ${y}`;
}

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function dateLabel(s: ISODate): string {
  const t = today();
  if (s === t) return 'Hoje';
  if (s === addDays(t, -1)) return 'Ontem';
  if (s === addDays(t, 1)) return 'Amanhã';
  const d = parseISO(s);
  const sem = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()];
  const base = `${sem.charAt(0).toUpperCase() + sem.slice(1)}, ${d.getDate()} ${MESES_CURTOS[d.getMonth()]}`;
  return d.getFullYear() === parseISO(t).getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

export function shortDate(s: ISODate): string {
  const d = parseISO(s);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

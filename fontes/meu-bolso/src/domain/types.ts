// Modelo de dados do Meu Bolso. Valores sempre em centavos (inteiros).

export type ISODate = string; // 'AAAA-MM-DD'

export interface Base {
  id: string;
  updatedAt: number; // ms desde 1970 — usado para mesclar dados entre aparelhos
  deleted?: boolean; // "lápide": apagado, mas mantido para a sincronização
}

export type AccountType = 'corrente' | 'poupanca' | 'carteira' | 'cartao' | 'investimento';

export interface Account extends Base {
  name: string;
  type: AccountType;
  initial: number; // saldo inicial (centavos)
  color: string;
  archived?: boolean;
}

export type CatKind = 'despesa' | 'receita';

export interface Category extends Base {
  name: string;
  kind: CatKind;
  icon: string;
  color: string;
}

export type TxType = 'despesa' | 'receita' | 'transferencia';

export interface Tx extends Base {
  type: TxType;
  amount: number; // sempre positivo (centavos)
  date: ISODate;
  accountId: string;
  toAccountId?: string; // só transferência
  categoryId?: string;
  desc: string;
  paid: boolean;
  notes?: string;
  recurrenceId?: string;
  installment?: { group: string; n: number; total: number };
}

export type Freq = 'semanal' | 'mensal' | 'anual';

export interface Recurrence extends Base {
  type: TxType;
  amount: number;
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  desc: string;
  freq: Freq;
  start: ISODate;
  end?: ISODate;
}

export interface Budget extends Base {
  categoryId: string;
  amount: number; // limite mensal
}

export interface Goal extends Base {
  name: string;
  target: number;
  saved: number;
  deadline?: ISODate;
  icon: string;
  color: string;
}

export interface Data {
  schema: 1;
  accounts: Account[];
  categories: Category[];
  txs: Tx[];
  recurrences: Recurrence[];
  budgets: Budget[];
  goals: Goal[];
}

export const COLLECTIONS = ['accounts', 'categories', 'txs', 'recurrences', 'budgets', 'goals'] as const;
export type CollectionName = (typeof COLLECTIONS)[number];

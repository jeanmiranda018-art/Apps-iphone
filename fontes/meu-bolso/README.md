# Meu Bolso — código-fonte

App de controle financeiro pessoal. Um único código gera:

| Plataforma | Como | Onde fica |
|---|---|---|
| iPhone | PWA (Safari → Compartilhar → Adicionar à Tela de Início) | https://jeanmiranda018-art.github.io/Apps-iphone/meu-bolso/ |
| Android | APK (Capacitor) ou PWA pelo Chrome | Releases do GitHub |
| Windows / macOS / Linux | Instalador (Electron) | Releases do GitHub |

## Pastas

- `src/domain/` — regras de negócio (saldos, parcelas, fixos, orçamentos, metas, mesclagem entre aparelhos, CSV)
- `src/store.ts` — dados locais (IndexedDB) e preferências do aparelho
- `src/sync.ts` — sincronização com o Supabase (cofre pessoal "Meu Bolso", função `save_state` com controle de versão)
- `src/ui/` — telas
- `electron/` — app de computador
- `android/` — projeto Android (Capacitor)
- `tests/unit/` — testes de regras e sincronização (Vitest)
- `tests/e2e/` — testes de interface em iPhone 13 Pro, iPhone 16, Android e computador (Playwright)

## Comandos

```bash
npm ci
npm run dev            # desenvolvimento
npm test               # testes unitários
npm run build && npm run test:e2e   # testes de interface
npm run publicar-web   # copia o build para ../../meu-bolso (GitHub Pages)
npm run dist:linux     # instalador Linux (os outros saem pelo GitHub Actions)
```

Cada push em `fontes/meu-bolso/` roda `.github/workflows/meu-bolso.yml`: testes → APK Android → instaladores Windows/macOS/Linux → página de Releases (`meu-bolso-vX.Y.Z`). Para lançar versão nova, aumente `version` no `package.json`.

## Banco de dados

Usa o mesmo projeto Supabase dos apps da família e o script `financas/supabase.sql` (tabelas `households`, `members`, `app_state`, `history`, `state_backups`). Nenhuma tabela nova é necessária: o Meu Bolso guarda um documento `app = 'meu-bolso'` num "cofre" (household) próprio de cada conta, criado automaticamente no primeiro login. Só a chave pública (publishable) fica no app; a proteção é feita pelo RLS.

## Atalhos (Siri)

`#/novo?tipo=despesa&valor=25,90&cat=Mercado&desc=Padaria&data=2026-12-05&pago=1` abre o lançamento já preenchido. Outras rotas: `#/extrato`, `#/extrato?f=pendentes`, `#/planejar`, `#/mais`.

# Apps para iPhone

Aplicativos pessoais e familiares (PWA), um por pasta. Publicados via GitHub Pages:
https://jeanmiranda018-art.github.io/Apps-iphone/

- `financas/` — Finanças Projeto 2028 (sincroniza pelo Supabase; script do banco em `financas/supabase.sql`)
- `slompo-nail/` — Slompo Nail Designer: agenda, clientes, anamnese, caixa, estoque, pacotes, fidelidade e link de agendamento online (`agendar.html`). Sincroniza pelo mesmo Supabase; script extra do agendamento online em `slompo-nail/supabase.sql`
- `meu-bolso/` — Meu Bolso: controle financeiro pessoal (lançamentos, contas, cartões, parcelas, fixos, orçamentos, metas, relatórios, backup). Funciona offline; sincroniza opcionalmente pelo mesmo Supabase, num cofre pessoal. Código-fonte em `fontes/meu-bolso/`; instaladores Android/Windows/macOS/Linux gerados pelo GitHub Actions na página **Releases**
- `modelo/` — modelo base de teste

Nenhum dado pessoal fica neste repositório: os dados ficam no Supabase, protegidos por login e regras de segurança.

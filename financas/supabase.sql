-- =====================================================================
-- Finanças Projeto 2028 — banco de dados no Supabase
-- Cole TUDO no "SQL Editor" do Supabase e clique em "Run". Pode rodar
-- de novo sem problema (o script não apaga dados).
-- Serve também para os próximos apps da família (coluna "app").
-- =====================================================================
create extension if not exists pgcrypto;

-- Família (um "household" com código de convite)
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Família',
  invite_code text not null unique default upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 8)),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Quem faz parte de cada família
create table if not exists public.members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text,
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- Dados de cada app da família (um documento por app, com versão)
create table if not exists public.app_state (
  household_id uuid not null references public.households(id) on delete cascade,
  app text not null,
  data jsonb not null default '{}'::jsonb,
  version bigint not null default 0,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (household_id, app)
);

-- Histórico de alterações (quem fez o quê e quando)
create table if not exists public.history (
  id bigint generated always as identity primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  app text not null,
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  summary text not null,
  at timestamptz not null default now()
);
alter table public.households alter column invite_code set default upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 8));
create index if not exists history_hh_app_at on public.history (household_id, app, at desc);

-- Cópias de segurança automáticas (uma por dia, guardadas por 90 dias)
create table if not exists public.state_backups (
  id bigint generated always as identity primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  app text not null,
  data jsonb not null,
  version bigint not null,
  backed_up_at timestamptz not null default now()
);
create index if not exists backups_hh_app_at on public.state_backups (household_id, app, backed_up_at desc);

-- A pessoa logada faz parte desta família?
create or replace function public.is_member(hid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where household_id = hid and user_id = auth.uid());
$$;

-- Segurança: cada um só enxerga a própria família
alter table public.households    enable row level security;
alter table public.members       enable row level security;
alter table public.app_state     enable row level security;
alter table public.history       enable row level security;
alter table public.state_backups enable row level security;

drop policy if exists households_ver on public.households;
create policy households_ver on public.households for select to authenticated using (public.is_member(id));
drop policy if exists members_ver on public.members;
create policy members_ver on public.members for select to authenticated using (public.is_member(household_id));
drop policy if exists state_ver on public.app_state;
create policy state_ver on public.app_state for select to authenticated using (public.is_member(household_id));
drop policy if exists history_ver on public.history;
create policy history_ver on public.history for select to authenticated using (public.is_member(household_id));
drop policy if exists history_criar on public.history;
create policy history_criar on public.history for insert to authenticated with check (public.is_member(household_id) and user_id = auth.uid());
drop policy if exists backups_ver on public.state_backups;
create policy backups_ver on public.state_backups for select to authenticated using (public.is_member(household_id));
-- (gravar dados só pelas funções abaixo, que conferem tudo)

-- Libera as tabelas do app para quem entrou (as regras RLS acima continuam valendo)
grant usage on schema public to authenticated;
grant select on public.households, public.members, public.app_state, public.history, public.state_backups to authenticated;
grant insert on public.history to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Criar a família
create or replace function public.create_household(p_name text, p_display text)
returns public.households language plpgsql security definer set search_path = public as $$
declare h public.households;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into public.households (name, created_by)
    values (coalesce(nullif(trim(p_name), ''), 'Família'), auth.uid()) returning * into h;
  insert into public.members (household_id, user_id, display_name)
    values (h.id, auth.uid(), nullif(trim(p_display), ''));
  return h;
end $$;

-- Entrar na família com o código
create or replace function public.join_household(p_code text, p_display text)
returns public.households language plpgsql security definer set search_path = public as $$
declare h public.households; n int;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into h from public.households where invite_code = upper(trim(p_code));
  if not found then raise exception 'invalid code'; end if;
  select count(*) into n from public.members where household_id = h.id;
  if n >= 6 and not public.is_member(h.id) then raise exception 'família cheia'; end if;
  insert into public.members (household_id, user_id, display_name)
    values (h.id, auth.uid(), nullif(trim(p_display), ''))
    on conflict (household_id, user_id) do update set display_name = excluded.display_name;
  return h;
end $$;

-- Salvar os dados com controle de versão (evita um celular apagar o que o outro lançou)
create or replace function public.save_state(p_household uuid, p_app text, p_data jsonb, p_version bigint)
returns bigint language plpgsql security definer set search_path = public as $$
declare cur_v bigint; cur_d jsonb;
begin
  if not public.is_member(p_household) then raise exception 'not a member'; end if;
  select version, data into cur_v, cur_d from public.app_state
    where household_id = p_household and app = p_app for update;
  if not found then
    if p_version <> 0 then raise exception 'conflict: version mismatch'; end if;
    begin
      insert into public.app_state (household_id, app, data, version, updated_by)
        values (p_household, p_app, p_data, 1, auth.uid());
    exception when unique_violation then raise exception 'conflict: version mismatch';
    end;
    return 1;
  end if;
  if cur_v <> p_version then raise exception 'conflict: version mismatch'; end if;
  if not exists (select 1 from public.state_backups
                 where household_id = p_household and app = p_app and backed_up_at > now() - interval '1 day') then
    insert into public.state_backups (household_id, app, data, version) values (p_household, p_app, cur_d, cur_v);
    delete from public.state_backups
      where household_id = p_household and app = p_app and backed_up_at < now() - interval '90 days';
  end if;
  update public.app_state set data = p_data, version = cur_v + 1, updated_by = auth.uid(), updated_at = now()
    where household_id = p_household and app = p_app;
  return cur_v + 1;
end $$;

revoke all on function public.create_household(text, text) from public, anon;
revoke all on function public.join_household(text, text) from public, anon;
revoke all on function public.save_state(uuid, text, jsonb, bigint) from public, anon;
grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;
grant execute on function public.save_state(uuid, text, jsonb, bigint) to authenticated;
grant execute on function public.is_member(uuid) to authenticated;

-- Atualização em tempo real no outro iPhone
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'app_state') then
    alter publication supabase_realtime add table public.app_state;
  end if;
end $$;

-- Fotos e PDFs dos comprovantes (privados, só a família vê)
insert into storage.buckets (id, name, public, file_size_limit)
  values ('comprovantes', 'comprovantes', false, 10485760)
  on conflict (id) do nothing;
drop policy if exists comprovantes_ver on storage.objects;
create policy comprovantes_ver on storage.objects for select to authenticated
  using (bucket_id = 'comprovantes' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists comprovantes_enviar on storage.objects;
create policy comprovantes_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'comprovantes' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists comprovantes_apagar on storage.objects;
create policy comprovantes_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'comprovantes' and public.is_member(((storage.foldername(name))[1])::uuid));

select 'Pronto! Banco configurado.' as resultado;

-- =====================================================================
-- Slompo Nail Designer — agendamento online pelo link (página pública)
-- Pré-requisito: o script ../financas/supabase.sql já ter sido rodado
-- (ele cria households, members, app_state, save_state etc.).
-- Cole TUDO no "SQL Editor" do Supabase e clique em "Run".
-- Pode rodar de novo sem problema (não apaga dados).
-- =====================================================================

-- Página pública de agendamento (serviços, horários e horários OCUPADOS —
-- sem nome de cliente). Qualquer pessoa com o link pode LER; só a dona edita.
create table if not exists public.nail_booking_pages (
  slug text primary key check (slug ~ '^[a-z0-9-]{3,40}$'),
  household_id uuid not null references public.households(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Pedidos de horário feitos pelas clientes no link
create table if not exists public.nail_booking_requests (
  id uuid primary key default gen_random_uuid(),
  slug text not null references public.nail_booking_pages(slug) on delete cascade,
  household_id uuid references public.households(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  phone text not null check (char_length(phone) between 8 and 20),
  service_ids text[] not null default '{}',
  service_names text check (char_length(service_names) <= 300),
  start_at timestamptz not null,
  duration_min int not null default 60 check (duration_min between 5 and 600),
  note text check (char_length(note) <= 500),
  status text not null default 'novo',
  created_at timestamptz not null default now()
);
create index if not exists nbr_hh_created on public.nail_booking_requests (household_id, created_at desc);

-- Preenche a família pelo link, força status "novo" e evita spam
create or replace function public.nail_request_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  select household_id into new.household_id from public.nail_booking_pages where slug = new.slug;
  if new.household_id is null then raise exception 'link inválido'; end if;
  new.status := 'novo';
  new.created_at := now();
  if new.start_at < now() then raise exception 'horário já passou'; end if;
  select count(*) into n from public.nail_booking_requests
    where slug = new.slug and phone = new.phone and created_at > now() - interval '1 day';
  if n >= 5 then raise exception 'muitos pedidos hoje para este telefone'; end if;
  return new;
end $$;
drop trigger if exists nail_request_guard on public.nail_booking_requests;
create trigger nail_request_guard before insert on public.nail_booking_requests
  for each row execute function public.nail_request_guard();

alter table public.nail_booking_pages    enable row level security;
alter table public.nail_booking_requests enable row level security;

drop policy if exists nbp_ler on public.nail_booking_pages;
create policy nbp_ler on public.nail_booking_pages for select to anon, authenticated using (true);
drop policy if exists nbp_criar on public.nail_booking_pages;
create policy nbp_criar on public.nail_booking_pages for insert to authenticated with check (public.is_member(household_id));
drop policy if exists nbp_editar on public.nail_booking_pages;
create policy nbp_editar on public.nail_booking_pages for update to authenticated using (public.is_member(household_id)) with check (public.is_member(household_id));
drop policy if exists nbp_apagar on public.nail_booking_pages;
create policy nbp_apagar on public.nail_booking_pages for delete to authenticated using (public.is_member(household_id));

drop policy if exists nbr_criar on public.nail_booking_requests;
create policy nbr_criar on public.nail_booking_requests for insert to anon, authenticated with check (true);
drop policy if exists nbr_ver on public.nail_booking_requests;
create policy nbr_ver on public.nail_booking_requests for select to authenticated using (public.is_member(household_id));
drop policy if exists nbr_editar on public.nail_booking_requests;
create policy nbr_editar on public.nail_booking_requests for update to authenticated using (public.is_member(household_id)) with check (public.is_member(household_id));
drop policy if exists nbr_apagar on public.nail_booking_requests;
create policy nbr_apagar on public.nail_booking_requests for delete to authenticated using (public.is_member(household_id));

grant usage on schema public to anon, authenticated;
grant select on public.nail_booking_pages to anon, authenticated;
grant insert, update, delete on public.nail_booking_pages to authenticated;
grant insert (slug, name, phone, service_ids, service_names, start_at, duration_min, note) on public.nail_booking_requests to anon, authenticated;
grant select, update, delete on public.nail_booking_requests to authenticated;

-- Pedido novo aparece na hora no app
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'nail_booking_requests') then
    alter publication supabase_realtime add table public.nail_booking_requests;
  end if;
end $$;

select 'Pronto! Agendamento online do Slompo Nail configurado.' as resultado;

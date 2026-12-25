-- Stash no mesmo projeto do Wallet: só cria tabelas novas, não toca nas existentes.
begin;

-- uma linha por coisa guardada, para dois aparelhos não apagarem o trabalho um do outro
create table public.stash_items (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item jsonb not null check (jsonb_typeof(item) = 'object' and pg_column_size(item) < 16384),
  updated_at timestamptz not null default now()
);
create index on public.stash_items (user_id);

create table public.stash_prefs (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  aprendido jsonb not null default '{}' check (pg_column_size(aprendido) < 262144),
  km integer check (km >= 0)
);

alter table public.stash_items enable row level security;
alter table public.stash_prefs enable row level security;

create policy own_all on public.stash_items for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_all on public.stash_prefs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.stash_items, public.stash_prefs from anon, authenticated;
grant select, insert, update, delete on public.stash_items, public.stash_prefs to authenticated;

commit;

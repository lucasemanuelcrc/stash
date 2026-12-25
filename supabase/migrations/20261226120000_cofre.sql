-- Cofre do Stash: uma tabela e uma pasta privada de arquivos. Não toca no Wallet.
begin;

create table public.stash_docs (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titulo text not null check (length(btrim(titulo)) between 1 and 120),
  tipo text not null check (tipo in ('Pix', 'Documentos')),
  area text not null check (length(area) between 1 and 40),
  valor_cents bigint check (valor_cents between 0 and 100000000000),
  data date not null,
  caminho text not null unique,
  created_at timestamptz not null default now(),
  -- cada registro só aponta para a pasta do próprio dono
  check (starts_with(caminho, user_id::text || '/'))
);
create index on public.stash_docs (user_id);
alter table public.stash_docs enable row level security;
create policy own_all on public.stash_docs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.stash_docs from anon, authenticated;
grant select, insert, update, delete on public.stash_docs to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('stash-cofre', 'stash-cofre', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

create policy stash_cofre_ler on storage.objects for select to authenticated
  using (bucket_id = 'stash-cofre' and (storage.foldername(name))[1] = auth.uid()::text);
create policy stash_cofre_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'stash-cofre' and (storage.foldername(name))[1] = auth.uid()::text);
create policy stash_cofre_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'stash-cofre' and (storage.foldername(name))[1] = auth.uid()::text);

commit;

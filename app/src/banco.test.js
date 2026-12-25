import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const EU = '00000000-0000-0000-0000-000000000001'
const OUTRO = '00000000-0000-0000-0000-000000000002'
const ITEM = '00000000-0000-0000-0000-00000000000a'

test('cada conta só enxerga e altera o que é seu', async () => {
  const db = new PGlite()
  // o mínimo que o Supabase já traz pronto
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    insert into auth.users values ('${EU}'), ('${OUTRO}');
  `)
  await db.exec(readFileSync(new URL('../../supabase/migrations/20261225120000_stash.sql', import.meta.url), 'utf8'))
  const como = (uid, papel = 'authenticated') => db.exec(`reset role; set app.uid = '${uid}'; set role ${papel}`)
  const linhas = async sql => (await db.query(sql)).rows.length

  await como(EU)
  await db.exec(`insert into stash_items (id, item) values ('${ITEM}', '{"texto":"meu"}'); insert into stash_prefs (km) values (10)`)
  assert.equal(await linhas('select * from stash_items'), 1)

  await como(OUTRO)
  assert.equal(await linhas('select * from stash_items'), 0)
  assert.equal(await linhas('select * from stash_prefs'), 0)
  assert.equal(await linhas(`update stash_items set item = '{}' returning id`), 0)
  assert.equal(await linhas('delete from stash_items returning id'), 0)
  await assert.rejects(db.exec(`insert into stash_items (id, user_id, item) values (gen_random_uuid(), '${EU}', '{}')`), /row-level security/)

  await como('', 'anon')
  await assert.rejects(db.query('select * from stash_items'), /permission denied/)

  await db.exec('reset role')
  await db.exec(`delete from auth.users where id = '${EU}'`)
  assert.equal(await linhas('select * from stash_items'), 0)
})

test('cofre: registro e arquivo ficam presos à pasta do dono', async () => {
  const db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n, '/'))[1:array_length(string_to_array(n, '/'), 1) - 1] $$;
    grant usage on schema auth, storage, public to anon, authenticated;
    grant select, insert, delete on storage.objects to authenticated;
    insert into auth.users values ('${EU}'), ('${OUTRO}');
  `)
  await db.exec(readFileSync(new URL('../../supabase/migrations/20261226120000_cofre.sql', import.meta.url), 'utf8'))
  const como = uid => db.exec(`reset role; set app.uid = '${uid}'; set role authenticated`)
  const doc = (id, caminho) => `insert into stash_docs (id, titulo, tipo, area, data, caminho) values ('${id}', 't', 'Pix', 'Moto', '2026-12-25', '${caminho}')`

  await como(EU)
  await db.exec(doc(ITEM, `${EU}/a.pdf`))
  await db.exec(`insert into storage.objects values ('stash-cofre', '${EU}/a.pdf')`)

  await como(OUTRO)
  assert.equal((await db.query('select * from stash_docs')).rows.length, 0)
  assert.equal((await db.query('select * from storage.objects')).rows.length, 0)
  await assert.rejects(db.exec(`insert into storage.objects values ('stash-cofre', '${EU}/b.pdf')`), /row-level security/)
  await assert.rejects(db.exec(doc(OUTRO, `${EU}/b.pdf`)), /check constraint/)
  assert.equal((await db.query('delete from storage.objects returning name')).rows.length, 0)
})

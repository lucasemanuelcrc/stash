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

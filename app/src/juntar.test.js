import test from 'node:test'
import assert from 'node:assert/strict'
import { juntar } from './juntar.js'

test('junta sem perder nada e fica com a versão mais nova', () => {
  const local = { itens: [{ id: 'a', criado: 1, mudou: 9, t: 'local' }, { id: 'b', criado: 2, t: 'velho' }, { id: 'c', criado: 3 }], aprendido: { x: 'Moto' }, km: 5 }
  const remoto = { itens: [{ id: 'a', criado: 1, t: 'nuvem' }, { id: 'b', criado: 2, mudou: 8, t: 'novo' }, { id: 'd', criado: 4 }], prefs: { aprendido: { y: 'Casa' }, km: null } }
  const r = juntar(local, remoto)
  assert.deepEqual(r.itens.map(i => [i.id, i.t]), [['a', 'local'], ['b', 'novo'], ['c', undefined], ['d', undefined]])
  assert.deepEqual(r.aprendido, { x: 'Moto', y: 'Casa' })
  assert.equal(r.km, 5)
})

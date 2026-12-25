import test from 'node:test'
import assert from 'node:assert/strict'
import { juntar, excluido } from './juntar.js'

test('junta sem perder nada e fica com a versão mais nova', () => {
  const local = { itens: [{ id: 'a', criado: 1, mudou: 9, t: 'local' }, { id: 'b', criado: 2, t: 'velho' }, { id: 'c', criado: 3 }], aprendido: { x: 'Moto' }, km: 5 }
  const remoto = { itens: [{ id: 'a', criado: 1, t: 'nuvem' }, { id: 'b', criado: 2, mudou: 8, t: 'novo' }, { id: 'd', criado: 4 }], prefs: { aprendido: { y: 'Casa' }, km: null } }
  const r = juntar(local, remoto)
  assert.deepEqual(r.itens.map(i => [i.id, i.t]), [['a', 'local'], ['b', 'novo'], ['c', undefined], ['d', undefined]])
  assert.deepEqual(r.aprendido, { x: 'Moto', y: 'Casa' })
  assert.equal(r.km, 5)
})

test('excluído não volta de uma cópia antiga e não guarda o texto', () => {
  const item = { id: 'a', criado: 1, texto: 'segredo', original: 'segredo', area: 'Moto', arquivado: true, mudou: 2 }
  const { itens } = juntar({ itens: [item], aprendido: {} }, { itens: [excluido(item, 3)], prefs: null })
  assert.equal(itens[0].apagado, true)
  assert.doesNotMatch(JSON.stringify(itens), /segredo/)
})

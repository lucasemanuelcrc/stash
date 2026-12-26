import test from 'node:test'
import assert from 'node:assert/strict'
import { juntar, excluido, resumo, lerCopia, recuperarCopia } from './juntar.js'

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

test('resumo do perfil ignora excluídos e conta arquivado só nos dias', () => {
  const dia = 864e5
  const r = resumo([{ criado: dia * 10, area: 'Moto' }, { criado: dia * 10, area: 'Moto' }, { criado: dia * 20, area: 'Casa', arquivado: true }, { criado: 1, apagado: true }])
  assert.deepEqual(r, { pensamentos: 2, areas: 1, dias: 2, desde: dia * 10 })
})

test('restaurar traz o que sumiu ou foi excluído, sem sobrescrever e sem aceitar lixo', () => {
  const id = n => `00000000-0000-4000-8000-00000000000${n}`
  const item = (n, texto) => ({ id: id(n), criado: n, texto, area: 'Moto' })
  const copia = lerCopia(JSON.stringify({ itens: [item(1, 'velho'), item(2, 'excluído'), item(3, 'sumido'), { id: 'x', criado: 1, texto: 'id ruim', area: 'a' }, null] }))
  assert.equal(copia.itens.length, 3)
  const db = { itens: [item(1, 'novo'), excluido(item(2), 5)], aprendido: {}, km: null }
  const r = recuperarCopia(db, copia, 9)
  assert.deepEqual(r.itens.map(i => [i.texto, !!i.apagado]), [['novo', false], ['excluído', false], ['sumido', false]])
  assert.equal(lerCopia('isto não é json'), null)
  assert.equal(lerCopia('{"itens":[]}'), null)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { escolher, porImportancia } from './mente.js'

const agora = Date.UTC(2026, 11, 25)
const item = (id, extra) => ({ id, area: 'Moto', forca: 1, criado: id, ...extra })
const muitos = Array.from({ length: 30 }, (_, n) => item(n))

test('até 25 itens a mente mostra tudo', () => assert.equal(escolher(muitos.slice(0, 25), null, null, agora).modo, 'tudo'))

test('acima de 25 abre só com as áreas', () => {
  assert.equal(escolher(muitos, null, null, agora).modo, 'areas')
  assert.equal(escolher(muitos, 'área que sumiu', null, agora).modo, 'areas')
})

test('área aberta mostra 5 e guarda o resto, sem perder o escolhido', () => {
  const v = escolher(muitos, 'Moto', 0, agora)
  assert.deepEqual(v.itens.map(i => i.id), [29, 28, 27, 26, 25, 0])
  assert.equal(v.resto.length, 24)
  assert.equal(v.total, 30)
})

test('data próxima, depois alimentado, depois recente', () => {
  const lista = [item(1), item(2, { forca: 3 }), item(3, { prazo: agora + 864e5 }), item(4), item(5, { prazo: agora + 90 * 864e5 })]
  assert.deepEqual(porImportancia(lista, agora).map(i => i.id), [3, 2, 5, 4, 1])
})

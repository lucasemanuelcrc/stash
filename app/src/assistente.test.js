import { test } from 'node:test'
import assert from 'node:assert/strict'
import { responder } from './assistente.js'
import { analisar } from './assuntos.js'

const agora = new Date(2026, 11, 25, 10).getTime()
const dia = n => new Date(2026, 11, 25 + n, 12).getTime()
const ativos = [
  { id: 'a', texto: 'revisão da moto', area: 'Moto', prazo: dia(3), criado: agora },
  { id: 'b', texto: 'comprar café', area: 'Compras', criado: agora },
]
const agenda = [{ titulo: 'Avaliação Final Online', prazo: dia(3) }]
const assuntos = analisar({ itens: ativos, fichas: [], financas: null, hojeISO: '2026-12-25', agora })
const ver = p => responder(p, { ativos, agenda, assuntos, agora })

test('só responde pergunta', () => {
  assert.equal(ver('revisão da moto sexta'), null)
  assert.equal(ver('tenho que lavar o carro'), null)
  assert.equal(ver('o que meu pai disse?'), null)
})

test('semana junta o guardado e a agenda', () => {
  const r = ver('o que tenho essa semana?')
  assert.equal(r.titulo, '2 coisa(s) nos próximos 7 dias')
  assert.equal(ver('o que tenho hoje?').linhas.length, 0)
})

test('assunto, prova, compras e contas', () => {
  assert.deepEqual(ver('o que falta na moto?').linhas.map(l => l.id), ['a'])
  assert.equal(ver('quando é a prova?').titulo, 'Faltam 3 dias')
  assert.equal(ver('o que preciso comprar?').titulo, '1 para comprar')
  assert.equal(ver('o que preciso pagar?').titulo, 'Nenhuma conta à vista')
})

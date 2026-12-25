import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analisar, lerDias, lerResposta, perguntaDoDia, previsao, relacionados } from './assuntos.js'

const agora = new Date(2026, 11, 25, 9).getTime() // sexta
const ontem = agora - 864e5
const item = (id, texto, extra) => ({ id, texto, criado: ontem, ...extra })
const ficha = (assunto, campo, valor, extra) => ({ assunto, campo, valor, criado: ontem, mudou: ontem, ...extra })
const ver = (id, itens, fichas, mais) => analisar({ itens, fichas, agora, ...mais }).find(a => a.id === id)

test('dias e respostas escritas', () => {
  assert.deepEqual(lerDias('segunda e quarta'), [1, 3])
  assert.deepEqual(lerDias('segunda a sexta'), [1, 2, 3, 4, 5])
  assert.deepEqual(lerDias('Terça-feira e sábado'), [2, 6])
  assert.deepEqual(lerDias('de vez em quando'), [])
  assert.equal(lerResposta('numero', '17.650 km'), 17650)
  assert.equal(lerResposta('numero', 'umas 17 mil'), null)
  assert.equal(lerResposta('dias', 'nunca'), null)
})

test('moto: calcula o óleo com as respostas e avisa quando passa', () => {
  const com = km => ver('moto', [], [ficha('moto', 'km', km), ficha('moto', 'oleoKm', 17000), ficha('moto', 'oleoCada', 1000)]).linhas[0]
  assert.deepEqual(com(17200), { texto: 'Faltam 800 km para trocar o óleo', alerta: false })
  assert.equal(com(18100).texto, 'O óleo passou 100 km do ponto de troca')
})

test('a palavra ativa o assunto; "trabalho da faculdade" não vira emprego', () => {
  const itens = [item('1', 'trabalho da faculdade', { prazo: new Date(2026, 11, 28, 12).getTime() })]
  const todos = analisar({ itens, fichas: [], agora })
  assert.deepEqual(todos.filter(a => a.ativo).map(a => a.id), ['faculdade'])
  assert.equal(todos.find(a => a.id === 'faculdade').linhas[0].texto, 'em 3 dias: trabalho da faculdade')
})

test('uma pergunta por dia, pulando o que foi dispensado ou adiado', () => {
  const itens = [item('1', 'revisão da moto')]
  const perguntar = fichas => perguntaDoDia(analisar({ itens, fichas, agora }), fichas, agora)?.campo.id ?? null
  assert.equal(perguntar([]), 'km')
  assert.equal(perguntar([ficha('moto', 'km', 17000)]), 'oleoKm')
  assert.equal(perguntar([ficha('moto', 'km', null, { nao: true }), ficha('moto', 'oleoKm', null, { adiado: agora + 864e5 })]), 'oleoCada')
  assert.equal(perguntar([ficha('moto', 'km', 17000, { mudou: agora })]), null)
})

test('compras monta a lista e relacionados acha o que tem a ver', () => {
  const itens = [item('1', 'comprar detergente'), item('2', 'comprar óleo da moto'), item('3', 'revisão da moto')]
  assert.equal(ver('compras', itens, []).linhas[0].texto, '2 para comprar')
  assert.deepEqual(relacionados(itens[2], itens).map(i => i.id), ['2'])
})

test('"segunda feira" não é ir à feira', () => {
  assert.equal(ver('compras', [item('1', 'segunda feira revisão da moto')], []).ativo, false)
  assert.equal(ver('compras', [item('1', 'tomate na feira')], []).ativo, true)
})

test('previsão do óleo: pelo ritmo das leituras, e calada sem base', () => {
  const dia = n => agora - n * 864e5
  const leituras = [{ valor: 16600, em: dia(60) }, { valor: 17200, em: agora }]
  assert.equal(previsao(leituras, 18000), agora + 80 * 864e5)
  assert.equal(previsao(leituras.slice(1), 18000), null)
  assert.equal(previsao([{ valor: 17000, em: dia(3) }, { valor: 17200, em: agora }], 18000), null)
  assert.equal(previsao([], 18000), null)
  const linhas = ver('moto', [], [ficha('moto', 'km', 17200, { historico: leituras }), ficha('moto', 'oleoKm', 17000), ficha('moto', 'oleoCada', 1000)]).linhas
  assert.match(linhas[1].texto, /por volta de 15 de março/)
})

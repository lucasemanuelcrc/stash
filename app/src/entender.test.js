import { test } from 'node:test'
import assert from 'node:assert/strict'
import { entender, aprender, prazo, limpar, link, compartilhado } from './entender.js'

const frase = 'prova de banco de dados sexta'

test('na dúvida dá um palpite e pede confirmação', () => {
  assert.deepEqual(entender(frase, {}), { area: 'Estudo', certeza: false })
  assert.deepEqual(entender('xyz qualquer', {}), { area: null, certeza: false })
})
test('depois de confirmar, não pergunta mais', () => {
  const a = aprender({}, frase, 'Estudo', 'Estudo')
  assert.deepEqual(entender('prova de redes', a), { area: 'Estudo', certeza: true })
})
test('a escolha do usuário vence o palpite', () => {
  const a = aprender({}, 'comprar ração', 'Cachorro', 'Dinheiro')
  assert.equal(entender('ração acabando', a).area, 'Cachorro')
})
test('etiqueta manda, e palavra como "constructor" não quebra', () => {
  assert.deepEqual(entender('revisar #saude', {}), { area: 'Saúde', certeza: true })
  assert.equal(entender('constructor', {}).area, null)
})
test('datas, texto limpo e link', () => {
  const sexta = new Date(2026, 11, 25)
  assert.equal(new Date(prazo('prova sexta', sexta)).getDate(), 1)
  assert.equal(new Date(prazo('pagar amanhã', sexta)).getDate(), 26)
  assert.equal(prazo('sem data', sexta), null)
  assert.equal(limpar('trocar óleo #moto'), 'trocar óleo')
  assert.equal(limpar('ideia de app https://a.com/x'), 'ideia de app')
  assert.equal(limpar('https://a.com/x'), 'https://a.com/x')
  assert.equal(link('ver https://a.com/x agora'), 'https://a.com/x')
  assert.equal(link('javascript:alert(1)'), null)
})

test('compartilhado junta os campos sem repetir o link', () => {
  const link = 'https://exemplo.com/reel/1'
  assert.equal(compartilhado('?' + new URLSearchParams({ titulo: 'Óleo da moto', texto: 'veja ' + link, url: link })), 'Óleo da moto veja ' + link)
  assert.equal(compartilhado('?' + new URLSearchParams({ texto: link, url: link })), link)
  assert.equal(compartilhado(''), '')
})

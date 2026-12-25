import { test } from 'node:test'
import assert from 'node:assert/strict'
import { entender, aprender, prazo, limpar, link, compartilhado, quando, daSemana } from './entender.js'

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

test('datas escritas e faladas, contadas a partir de sexta, 25/12/2026', () => {
  const hoje = new Date(2026, 11, 25, 9)
  const iso = t => t && new Date(t).toLocaleDateString('en-CA')
  const le = texto => { const q = quando(texto, hoje); return q && (q.fim ? [iso(q.inicio), iso(q.fim)] : iso(q.inicio)) }
  const casos = {
    'trocar o óleo da moto dia 10': '2027-01-10',
    'pagar dia 25': '2026-12-25',
    'conferir dia 31': '2026-12-31',
    'marcar dentista 15/01': '2027-01-15',
    'renovar a CNH em 10 de março': '2027-03-10',
    'entrega 20/02/2028': '2028-02-20',
    'revisar a relação daqui a 3 dias': '2026-12-28',
    'voltar daqui 2 semanas': '2027-01-08',
    'ver em 1 mês': '2027-01-25',
    'depois de amanhã tem prova': '2026-12-27',
    'trocar o óleo no final do ano': '2026-12-31',
    'fechar as contas no fim do mês': '2026-12-31',
    'arrumar a torneira semana que vem': '2026-12-28',
    'segunda-feira trocar a arruela': '2026-12-28',
    'viagem dia 15 de janeiro até o dia 18': ['2027-01-15', '2027-01-18'],
    'viagem do dia 30 ao dia 2': ['2026-12-30', '2027-01-02'],
    'férias 15/01 a 18/01': ['2027-01-15', '2027-01-18'],
    'congresso dias 15 a 18 de janeiro': ['2027-01-15', '2027-01-18'],
    'recesso de 20/12 até 05/01': ['2026-12-20', '2027-01-05'],
    'parcela 10/12 do celular': null,
    'comprar 1/2 kg de café': null,
    'estudar de 3 a 4 horas': null,
    'loja aberta 24/7': null,
    'prazo 31/02': null,
    'ver https://a.com/15/01 depois': null,
    'comprar detergente': null,
  }
  for (const [texto, certo] of Object.entries(casos)) assert.deepEqual(le(texto), certo, texto)
})

test('a semana traz atrasados e os próximos 7 dias, em ordem', () => {
  const item = (id, dia) => ({ id, prazo: dia && new Date(2026, 11, dia, 12).getTime() })
  const itens = [item('longe', 35), item('nove', 33), item('sete', 32), item('atrasado', 20), item('sem', null), item('hoje', 25)]
  assert.deepEqual(daSemana(itens, new Date(2026, 11, 25, 9)).map(i => i.id), ['atrasado', 'hoje', 'sete'])
})

test('"comprar" não vira assunto aprendido, nem o que já estava guardado', () => {
  assert.deepEqual(aprender({}, 'comprar café', 'Dinheiro', 'Dinheiro'), {})
  assert.deepEqual(entender('comprar pão', { comprar: 'Dinheiro' }), { area: 'Dinheiro', certeza: false })
})

test('avaliação é assunto de estudo', () => assert.equal(entender('Avaliação Final Online', {}).area, 'Estudo'))

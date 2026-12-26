import { test } from 'node:test'
import assert from 'node:assert/strict'
import { agendasMinhas, deEventos, deTarefas, paraMente, chaveDe, visiveis, corpoDoEvento } from './agenda.js'

test('agenda: fica o que é meu; feriado, aniversário e cancelado saem', () => {
  const agendas = [{ id: 'eu@x.com', accessRole: 'owner' }, { id: 'pt.brazilian#holiday@group.v.calendar.google.com', accessRole: 'reader' }, { id: 'addressbook#contacts@group.v.calendar.google.com', accessRole: 'owner' }, { id: 'time', accessRole: 'reader' }]
  assert.deepEqual(agendasMinhas(agendas).map(a => a.id), ['eu@x.com'])
  const eventos = deEventos([
    { id: '1', summary: 'Revisão', start: { dateTime: '2026-12-28T10:00:00-03:00' } },
    { id: '2', eventType: 'birthday', start: { date: '2026-12-28' } },
    { id: '3', status: 'cancelled', start: { date: '2026-12-28' } },
    { id: '4', start: { date: '2026-12-29' } },
  ])
  assert.deepEqual(eventos.map(e => [e.id, e.titulo, e.hora]), [['1', 'Revisão', true], ['4', 'Sem título', false]])
  assert.equal(new Date(eventos[1].prazo).getDate(), 29)
  const tarefas = deTarefas([{ id: 'a', title: 'Pagar', due: '2026-12-30T00:00:00.000Z' }, { id: 'b', title: 'sem data' }, { id: 'c', status: 'completed', due: '2026-12-30T00:00:00.000Z' }])
  assert.deepEqual(tarefas.map(t => [t.id, new Date(t.prazo).getDate()]), [['a', 30]])
})

test('mente: só os próximos 30 dias, repetição uma vez, sem área vai para Agenda', () => {
  const agora = new Date('2026-12-25T12:00').getTime()
  const em = n => agora + n * 864e5
  const lista = [{ id: 'v', titulo: 'ontem', prazo: em(-1) }, { id: 'a', titulo: 'moto', serie: 's', prazo: em(1) }, { id: 'b', titulo: 'moto', serie: 's', prazo: em(8) }, { id: 'c', titulo: 'x', prazo: em(5) }, { id: 'l', titulo: 'longe', prazo: em(40) }]
  assert.deepEqual(paraMente(lista, agora, t => (t === 'moto' ? 'Moto' : null)).map(i => [i.id, i.area]), [['g:a', 'Moto'], ['g:c', 'Agenda']])
})

test('ocultar: some o evento, e a repetição inteira', () => {
  const lista = [{ id: 'a', serie: 's' }, { id: 'b', serie: 's' }, { id: 'c' }, { id: 'd' }]
  assert.deepEqual(visiveis(lista, ['s', 'c']).map(i => i.id), ['d'])
  assert.equal(chaveDe({ id: 'g:a', chave: 's' }), 's')
})

test('evento de dia inteiro termina no dia seguinte, inclusive na virada do ano', () => {
  const dia = (a, m, d) => new Date(a, m, d, 12).getTime()
  assert.deepEqual(corpoDoEvento('revisão', dia(2026, 11, 31), null), { summary: 'revisão', start: { date: '2026-12-31' }, end: { date: '2027-01-01' } })
  assert.equal(corpoDoEvento('viagem', dia(2027, 0, 2), dia(2027, 0, 5)).end.date, '2027-01-06')
})

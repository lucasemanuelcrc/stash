import { test } from 'node:test'
import assert from 'node:assert/strict'
import { agendasMinhas, deEventos, deTarefas } from './agenda.js'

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

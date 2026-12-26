// O que vem do Google e entra no Stash: só o que foi colocado pela pessoa. Funções puras, sem rede.

// agendas da própria conta; feriados, aniversários e agendas assinadas ficam de fora
export const agendasMinhas = lista => lista.filter(c => c.accessRole === 'owner' && !/#(holiday|contacts)@/.test(c.id))

const FORA = ['birthday', 'fromGmail', 'workingLocation']
const meiaNoite = data => new Date(data + 'T00:00').getTime()

export const deEventos = eventos => eventos
  .filter(e => e.status !== 'cancelled' && !FORA.includes(e.eventType) && e.start)
  .map(e => ({ id: e.id, titulo: e.summary || 'Sem título', prazo: e.start.date ? meiaNoite(e.start.date) : Date.parse(e.start.dateTime), hora: !!e.start.dateTime, link: e.htmlLink, serie: e.recurringEventId }))

// tarefas (os antigos "lembretes") só têm o dia; concluídas e sem data não entram
export const deTarefas = tarefas => tarefas
  .filter(t => t.status !== 'completed' && t.due)
  .map(t => ({ id: t.id, titulo: t.title || 'Sem título', prazo: meiaNoite(t.due.slice(0, 10)), hora: false, link: t.webViewLink }))

// o que vira ponto na Mente: os próximos 30 dias, cada repetição uma vez, na área que o título sugere
export function paraMente(itens, agora, areaDe) {
  const hoje = new Date(agora).setHours(0, 0, 0, 0)
  const vistos = new Set()
  return itens
    .filter(i => i.prazo >= hoje && i.prazo < hoje + 30 * 864e5)
    .filter(i => !i.serie || (!vistos.has(i.serie) && vistos.add(i.serie)))
    .map(i => ({ id: 'g:' + i.id, chave: i.serie ?? i.id, texto: i.titulo, area: areaDe(i.titulo) ?? 'Agenda', forca: 1, criado: agora, prazo: i.prazo, hora: i.hora, link: i.link, google: true }))
}

// ocultar vale para a série inteira de um evento que se repete
export const chaveDe = i => i.chave ?? i.serie ?? i.id
export const visiveis = (itens, ocultos) => itens.filter(i => !ocultos.includes(chaveDe(i)))

// evento de dia inteiro: no Google o fim é o dia seguinte ao último
export function corpoDoEvento(titulo, inicio, fim) {
  const dia = (t, mais = 0) => { const d = new Date(t); d.setDate(d.getDate() + mais); return d.toLocaleDateString('en-CA') }
  return { summary: titulo, start: { date: dia(inicio) }, end: { date: dia(fim ?? inicio, 1) } }
}

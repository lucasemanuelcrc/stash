// O que vem do Google e entra no Stash: só o que foi colocado pela pessoa. Funções puras, sem rede.

// agendas da própria conta; feriados, aniversários e agendas assinadas ficam de fora
export const agendasMinhas = lista => lista.filter(c => c.accessRole === 'owner' && !/#(holiday|contacts)@/.test(c.id))

const FORA = ['birthday', 'fromGmail', 'workingLocation']
const meiaNoite = data => new Date(data + 'T00:00').getTime()

export const deEventos = eventos => eventos
  .filter(e => e.status !== 'cancelled' && !FORA.includes(e.eventType) && e.start)
  .map(e => ({ id: e.id, titulo: e.summary || 'Sem título', prazo: e.start.date ? meiaNoite(e.start.date) : Date.parse(e.start.dateTime), hora: !!e.start.dateTime, link: e.htmlLink }))

// tarefas (os antigos "lembretes") só têm o dia; concluídas e sem data não entram
export const deTarefas = tarefas => tarefas
  .filter(t => t.status !== 'completed' && t.due)
  .map(t => ({ id: t.id, titulo: t.title || 'Sem título', prazo: meiaNoite(t.due.slice(0, 10)), hora: false, link: t.webViewLink }))

// Perguntas prontas na barra, sem IA: reconhece palavras e responde com o que o Stash já sabe.
import { daSemana, semAcento } from './entender.js'

const DIA = 864e5
const ASSUNTO = [
  ['moto', /\bmoto\b/],
  ['carro', /\bcarro\b|\bipva\b/],
  ['faculdade', /faculdade|\baulas?\b|semestre|\bmateria/],
  ['trabalho', /(no|do) trabalho|expediente|plantao|reuniao/],
  ['saude', /saude|medico|dentista|consulta|remedio|academia|treino|\bexame/],
  ['casa', /\bcasa\b|faxina|aluguel/],
  ['viagem', /viagem|viajar|passagem/],
]

export const ePergunta = texto => /\?\s*$/.test(texto) || /^(o que|quando|qual|quais|quanto|como (esta|ta))\b/.test(semAcento(texto.trim()))

export function responder(texto, { ativos, agenda = [], assuntos, agora = Date.now() }) {
  if (!ePergunta(texto)) return null
  const t = semAcento(texto)
  const hoje = new Date(agora).setHours(0, 0, 0, 0)
  const dias = i => Math.round((new Date(i.prazo).setHours(0, 0, 0, 0) - hoje) / DIA)
  const datadas = [...ativos.filter(i => i.prazo), ...agenda.filter(i => i.prazo >= hoje).map(i => ({ texto: i.titulo, prazo: i.prazo }))].sort((a, b) => a.prazo - b.prazo)
  const linha = i => ({
    id: i.id,
    quando: new Date(i.prazo).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' }).replace('.', ''),
    texto: i.texto,
    alerta: dias(i) <= 1,
  })
  const doAssunto = id => assuntos.find(a => a.id === id)
  const achado = ASSUNTO.find(([, palavras]) => palavras.test(t))

  if (/\bprovas?\b|avaliacao/.test(t)) {
    const provas = datadas.filter(i => dias(i) >= 0 && /prova|avaliacao|seminario|\btcc\b|entrega/.test(semAcento(i.texto))).slice(0, 4)
    const n = provas.length && dias(provas[0])
    return { rotulo: 'Provas', titulo: !provas.length ? 'Nenhuma prova marcada' : n === 0 ? 'É hoje' : n === 1 ? 'É amanhã' : `Faltam ${n} dias`, linhas: provas.map(linha) }
  }

  if (achado) {
    const a = doAssunto(achado[0])
    const marcadas = datadas.filter(i => dias(i) >= -7 && (i.area === a.nome || a.gatilho.test(semAcento(i.texto)))).slice(0, 4)
    // as linhas do assunto que só repetem algo já listado ficam de fora
    const sabe = a.linhas.filter(l => !marcadas.some(i => l.texto.includes(i.texto))).map(l => ({ id: l.item?.id, texto: l.texto, alerta: l.alerta }))
    const soltas = a.itens.filter(i => !i.prazo && !sabe.some(l => l.id === i.id)).slice(-3).map(i => ({ id: i.id, texto: i.texto }))
    const destaque = sabe.find(l => l.alerta) ?? (marcadas.length ? null : sabe[0])
    const linhas = [...marcadas.map(linha), ...sabe.filter(l => l !== destaque), ...soltas]
    const titulo = destaque?.texto ?? (marcadas.length ? `${marcadas.length} com data marcada` : linhas.length ? `${linhas.length} anotado(s)` : 'Nada anotado ainda')
    return { rotulo: a.nome, titulo, linhas, dados: a.campos.length > 0 }
  }

  if (/comprar|mercado/.test(t)) {
    const linhas = doAssunto('compras').linhas.filter(l => l.item).map(l => ({ id: l.item.id, texto: l.texto }))
    return { rotulo: 'Compras', titulo: linhas.length ? `${linhas.length} para comprar` : 'Nada na lista', linhas }
  }

  if (/pagar|\bcontas?\b|boleto|fatura|venc/.test(t)) {
    const linhas = doAssunto('contas').linhas
    return { rotulo: 'Contas · 7 dias', titulo: linhas.length ? `${linhas.length} para pagar` : 'Nenhuma conta à vista', linhas }
  }

  const periodo = /amanha/.test(t) ? [1, 'amanhã'] : /\bhoje\b/.test(t) ? [0, 'hoje'] : /semana/.test(t) ? [7, 'nos próximos 7 dias'] : null
  if (!periodo) return null
  const [ate, nome] = periodo
  const lista = ate === 7 ? daSemana(datadas, new Date(agora)) : datadas.filter(i => dias(i) === ate)
  return { rotulo: 'Agenda', titulo: lista.length ? `${lista.length} coisa(s) ${nome}` : `Nada marcado ${nome}`, linhas: lista.map(linha) }
}

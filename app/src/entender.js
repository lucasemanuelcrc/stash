// Entende o que foi escrito sem IA: etiquetas, palavras conhecidas e o que o usuário já ensinou.
export const semAcento = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export const PALPITES = {
  Estudo: 'prova estudar estudo aula faculdade curso python java sql redes avaliacao',
  Moto: 'moto oleo capacete corrente pneu oficina',
  Dinheiro: 'pix pagar boleto conta comprar salario fatura',
  Projetos: 'projeto app sistema site ideia',
  Saúde: 'medico consulta academia remedio dentista treino',
  Casa: 'casa mercado limpar aluguel',
}
const VAZIAS = new Set('para pra com uma uns das dos que sexta sabado domingo segunda terca quarta quinta hoje amanha preciso fazer tenho sobre quando mais novo nova'.split(' '))
// dizem o que fazer, não de que assunto é: não valem como coisa aprendida
const GENERICAS = new Set(['comprar', 'acabou', 'acabando'])
export const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado']

export const palavras = t =>
  semAcento(t).replace(/https?:\S+|#\S+/g, ' ').match(/[a-z]{3,}/g)?.filter(p => !VAZIAS.has(p)) ?? []

export const limpar = t => t.replace(/https?:\/\/\S+|#[\p{L}\d]+/gu, '').replace(/\s+/g, ' ').trim() || t.trim()

export const link = t => t.match(/https?:\/\/\S+/)?.[0] ?? null

// o que outro app mandou pelo "Compartilhar"; o mesmo link costuma vir repetido em dois campos
export function compartilhado(busca) {
  const p = new URLSearchParams(busca)
  const partes = ['titulo', 'texto', 'url'].map(k => p.get(k)?.trim()).filter(Boolean)
  return partes.filter((x, i) => !partes.some((y, j) => j !== i && y.includes(x) && (y !== x || j < i))).join(' ').slice(0, 3000)
}

export function entender(texto, aprendido) {
  const tag = texto.match(/#([\p{L}\d]+)/u)?.[1]
  if (tag) {
    const conhecida = Object.keys(PALPITES).find(a => semAcento(a) === semAcento(tag))
    return { area: conhecida ?? tag[0].toUpperCase() + tag.slice(1), certeza: true }
  }
  const votos = {}
  for (const p of palavras(texto)) {
    if (GENERICAS.has(p)) continue
    const a = Object.hasOwn(aprendido, p) ? aprendido[p] : null
    if (a) votos[a] = (votos[a] ?? 0) + 1
  }
  const sabida = Object.keys(votos).sort((a, b) => votos[b] - votos[a])[0]
  if (sabida) return { area: sabida, certeza: true }
  const achou = Object.entries(PALPITES).find(([, lista]) => palavras(texto).some(p => lista.split(' ').includes(p)))
  return { area: achou?.[0] ?? null, certeza: false }
}

// Confirmando o palpite, aprende só as palavras que o justificam; escolhendo outra área, aprende todas.
export function aprender(aprendido, texto, area, palpite) {
  const todas = palavras(texto)
  const doPalpite = area === palpite ? todas.filter(p => PALPITES[area]?.split(' ').includes(p)) : []
  const novo = { ...aprendido }
  for (const p of doPalpite.length ? doPalpite : todas) if (!GENERICAS.has(p)) novo[p] = area
  return novo
}

const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
// um dia escrito: "15", "15/01", "15/01/2027", "15 de janeiro [de 2027]"
const DIA = String.raw`(\d{1,2})[º°]?(?:\/(\d{2})(?:\/(\d{4}))?| de (${MESES.join('|')})(?: de (\d{4}))?)?(?![\d/])`
const PERIODO = new RegExp(String.raw`\b(dias? )?\b${DIA} (?:ate|a|ao) (?:o )?(dia )?${DIA}`)
const UM_DIA = new RegExp(String.raw`\b(dia )?\b${DIA}`, 'g')

const meioDia = (ano, mes, dia) => {
  const d = new Date(ano, mes, dia, 12)
  return d.getMonth() === ((mes % 12) + 12) % 12 && d.getDate() === dia ? d : null // 31/02 não vira março
}
const partes = ([dia, mm, aaaa, nome, ano]) => ({ dia: Number(dia), mes: mm ? Number(mm) - 1 : nome ? MESES.indexOf(nome) : null, ano: Number(aaaa ?? ano) || null })

// a primeira vez, de "desde" em diante, em que esse dia existe
function proxima({ dia, mes, ano }, desde) {
  if (mes !== null && (mes < 0 || mes > 11)) return null
  if (ano) return meioDia(ano, mes, dia)
  for (let k = 0; k <= 12; k++) {
    const d = mes === null ? meioDia(desde.getFullYear(), desde.getMonth() + k, dia) : meioDia(desde.getFullYear() + k, mes, dia)
    if (d && d >= desde) return d
  }
  return null
}

function escrita(t, hoje) {
  const p = PERIODO.exec(t)
  if (p) {
    const a = partes(p.slice(2, 7))
    const b = partes(p.slice(8, 13))
    // "3 a 4 horas" não é período: precisa de "dia" ou de um mês
    if (p[1] || a.mes !== null || b.mes !== null) {
      a.mes ??= b.mes
      a.ano ??= b.ano
      // quem já começou e ainda não terminou fica neste ano
      let fim = proxima(b, hoje)
      let inicio = fim && (a.mes === null ? meioDia(fim.getFullYear(), fim.getMonth() - (a.dia > b.dia), a.dia) : meioDia(fim.getFullYear() - (a.mes > fim.getMonth()), a.mes, a.dia))
      if (inicio && fim >= inicio) return { inicio, fim }
    }
  }
  for (const m of t.matchAll(UM_DIA)) {
    const x = partes(m.slice(2))
    if (!m[1] && x.mes === null) continue
    if (/parcela\s*$/.test(t.slice(0, m.index))) continue // "parcela 10/12" é contagem, não data
    const inicio = proxima(x, hoje)
    if (inicio) return { inicio }
  }
  return null
}

function falada(t, hoje) {
  const daqui = (dias, meses = 0) => ({ inicio: new Date(hoje.getFullYear(), hoje.getMonth() + meses, hoje.getDate() + dias, 12) })
  if (/\bdepois de amanha\b/.test(t)) return daqui(2)
  if (/\bhoje\b/.test(t)) return daqui(0)
  if (/\bamanha\b/.test(t)) return daqui(1)
  const em = /\b(?:daqui (?:a )?|em )(\d{1,3}) (dia|semana|mes)/.exec(t)
  if (em) return em[2] === 'mes' ? daqui(0, Number(em[1])) : daqui(Number(em[1]) * (em[2] === 'dia' ? 1 : 7))
  if (/\b(?:fim|final) d[oe] ano\b/.test(t)) return { inicio: new Date(hoje.getFullYear(), 11, 31, 12) }
  if (/\b(?:fim|final) d[oe] mes\b/.test(t)) return { inicio: new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0, 12) }
  const i = DIAS.findIndex(n => new RegExp(`\\b${n}\\b`).test(t))
  if (i >= 0) return daqui((i - hoje.getDay() + 7) % 7 || 7)
  if (/\b(?:semana que vem|proxima semana)\b/.test(t)) return daqui((8 - hoje.getDay()) % 7 || 7)
  return null
}

// a data citada no texto: { inicio, fim } em milissegundos (fim só em período), ou null
export function quando(texto, agora = new Date()) {
  const t = semAcento(texto).replace(/https?:\S+/g, ' ')
  const hoje = new Date(agora)
  hoje.setHours(12, 0, 0, 0)
  const achou = escrita(t, hoje) ?? falada(t, hoje)
  return achou && { inicio: achou.inicio.getTime(), fim: achou.fim && achou.fim > achou.inicio ? achou.fim.getTime() : null }
}

export const prazo = (texto, agora) => quando(texto, agora)?.inicio ?? null

export function porExtenso(inicio, fim) {
  const dia = t => new Date(t).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  return fim ? `${dia(inicio)} até ${dia(fim)}` : dia(inicio)
}

// atrasados e o que começa nos próximos 7 dias, do mais antigo ao mais distante
export function daSemana(itens, agora = new Date()) {
  const limite = new Date(agora)
  limite.setHours(23, 59, 59, 999)
  limite.setDate(limite.getDate() + 7)
  return itens.filter(i => i.prazo && i.prazo <= limite.getTime()).sort((a, b) => a.prazo - b.prazo)
}

// Entende o que foi escrito sem IA: etiquetas, palavras conhecidas e o que o usuário já ensinou.
export const semAcento = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export const PALPITES = {
  Estudo: 'prova estudar estudo aula faculdade curso python java sql redes',
  Moto: 'moto oleo capacete corrente pneu oficina',
  Dinheiro: 'pix pagar boleto conta comprar salario fatura',
  Projetos: 'projeto app sistema site ideia',
  Saúde: 'medico consulta academia remedio dentista treino',
  Casa: 'casa mercado limpar aluguel',
}
const VAZIAS = new Set('para pra com uma uns das dos que sexta sabado domingo segunda terca quarta quinta hoje amanha preciso fazer tenho sobre quando mais novo nova'.split(' '))
const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado']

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
  for (const p of doPalpite.length ? doPalpite : todas) novo[p] = area
  return novo
}

export function prazo(texto, agora = new Date()) {
  const t = semAcento(texto)
  const d = new Date(agora)
  d.setHours(12, 0, 0, 0)
  if (/\bhoje\b/.test(t)) return d.getTime()
  if (/\bamanha\b/.test(t)) {
    d.setDate(d.getDate() + 1)
    return d.getTime()
  }
  const i = DIAS.findIndex(n => new RegExp(`\\b${n}\\b`).test(t))
  if (i < 0) return null
  d.setDate(d.getDate() + ((i - d.getDay() + 7) % 7 || 7))
  return d.getTime()
}

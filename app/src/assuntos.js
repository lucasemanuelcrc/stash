// O "segundo cérebro" sem IA: cada assunto reconhece palavras, pergunta pouco e devolve algo com as respostas.
import { DIAS, palavras, semAcento, daSemana } from './entender.js'
import { proximos } from './contas.js'

const DIA_MS = 864e5
const meioDia = t => new Date(t).setHours(12, 0, 0, 0)
const faltam = (t, agora) => Math.round((meioDia(t) - meioDia(agora)) / DIA_MS)
const emDias = n => (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`)
const km = n => `${n.toLocaleString('pt-BR')} km`

// "segunda e quarta", "segunda a sexta", "todo dia" → dias da semana (0 = domingo)
export function lerDias(texto) {
  const t = semAcento(texto)
  if (/todo(s os)? dia/.test(t)) return [0, 1, 2, 3, 4, 5, 6]
  const nomes = DIAS.join('|')
  const achados = new Set()
  const resto = t.replace(new RegExp(`(${nomes})(?:-feira)? (?:a|ate) (${nomes})`, 'g'), (_, a, b) => {
    for (let d = DIAS.indexOf(a); ; d = (d + 1) % 7) {
      achados.add(d)
      if (d === DIAS.indexOf(b)) return ''
    }
  })
  DIAS.forEach((n, d) => new RegExp(`\\b${n}`).test(resto) && achados.add(d))
  return [...achados].sort()
}

// devolve o valor pronto para guardar, ou null se não deu para entender
export function lerResposta(tipo, texto) {
  const t = texto.trim()
  if (!t) return null
  if (tipo === 'numero') return /^\d[\d.\s]*(km)?$/i.test(t) ? Number(t.replace(/\D/g, '')) || null : null
  if (tipo === 'data') return /^[2-9]\d{3}-\d{2}-\d{2}$/.test(t) ? new Date(`${t}T12:00`).getTime() : null
  if (tipo === 'dias') return lerDias(t).length ? t : null
  return t.slice(0, 300)
}

// quando o carro ou a moto deve chegar ao km da troca, pelo ritmo das leituras dos últimos 6 meses
export function previsao(leituras, alvo) {
  const ultima = leituras.at(-1)
  const primeira = leituras.find(l => ultima.em - l.em <= 180 * DIA_MS)
  const dias = ultima && (ultima.em - primeira.em) / DIA_MS
  if (!(dias >= 7 && ultima.valor > primeira.valor)) return null
  return ultima.em + ((alvo - ultima.valor) * dias) / (ultima.valor - primeira.valor) * DIA_MS
}

const veiculo = (id, nome, artigo, exemplo, gatilho, documento) => ({
  id,
  nome,
  gatilho,
  campos: [
    { id: 'km', tipo: 'numero', rotulo: 'Quilometragem atual', pergunta: `Quantos km ${artigo} marca hoje?`, exemplo, renova: 30 },
    { id: 'oleoKm', tipo: 'numero', rotulo: 'Km na última troca de óleo', pergunta: `Com quantos km foi a última troca de óleo d${artigo}?`, exemplo },
    { id: 'oleoCada', tipo: 'numero', rotulo: 'Troca de óleo a cada (km)', pergunta: `De quantos em quantos km você troca o óleo d${artigo}?`, exemplo: 'veja no manual' },
    { id: 'documento', tipo: 'data', rotulo: documento, pergunta: `Quando vence o ${documento.toLowerCase()} d${artigo}?` },
  ],
  ver({ v, historico, agora }) {
    const linhas = []
    const [atual, ultima, cada] = [v('km'), v('oleoKm'), v('oleoCada')]
    if (atual && ultima && cada) {
      const resta = ultima + cada - atual
      linhas.push(resta > 0
        ? { texto: `Faltam ${km(resta)} para trocar o óleo`, alerta: resta <= cada * 0.15 }
        : { texto: `O óleo passou ${km(-resta)} do ponto de troca`, alerta: true })
      const quando = resta > 0 && previsao(historico('km'), ultima + cada)
      if (quando) {
        const n = faltam(quando, agora)
        const dia = new Date(quando).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: n > 330 ? 'numeric' : undefined })
        linhas.push(n > 0
          ? { texto: `No seu ritmo, a troca de óleo cai por volta de ${dia}`, alerta: n <= 14 }
          : { texto: 'No seu ritmo, a troca de óleo já deve ter chegado. Informe o km de hoje.', alerta: true })
      }
    } else if (atual || ultima || cada) linhas.push({ texto: 'Com km atual, última troca e intervalo eu calculo o óleo' })
    if (v('documento')) {
      const n = faltam(v('documento'), agora)
      linhas.push({ texto: n < 0 ? `${documento} venceu há ${-n} dia(s)` : `${documento} vence ${emDias(n)}`, alerta: n <= 30 })
    }
    return linhas
  },
})

const comData = (itens, filtro, agora) =>
  itens.filter(i => i.prazo && filtro.test(semAcento(i.texto)) && faltam(i.fim ?? i.prazo, agora) >= 0).sort((a, b) => a.prazo - b.prazo)[0]

const hojeE = (valor, agora) => !!valor && lerDias(valor).includes(new Date(agora).getDay())

export const ASSUNTOS = [
  veiculo('moto', 'Moto', 'a moto', 'ex.: 17650', /\bmoto\b|capacete|arruela|relacao da/, 'Licenciamento'),
  veiculo('carro', 'Carro', 'o carro', 'ex.: 54000', /\bcarro\b|\bipva\b/, 'Licenciamento'),
  {
    id: 'faculdade',
    nome: 'Faculdade',
    gatilho: /faculdade|\bprovas?\b|disciplina|\bmateria|\baulas?\b|\btcc\b|semestre/,
    campos: [
      { id: 'materias', tipo: 'texto', rotulo: 'Matérias', pergunta: 'Quais matérias você cursa agora?', exemplo: 'separe por vírgula' },
      { id: 'aulas', tipo: 'dias', rotulo: 'Dias de aula', pergunta: 'Em que dias você tem aula?', exemplo: 'ex.: segunda e quarta' },
    ],
    ver({ v, itens, agora }) {
      const linhas = []
      if (hojeE(v('aulas'), agora)) linhas.push({ texto: 'Hoje tem aula', alerta: true })
      const prova = comData(itens, /prova|trabalho|entrega|seminario|tcc/, agora)
      if (prova) linhas.push({ texto: `${emDias(faltam(prova.prazo, agora))}: ${prova.texto}`, alerta: faltam(prova.prazo, agora) <= 7 })
      const soltas = (v('materias') ?? '').split(',').map(m => m.trim()).filter(m => m && !itens.some(i => i.prazo && semAcento(i.texto).includes(semAcento(m))))
      if (soltas.length) linhas.push({ texto: `Sem prova ou trabalho marcado: ${soltas.join(', ')}` })
      return linhas
    },
  },
  {
    id: 'trabalho',
    nome: 'Trabalho',
    // "trabalho" sozinho costuma ser o da faculdade
    gatilho: /reuniao|\bchefe\b|\bclientes?\b|expediente|(no|do) trabalho|emprego|\bescala\b|plantao/,
    campos: [
      { id: 'dias', tipo: 'dias', rotulo: 'Dias de trabalho', pergunta: 'Em que dias você trabalha?', exemplo: 'ex.: segunda a sexta' },
      { id: 'horario', tipo: 'texto', rotulo: 'Horário', pergunta: 'Qual é o seu horário de trabalho?', exemplo: 'ex.: 8h às 17h' },
    ],
    ver({ v, itens, agora }) {
      const linhas = []
      if (hojeE(v('dias'), agora)) linhas.push({ texto: `Hoje é dia de trabalho${v('horario') ? `, ${v('horario')}` : ''}` })
      const semana = daSemana(itens, new Date(agora))
      if (semana.length) linhas.push({ texto: `${semana.length} prazo(s) do trabalho nesta semana`, alerta: true })
      return linhas
    },
  },
  {
    id: 'compras',
    nome: 'Compras',
    gatilho: /\bcomprar\b|acabou|\bmercado\b|\b(na|da) feira\b/,
    campos: [{ id: 'onde', tipo: 'texto', rotulo: 'Onde costuma comprar', pergunta: 'Onde você costuma fazer compras?', exemplo: 'nome do mercado' }],
    ver({ v, itens }) {
      const lista = itens.filter(i => /comprar|acabou/.test(semAcento(i.texto)))
      if (!lista.length) return v('onde') ? [{ texto: `Nada na lista para ${v('onde')}` }] : []
      return [
        { texto: `${lista.length} para comprar${v('onde') ? ` em ${v('onde')}` : ''}` },
        ...lista.map(i => ({ texto: i.texto, item: i, acao: 'Comprado' })),
      ]
    },
  },
  {
    id: 'contas',
    nome: 'Contas',
    gatilho: /\bboletos?\b|\bpagar\b|\bfatura\b|\bvence\b/,
    campos: [],
    ver({ financas, agora, hojeISO }) {
      if (!financas) return []
      return proximos(financas, hojeISO)
        .filter(p => faltam(`${p.data}T12:00`, agora) <= 7)
        .map(p => ({ texto: `${p.nome} · ${p.data.slice(8)}/${p.data.slice(5, 7)}${p.status === 'pendente' ? ', não lançado no Wallet' : ''}`, alerta: faltam(`${p.data}T12:00`, agora) <= 2 }))
    },
  },
  {
    id: 'saude',
    nome: 'Saúde',
    gatilho: /medico|dentista|consulta|remedio|academia|treino|\bexame/,
    campos: [
      { id: 'remedio', tipo: 'texto', rotulo: 'Remédios e horários', pergunta: 'Você toma algum remédio? Qual e a que horas?', exemplo: 'ex.: vitamina D, 8h' },
      { id: 'treino', tipo: 'dias', rotulo: 'Dias de treino', pergunta: 'Em que dias você treina?', exemplo: 'ex.: terça e quinta' },
    ],
    ver({ v, itens, agora }) {
      const linhas = []
      if (v('remedio')) linhas.push({ texto: `Remédio: ${v('remedio')}` })
      if (hojeE(v('treino'), agora)) linhas.push({ texto: 'Hoje é dia de treino', alerta: true })
      const consulta = comData(itens, /consulta|medico|dentista|exame/, agora)
      if (consulta) linhas.push({ texto: `${emDias(faltam(consulta.prazo, agora))}: ${consulta.texto}`, alerta: faltam(consulta.prazo, agora) <= 3 })
      return linhas
    },
  },
  {
    id: 'casa',
    nome: 'Casa',
    gatilho: /faxina|torneira|consertar|\blimpar\b|\blavar\b|aluguel|cozinha|banheiro/,
    campos: [{ id: 'faxina', tipo: 'dias', rotulo: 'Dia de faxina', pergunta: 'Em que dia você costuma fazer a faxina?', exemplo: 'ex.: sábado' }],
    ver({ v, itens, agora }) {
      const linhas = []
      if (hojeE(v('faxina'), agora)) linhas.push({ texto: 'Hoje é dia de faxina', alerta: true })
      for (const i of itens) {
        const parado = faltam(agora, i.criado)
        if (!i.prazo && parado >= 7) linhas.push({ texto: `Parado há ${parado} dias: ${i.texto}`, item: i, acao: 'Resolvido' })
      }
      return linhas
    },
  },
  {
    id: 'viagem',
    nome: 'Viagem',
    gatilho: /viagem|viajar|passagem|hospedagem/,
    campos: [{ id: 'levar', tipo: 'texto', rotulo: 'Não esquecer de levar', pergunta: 'O que você não pode esquecer de levar na viagem?', exemplo: 'ex.: carregador, documento' }],
    ver({ v, itens, agora }) {
      const linhas = []
      const viagem = comData(itens, /viagem|viajar|passagem/, agora)
      if (viagem) {
        const n = Math.max(faltam(viagem.prazo, agora), 0)
        linhas.push({ texto: `${emDias(n)}: ${viagem.texto}`, alerta: n <= 7 })
      }
      if (v('levar')) linhas.push({ texto: `Levar: ${v('levar')}` })
      return linhas
    },
  },
]

// quando dois aparelhos respondem a mesma coisa, vale a resposta mais nova
export function respostas(fichas) {
  const mapa = new Map()
  for (const f of [...fichas].sort((a, b) => (a.mudou ?? a.criado) - (b.mudou ?? b.criado))) mapa.set(`${f.assunto}.${f.campo}`, f)
  return mapa
}

export function analisar({ itens, fichas, financas, kmAntigo, hojeISO, agora = Date.now() }) {
  const mapa = respostas(fichas)
  return ASSUNTOS.map(a => {
    const meus = itens.filter(i => a.gatilho.test(semAcento(i.texto)) || i.area === a.nome)
    const v = campo => mapa.get(`${a.id}.${campo}`)?.valor ?? (a.id === 'moto' && campo === 'km' ? kmAntigo : null) ?? null
    const linhas = a.ver({ historico: c => mapa.get(`${a.id}.${c}`)?.historico ?? [], v, itens: meus, financas, hojeISO, agora })
    const sabe = a.campos.some(c => mapa.get(`${a.id}.${c.id}`)) || (a.id === 'moto' && !!kmAntigo)
    return { ...a, itens: meus, linhas, v, resposta: c => mapa.get(`${a.id}.${c}`), ativo: meus.length > 0 || sabe || (a.id === 'contas' && linhas.length > 0) }
  })
}

// no máximo uma pergunta por dia; responder, adiar ou dispensar encerra a do dia
export function perguntaDoDia(assuntos, fichas, agora = Date.now()) {
  const dia = t => new Date(t).toDateString()
  if (fichas.some(f => dia(f.mudou ?? f.criado) === dia(agora))) return null
  for (const a of assuntos.filter(a => a.ativo)) {
    for (const campo of a.campos) {
      const r = a.resposta(campo.id)
      if (r?.nao) continue
      const vencida = campo.renova && r && faltam(agora, r.mudou ?? r.criado) >= campo.renova
      if (a.v(campo.id) === null ? !r?.adiado || r.adiado <= agora : vencida) return { assunto: a, campo }
    }
  }
  return null
}

// itens que compartilham palavras com este: o que "tem a ver"
export function relacionados(item, itens, quantos = 3) {
  const minhas = new Set(palavras(item.texto))
  return itens
    .filter(i => i.id !== item.id)
    .map(i => [i, palavras(i.texto).filter(p => minhas.has(p)).length])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, quantos)
    .map(([i]) => i)
}

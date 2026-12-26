// As mesmas contas do Wallet (saas/src/budget.ts e lines.ts), para os dois mostrarem o mesmo número.
export const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())

function somarMeses(data, n) {
  const [a, m, d] = data.split('-').map(Number)
  const ultimo = new Date(Date.UTC(a, m + n, 0)).getUTCDate()
  return new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo))).toISOString().slice(0, 10)
}

function diaNoMes(dia, data) {
  const ultimo = new Date(Date.UTC(Number(data.slice(0, 4)), Number(data.slice(5, 7)), 0)).getUTCDate()
  return `${data.slice(0, 7)}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`
}

// faturas que vencem no mês (pagas ou não) mais despesas das contas no mês
export function gastoDoMes(f, mes) {
  const faturas = f.faturas.filter(i => i.effective_due_on.startsWith(mes)).reduce((s, i) => s + Math.max(i.total_cents, 0), 0)
  const despesas = -f.lancamentos.filter(e => e.kind === 'expense' && e.occurred_on.startsWith(mes)).reduce((s, e) => s + e.cents, 0)
  return faturas + despesas
}

// custos fixos que ainda vão sair do orçamento deste mês
export function comprometido(f, data) {
  const mes = data.slice(0, 7)
  return f.fixos
    .filter(r => !r.paused_at && (!r.yearly_month || r.yearly_month === Number(data.slice(5, 7))))
    .filter(r => !f.fixosFeitos.some(p => p.recurring_id === r.id && p.month.startsWith(mes)))
    .filter(r => {
      if (!r.card_id) return true
      const c = f.cartoes.find(c => c.id === r.card_id)
      return !!c && c.due_day > c.closing_day && diaNoMes(r.day, data) < diaNoMes(c.closing_day, data)
    })
    .reduce((s, r) => s + r.cents, 0)
}

// gasto do mês por categoria, do maior para o menor
export function porCategoria(f, mes) {
  const compras = new Map(f.compras.map(p => [p.id, p]))
  const parcela = e => somarMeses(e.occurred_on, (e.installment ?? 1) - 1)
  const total = new Map()
  const somar = (categoria, cents) => {
    const nome = categoria ?? 'Sem categoria'
    total.set(nome, (total.get(nome) ?? 0) + cents)
  }
  for (const e of f.lancamentos) if (e.kind === 'expense' && e.occurred_on.startsWith(mes)) somar(e.category, -e.cents)

  const noCartao = f.itensCartao.filter(e => ['purchase', 'refund', 'fee'].includes(e.kind))
  const cancelamento = e => e.kind === 'refund' && e.description.startsWith('Cancelamento') && !!compras.get(e.purchase_id)?.canceled_at
  const cat = e => compras.get(e.purchase_id)?.category
  const cancelados = new Map()
  for (const e of noCartao) {
    if (cancelamento(e)) cancelados.set(e.purchase_id, [...(cancelados.get(e.purchase_id) ?? []), e])
    else if ((e.kind === 'purchase' ? parcela(e) : e.occurred_on).startsWith(mes)) somar(cat(e), e.cents)
  }
  // o cancelamento devolve cada parcela futura no mês dela; o resto conta no dia em que foi feito
  for (const [id, voltas] of cancelados) {
    const [primeira] = voltas
    let resta = -voltas.reduce((s, e) => s + e.cents, 0)
    const futuras = noCartao
      .filter(e => e.purchase_id === id && e.kind === 'purchase' && parcela(e).slice(0, 7) > primeira.occurred_on.slice(0, 7))
      .sort((a, b) => b.installment - a.installment)
    for (const p of futuras) {
      const parte = Math.min(p.cents, Math.max(resta, 0))
      if (parcela(p).startsWith(mes)) somar(cat(primeira), -parte)
      resta -= parte
    }
    if (resta && primeira.occurred_on.startsWith(mes)) somar(cat(primeira), -resta)
  }
  return [...total].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
}

// o que falta pagar, por vencimento
export function aPagar(f) {
  const ativos = new Map(f.cartoes.filter(c => !c.archived_at).map(c => [c.id, c.name]))
  return f.faturas
    .filter(i => ativos.has(i.card_id) && i.remaining_cents > 0)
    .map(i => ({ ...i, cartao: ativos.get(i.card_id) }))
    .sort((a, b) => a.effective_due_on.localeCompare(b.effective_due_on))
}

// "1.234,56" (com ou sem R$) em centavos; null quando não dá para ter certeza
export function lerValor(texto) {
  const m = /^(\d{1,3}(?:\.\d{3}){0,2}|\d{1,9})(?:,(\d{1,2}))?$/.exec(texto.replace(/R\$|\s/g, ''))
  return m ? Number(m[1].replaceAll('.', '')) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : null
}

const TIPOS = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'application/zip', 'application/vnd.rar']
// o navegador dá vários nomes (ou nenhum) para compactados: vale o fim do nome do arquivo
const COMPACTADOS = { zip: 'application/zip', rar: 'application/vnd.rar' }
export const tipoDoArquivo = a => COMPACTADOS[a.name?.split('.').pop().toLowerCase()] ?? a.type
// devolve [campo, mensagem] do primeiro problema do formulário do cofre, ou null
export function problemaNoDocumento(valor, arquivo) {
  const tipo = tipoDoArquivo(arquivo)
  if (valor && lerValor(valor) === null) return ['valor', 'Não entendi o valor. Escreva como 1.234,56.']
  if (!TIPOS.includes(tipo)) return ['arquivo', 'Esse tipo de arquivo não entra. Escolha PDF, JPG, PNG, WEBP, ZIP ou RAR.']
  if (arquivo.size > 10 * 1024 * 1024) return ['arquivo', 'O arquivo passa de 10 MB. Escolha um menor.']
  return null
}

// o que ainda vai vencer: faturas em aberto e a próxima data de cada custo fixo
export function proximos(f, data) {
  const faturas = aPagar(f).map(i => ({ id: i.id, data: i.effective_due_on, nome: `Fatura ${i.cartao}`, status: i.status, cents: i.remaining_cents }))
  const fixos = []
  for (const r of f.fixos.filter(r => !r.paused_at)) {
    for (let k = 0; k <= 12; k++) {
      const quando = diaNoMes(r.day, somarMeses(`${data.slice(0, 7)}-01`, k))
      const mes = quando.slice(0, 7)
      if (r.yearly_month && r.yearly_month !== Number(mes.slice(5))) continue
      // este mês, o que já passou e não foi lançado continua aparecendo
      if (f.fixosFeitos.some(p => p.recurring_id === r.id && p.month.startsWith(mes))) continue
      fixos.push({ id: r.id, data: quando, nome: r.name, status: quando < data ? 'pendente' : 'fixo', cents: r.cents })
      break
    }
  }
  return [...faturas, ...fixos].sort((a, b) => a.data.localeCompare(b.data))
}

// os gastos mais recentes, de conta e de cartão
export function ultimos(f, data, quantos = 5) {
  const contas = f.lancamentos.filter(e => e.kind === 'expense')
    .map(e => ({ id: e.id, data: e.occurred_on, nome: e.description, categoria: e.category, cents: -e.cents }))
  const cartao = f.compras.filter(p => !p.deleted_at && !p.canceled_at)
    .map(p => ({ id: p.id, data: p.purchased_on, nome: p.description, categoria: p.category, cents: p.total_cents }))
  return [...contas, ...cartao].filter(g => g.data <= data).sort((a, b) => b.data.localeCompare(a.data)).slice(0, quantos)
}

// contas já pagas neste mês e no anterior, para ligar um comprovante a cada uma
export function pagas(f, data) {
  const meses = [data.slice(0, 7), somarMeses(`${data.slice(0, 7)}-01`, -1).slice(0, 7)]
  const fixos = f.fixosFeitos.flatMap(p => {
    const r = f.fixos.find(r => r.id === p.recurring_id)
    const e = f.lancamentos.find(e => e.id === p.account_entry_id) // no cartão não há: quem se paga é a fatura
    return r && e && meses.includes(p.month.slice(0, 7))
      ? [{ chave: `${r.id}:${p.month.slice(0, 7)}`, data: e.occurred_on, nome: r.name, cents: -e.cents }]
      : []
  })
  const faturas = f.faturas
    .filter(i => i.status === 'paid' && i.total_cents > 0 && meses.includes(i.effective_due_on.slice(0, 7)))
    .map(i => ({ chave: i.id, data: i.effective_due_on, nome: `Fatura ${f.cartoes.find(c => c.id === i.card_id)?.name ?? 'do cartão'}`, cents: i.total_cents }))
  return [...fixos, ...faturas].sort((a, b) => b.data.localeCompare(a.data))
}

// comprovante: tipo Pix (avulso ou anexado) ou qualquer arquivo ligado a uma conta paga
export const ehComprovante = (doc, ligados) => doc.tipo === 'Pix' || ligados.has(doc.id)

export const MODELOS = ['Pessoal', 'Moto', 'Saúde', 'Estudo', 'Casa']

// só os modelos podem ser ocultados; o arquivo de uma pasta oculta continua em Tudo
export function pastasDoCofre(minhas, docs, ocultas = []) {
  const escondida = p => MODELOS.includes(p) && ocultas.includes(p) && !minhas?.includes(p)
  const pastas = [...new Set([...MODELOS, ...(minhas ?? []), ...docs.map(d => d.area)])].filter(p => !escondida(p))
  return pastas.length ? pastas : [MODELOS[0]] // sempre sobra onde guardar
}

// sem nome digitado vale o do arquivo; nome digitado para vários ganha número
export function nomeDoDocumento(digitado, arquivo, i, total) {
  const nome = digitado.trim()
  if (nome) return total > 1 ? `${nome.slice(0, 115)} ${i + 1}` : nome.slice(0, 120)
  return arquivo.replace(/\.[^.]+$/, '').trim().slice(0, 120) || 'Documento'
}

// por mês: cada conta paga uma vez (com o arquivo, se houver) e os arquivos avulsos
export function comprovantes(quitadas, docs, porConta) {
  const porId = new Map(docs.map(d => [d.id, d]))
  const usados = new Set()
  const contas = quitadas.map(c => {
    const doc = porId.get(porConta[c.chave])
    if (doc) usados.add(doc.id)
    return { ...c, doc }
  })
  const ligados = new Set(Object.values(porConta))
  const soltos = docs.filter(d => !usados.has(d.id) && ehComprovante(d, ligados)).map(d => ({ chave: d.id, data: d.data, nome: d.titulo, cents: d.valor_cents, doc: d }))
  const linhas = [...contas, ...soltos].sort((a, b) => b.data.localeCompare(a.data))
  return Object.entries(Object.groupBy(linhas, l => l.data.slice(0, 7)))
}

// validade de documento do Cofre; avisa a partir de 30 dias antes
export function textoValidade(ate, agora = Date.now()) {
  const n = Math.round((new Date(ate).setHours(12, 0, 0, 0) - new Date(agora).setHours(12, 0, 0, 0)) / 864e5)
  const texto = n < -1 ? `Venceu há ${-n} dias` : n === -1 ? 'Venceu ontem' : n === 0 ? 'Vence hoje' : n === 1 ? 'Vence amanhã' : n <= 30 ? `Vence em ${n} dias` : `Vale até ${new Date(ate).toLocaleDateString('pt-BR')}`
  return { texto, alerta: n <= 30 }
}

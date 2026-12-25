import { aPagar, comprometido, gastoDoMes, hoje, porCategoria } from './contas.js'

const STATUS = { future: 'Próxima', open: 'Aberta', closed: 'Fechada', partial: 'Parcial', overdue: 'Atrasada' }
const WALLET = import.meta.env.VITE_WALLET_URL
export const dinheiro = (cents, oculto) => oculto ? 'R$ ••••' : (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const diaMes = data => `${data.slice(8, 10)}/${data.slice(5, 7)}`

export default function Financas({ financas: { dados: f, erro }, oculto, alternar }) {
  const data = hoje()
  const mes = data.slice(0, 7)

  let resumo = null
  if (f) {
    const gasto = gastoDoMes(f, mes)
    const teto = f.orcamento[0]?.cents
    const resta = teto - gasto - comprometido(f, data)
    const categorias = porCategoria(f, mes)
    const faturas = aPagar(f)
    // as que já abriram, mais as duas próximas
    const lista = [...faturas.filter(i => i.status !== 'future'), ...faturas.filter(i => i.status === 'future').slice(0, 2)]
    resumo = (
      <div className="painel-financas">
        <section className="cartao">
          <small>SALDO</small>
          {f.saldos.map(a => <p className="par" key={a.id}><span>{a.name}</span><b>{dinheiro(a.balance_cents, oculto)}</b></p>)}
          {!f.saldos.length && <p>Nenhuma conta no Wallet.</p>}
        </section>
        <section className="cartao">
          <small>FATURAS</small>
          {lista.map(i => (
            <p className="par" key={i.id}>
              <span>{i.cartao} · vence {diaMes(i.effective_due_on)}<em className={i.status}>{STATUS[i.status]}</em></span>
              <b>{dinheiro(i.remaining_cents, oculto)}</b>
            </p>
          ))}
          {!lista.length && <p>Nada a pagar.</p>}
        </section>
        <section className="cartao">
          <small>ESTE MÊS</small>
          <h2>{dinheiro(gasto, oculto)} <span className="apagado">gastos</span></h2>
          {teto ? (
            <>
              {!oculto && <progress max={teto} value={Math.min(gasto, teto)} aria-label="Gasto em relação ao orçamento" />}
              <p>{resta >= 0 ? 'Restam' : 'Passou'} {dinheiro(Math.abs(resta), oculto)} de {dinheiro(teto, oculto)}, já contando os custos fixos.</p>
            </>
          ) : <p>Informe o orçamento no Wallet para comparar.</p>}
        </section>
        <section className="cartao">
          <small>POR CATEGORIA</small>
          {categorias.slice(0, 6).map(([nome, v]) => (
            <p className="par" key={nome}><span>{nome}</span><b>{dinheiro(v, oculto)}</b></p>
          ))}
          {!categorias.length && <p>Nenhum gasto neste mês.</p>}
        </section>
      </div>
    )
  }

  return (
    <main className="financas">
      <header>
        <h1>Finanças</h1>
        <span className="apagado">Direto do seu Wallet, só para consulta. A fatura aberta aparece depois que o Wallet a criar.</span>
      </header>
      <div className="linha">
        <button className="item sel" onClick={alternar} aria-pressed={oculto}>{oculto ? 'Mostrar valores' : 'Esconder valores'}</button>
        {WALLET && <a href={WALLET} target="_blank" rel="noreferrer">Abrir o Wallet</a>}
      </div>
      {erro && <p role="alert">Não consegui ler o Wallet agora. Verifique a conexão.</p>}
      {!f && !erro && <p className="apagado">Entre com sua conta para ver os dados.</p>}
      {resumo}
    </main>
  )
}

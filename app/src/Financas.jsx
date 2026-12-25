import { useState } from 'react'
import { aPagar, comprometido, gastoDoMes, hoje, pagas, porCategoria, proximos, ultimos } from './contas.js'

const STATUS = { future: 'próxima', open: 'aberta', closed: 'fechada', partial: 'parcial', overdue: 'atrasada', fixo: 'custo fixo', pendente: 'não lançado no Wallet' }
const ABAS = ['Onde foi', 'Vem aí', 'Últimos', 'Pagas']
const WALLET = import.meta.env.VITE_WALLET_URL
export const dinheiro = (cents, oculto) => oculto ? 'R$ ••••' : (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const diaMes = data => `${data.slice(8, 10)}/${data.slice(5, 7)}`
const mesCurto = data => new Date(`${data}T12:00`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')

export default function Financas({ financas: { dados: f, erro }, oculto, alternar, porConta, irCofre }) {
  const [aba, setAba] = useState(0)

  return (
    <main className="financas">
      <header>
        <h1>Finanças</h1>
        <button className="leve" onClick={alternar} aria-pressed={oculto}>{oculto ? 'Mostrar valores' : 'Esconder valores'}</button>
        {WALLET && <a href={WALLET} target="_blank" rel="noreferrer">Abrir o Wallet</a>}
      </header>
      {erro && <p role="alert">Não consegui ler o Wallet agora. Verifique a conexão.</p>}
      {!f && !erro && <p className="apagado">Entre com sua conta para ver os dados.</p>}
      {f && <Painel f={f} oculto={oculto} aba={aba} setAba={setAba} porConta={porConta} irCofre={irCofre} />}
    </main>
  )
}

function Painel({ f, oculto, aba, setAba, porConta, irCofre }) {
  const data = hoje()
  const valor = cents => dinheiro(cents, oculto)
  const gasto = gastoDoMes(f, data.slice(0, 7))
  const teto = f.orcamento[0]?.cents
  const usado = gasto + comprometido(f, data)
  const resta = teto - usado
  const dias = new Date(Number(data.slice(0, 4)), Number(data.slice(5, 7)), 0).getDate() - Number(data.slice(8)) + 1
  const saldo = f.saldos.reduce((s, a) => s + a.balance_cents, 0)
  const faturas = aPagar(f).filter(i => i.status !== 'future').reduce((s, i) => s + i.remaining_cents, 0)
  const categorias = porCategoria(f, data.slice(0, 7))
  const vem = proximos(f, data)
  const gastos = ultimos(f, data)
  const quitadas = pagas(f, data)
  const cartao = i => `cartao${aba === i ? ' ativa' : ''}`

  return (
    <>
      <section className="fin-topo">
        <div className="cartao">
          <small>{!teto ? 'GASTO ESTE MÊS' : resta >= 0 ? 'PODE GASTAR ESTE MÊS' : 'PASSOU DO ORÇAMENTO'}</small>
          <p className={`fin-grande serif${resta < 0 ? ' estourou' : ''}`}>{valor(teto ? Math.abs(resta) : gasto)}</p>
          {teto ? (
            <>
              {resta > 0 && <p>cerca de {valor(Math.floor(resta / dias))} por dia {dias > 1 ? `nos ${dias} dias que faltam` : 'hoje, o último dia'}</p>}
              {!oculto && <progress max={teto} value={Math.max(0, Math.min(usado, teto))} aria-label="Orçamento já usado" />}
              <p>orçamento de {valor(teto)}, já contando os custos fixos</p>
            </>
          ) : <p>Informe o orçamento no Wallet para ver quanto ainda pode gastar.</p>}
        </div>
        <div className="cartao fin-resumo">
          <p className="fin-linha"><span>Saldo nas contas{f.saldos.length > 1 && <small>{f.saldos.map(a => `${a.name} ${valor(a.balance_cents)}`).join(' · ')}</small>}</span><b>{f.saldos.length ? valor(saldo) : 'sem conta'}</b></p>
          <p className="fin-linha"><span>Gasto no mês</span><b>{valor(gasto)}</b></p>
          <p className="fin-linha"><span>Faturas a pagar</span><b>{faturas ? valor(faturas) : 'nada'}</b></p>
        </div>
      </section>

      <div className="fin-abas" role="group" aria-label="O que ver">
        {ABAS.map((nome, i) => <button key={nome} className="leve" aria-pressed={aba === i} onClick={() => setAba(i)}>{nome}</button>)}
      </div>

      <section className="fin-listas">
        <div className={cartao(0)} tabIndex={0} aria-label="Onde foi">
          <small>ONDE FOI</small>
          {categorias.map(([nome, v]) => (
            <div className="fin-categoria" key={nome}>
              <p className="fin-linha"><span>{nome}</span><b>{valor(v)}</b></p>
              {!oculto && <progress max={categorias[0][1]} value={v} aria-hidden="true" />}
            </div>
          ))}
          {!categorias.length && <p>Nenhum gasto neste mês.</p>}
        </div>
        <div className={cartao(1)} tabIndex={0} aria-label="Vem aí">
          <small>VEM AÍ</small>
          {vem.map(p => (
            <p className="fin-linha" key={p.id}>
              <span className="fin-dia serif">{p.data.slice(8)}<em>{mesCurto(p.data)}</em></span>
              <span className="fin-nome">{p.nome}<small className={p.status}>{STATUS[p.status]}</small></span>
              <b>{valor(p.cents)}</b>
            </p>
          ))}
          {!vem.length && <p>Nada a vencer.</p>}
        </div>
        <div className={cartao(2)} tabIndex={0} aria-label="Últimos gastos">
          <small>ÚLTIMOS GASTOS</small>
          {gastos.map(g => (
            <p className="fin-linha" key={g.id}>
              <span className="fin-nome">{g.nome}<small>{diaMes(g.data)}{g.categoria && ` · ${g.categoria}`}</small></span>
              <b>{valor(g.cents)}</b>
            </p>
          ))}
          {!gastos.length && <p>Nenhum gasto registrado.</p>}
        </div>
        <div className={cartao(3)} tabIndex={0} aria-label="Pagas">
          <small>PAGAS</small>
          {quitadas.map(c => (
            <p className="fin-linha" key={c.chave}>
              <span className="fin-nome">{c.nome}<small>{diaMes(c.data)} · {valor(c.cents)}</small></span>
              {porConta[c.chave]
                ? <button className="comprovante" onClick={() => irCofre({ doc: porConta[c.chave] })} aria-label={`Ver comprovante de ${c.nome}`}>Ver comprovante</button>
                : <button className="comprovante falta" onClick={() => irCofre({ conta: c.chave })} aria-label={`Guardar comprovante de ${c.nome}`}>Sem comprovante</button>}
            </p>
          ))}
          {!quitadas.length && <p>Nada pago neste mês nem no anterior.</p>}
        </div>
      </section>
    </>
  )
}

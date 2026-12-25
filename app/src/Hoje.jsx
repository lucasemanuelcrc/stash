import { useState } from 'react'
import { aPagar, hoje } from './contas.js'
import { porExtenso } from './entender.js'
import { dinheiro, diaMes } from './Financas.jsx'

const SEMANA = 7 * 864e5
const dia = (t, op) => new Date(t).toLocaleDateString('pt-BR', op)

function Cartao({ rotulo, titulo, detalhe, children, repetido }) {
  return (
    <article className={'cartao' + (repetido ? ' repetido' : '')}>
      <small>{rotulo}</small>
      <h2>{titulo}</h2>
      {detalhe && <p>{detalhe}</p>}
      {children}
    </article>
  )
}

export default function Hoje({ nome, financas, oculto, db, ativos, concluirData, setDb, ir, abrirBarra, verNaMente }) {
  const [km, setKm] = useState('')
  const hora = new Date().getHours()
  const proximo = ativos.filter(i => i.prazo).sort((a, b) => a.prazo - b.prazo)[0]
  const esquecido = ativos.filter(i => Date.now() - i.criado > SEMANA).sort((a, b) => a.criado - b.criado)[0]
  const temMoto = ativos.some(i => i.area === 'Moto')

  // atrasada ou vencendo em até 7 dias
  const fatura = financas && aPagar(financas).find(i => i.status !== 'future' && (Date.parse(i.effective_due_on) - Date.parse(hoje())) / 864e5 <= 7)

  function salvarKm(e) {
    e.preventDefault()
    const n = Number(km.replace(/\D/g, ''))
    if (!n) return
    setDb(d => ({ ...d, km: n }))
    setKm('')
  }

  return (
    <main className="hoje">
      <div>
        <span className="apagado">{dia(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        <h1>{hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'}{nome && `, ${nome}`}.<br /><em>Que bom te ver.</em></h1>

        <div className="cartoes">
          {proximo ? (
            <Cartao rotulo={(proximo.fim ?? proximo.prazo) < new Date().setHours(0, 0, 0, 0) ? 'ATRASADO' : 'PRÓXIMA DATA'} titulo={proximo.texto} detalhe={porExtenso(proximo.prazo, proximo.fim)}>
              <button className="leve" onClick={() => concluirData(proximo)}>Feito</button>
            </Cartao>
          ) : (
            <Cartao rotulo="DATAS" titulo="Nada marcado" detalhe="Escreva “sexta” ou “dia 10” ao guardar." />
          )}

          {temMoto ? (
            <Cartao rotulo="UMA PERGUNTA" titulo="Quantos km a moto marca?" detalhe={db.km ? `Último: ${db.km.toLocaleString('pt-BR')} km` : null}>
              <form onSubmit={salvarKm} className="linha">
                <input aria-label="Quilometragem" inputMode="numeric" value={km} onChange={e => setKm(e.target.value)} placeholder="ex.: 17650" />
                <button className="leve">Salvar</button>
              </form>
            </Cartao>
          ) : (
            <Cartao repetido rotulo="UMA PERGUNTA" titulo="O que está na sua cabeça?">
              <button className="leve" onClick={abrirBarra}>Guardar agora</button>
            </Cartao>
          )}

          {esquecido ? (
            <Cartao rotulo="ESQUECIDO" titulo={esquecido.texto} detalhe={`Guardado em ${dia(esquecido.criado, { day: 'numeric', month: 'long' })}`}>
              <button className="leve" onClick={() => verNaMente(esquecido.id)}>Rever</button>
            </Cartao>
          ) : (
            <Cartao rotulo="ESQUECIDO" titulo="Nada esquecido" detalhe="O que ficar parado por uma semana volta aqui." />
          )}

          {fatura ? (
            <Cartao rotulo={fatura.status === 'overdue' ? 'FATURA ATRASADA' : 'FATURA'} titulo={dinheiro(fatura.remaining_cents, oculto)} detalhe={`${fatura.cartao} · vence ${diaMes(fatura.effective_due_on)}`}>
              <button className="leve" onClick={() => ir('financas')}>Ver finanças</button>
            </Cartao>
          ) : (
            <Cartao repetido rotulo="COFRE" titulo="Fechado" detalhe="Comprovantes e documentos">
              <button className="leve" onClick={() => ir('cofre')}>Ir ao cofre</button>
            </Cartao>
          )}
        </div>
      </div>

      <button className="portal" onClick={() => ir('mente')}>
        <i /><i />
        <span>entrar na<br />sua mente</span>
      </button>
    </main>
  )
}

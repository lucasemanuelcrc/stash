import { useState } from 'react'
import { lerResposta } from './assuntos.js'

const ERRO = { numero: 'Escreva só o número, como 17650.', dias: 'Escreva os dias, como “segunda e quarta”.', data: 'Escolha uma data.', texto: 'Escreva a resposta.' }
const paraCampo = (tipo, v) => (v === null ? '' : tipo === 'data' ? new Date(v).toLocaleDateString('en-CA') : String(v))

export function Resposta({ campo, valor = null, rotulo, salvar }) {
  const [texto, setTexto] = useState(() => paraCampo(campo.tipo, valor))
  const [erro, setErro] = useState('')

  function enviar(e) {
    e.preventDefault()
    const lido = lerResposta(campo.tipo, texto)
    if (lido === null) return setErro(ERRO[campo.tipo])
    setErro('')
    salvar(lido)
  }

  return (
    <form onSubmit={enviar} className="resposta">
      <input aria-label={rotulo} type={campo.tipo === 'data' ? 'date' : 'text'} inputMode={campo.tipo === 'numero' ? 'numeric' : undefined} maxLength={300} placeholder={campo.exemplo} value={texto} onChange={e => { setTexto(e.target.value); setErro('') }} />
      <button className="leve">Salvar</button>
      {erro && <p role="alert">{erro}</p>}
    </form>
  )
}

export default function Sei({ assuntos, responder, esquecer, arquivar, verNaMente }) {
  const [aberto, setAberto] = useState([])
  const mostrados = assuntos.filter(a => a.ativo || aberto.includes(a.id))
  const outros = assuntos.filter(a => !mostrados.includes(a) && a.campos.length)

  return (
    <main className="sei">
      <header>
        <h1>O que sei de você</h1>
        <span className="apagado">Sai das suas respostas e do que você guarda. Corrija ou apague à vontade.</span>
      </header>
      <div className="assuntos">
        {mostrados.map(a => (
          <section className="cartao" key={a.id} aria-label={a.nome}>
            <small>{a.nome.toUpperCase()}</small>
            {a.linhas.map((l, n) => (
              <p className={'linha-sei' + (l.alerta ? ' alerta-sei' : '')} key={n}>
                {l.item ? <button className="nome" onClick={() => verNaMente(l.item.id)}>{l.texto}</button> : <span>{l.texto}</span>}
                {l.acao && <button className="leve" onClick={() => arquivar(l.item)}>{l.acao}</button>}
              </p>
            ))}
            {!a.linhas.length && <p className="apagado">Ainda nada para avisar.</p>}
            {a.itens.filter(i => !a.linhas.some(l => l.item === i)).length > 0 && (
              <div className="campo">
                <span>Você guardou</span>
                {a.itens.filter(i => !a.linhas.some(l => l.item === i)).slice(-3).map(i => <button key={i.id} className="guardado" onClick={() => verNaMente(i.id)}>{i.texto}</button>)}
              </div>
            )}
            {a.campos.map(c => {
              const r = a.resposta(c.id)
              const valor = a.v(c.id)
              return (
                <div className="campo" key={c.id}>
                  <span>{c.rotulo}</span>
                  {r?.nao ? (
                    <p className="apagado">Não tenho. <button className="leve" onClick={() => esquecer(r)}>Perguntar de novo</button></p>
                  ) : (
                    <>
                      <Resposta key={String(valor)} campo={c} valor={valor} rotulo={`${c.rotulo} · ${a.nome}`} salvar={v => responder(a, c, { valor: v })} />
                      {r && valor !== null && <button className="apagar" onClick={() => esquecer(r)}>Esquecer isso</button>}
                    </>
                  )}
                </div>
              )
            })}
          </section>
        ))}
        {!mostrados.length && <p className="apagado">Ainda não sei nada. Guarde algo pela barra ou abra um assunto abaixo.</p>}
      </div>
      {outros.length > 0 && (
        <div className="outros">
          <span className="apagado">Contar sobre:</span>
          {outros.map(a => <button key={a.id} className="leve" onClick={() => setAberto([...aberto, a.id])}>{a.nome}</button>)}
        </div>
      )}
    </main>
  )
}

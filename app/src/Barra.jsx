import { useEffect, useRef, useState } from 'react'
import { PALPITES, entender, limpar, porExtenso, quando, semAcento } from './entender.js'
import Icone from './Icone.jsx'
import { ePergunta, responder } from './assistente.js'

const Fala = window.SpeechRecognition || window.webkitSpeechRecognition

export default function Barra({ inicial, padrao, db, ativos, guardar, fechar, verNaMente, agenda, assuntos, verDados, criarEvento }) {
  const [texto, setTexto] = useState(inicial)
  // o que veio de outro app já mostra as áreas para escolher com um toque
  const [duvida, setDuvida] = useState(() => inicial ? entender(inicial, db.aprendido) : null)
  const [outra, setOutra] = useState('')
  const [feito, setFeito] = useState(null)
  const [aviso, setAviso] = useState('')
  const [semData, setSemData] = useState(false)
  const [criado, setCriado] = useState(null) // o que o Google respondeu ao criar um evento
  const [criando, setCriando] = useState(false)
  const caixa = useRef(null)
  const voz = useRef(null)

  useEffect(() => {
    if (!caixa.current.open) caixa.current.showModal()
    return () => voz.current?.abort()
  }, [])

  const t = texto.trim()
  const r = t ? entender(t, db.aprendido) : null
  const achados = t
    ? ativos.filter(i => semAcento(i.texto).includes(semAcento(t))).slice(0, 3)
    : ativos.slice(-3).reverse()

  const resposta = t ? responder(t, { ativos, agenda, assuntos }) : null

  function concluir(area, palpite, ensinar) {
    const id = guardar(t, area, palpite, ensinar, semData)
    setFeito({ id, area, nova: !ativos.some(i => i.area === area) })
    setTexto('')
    setDuvida(null)
    setOutra('')
    setSemData(false)
  }

  function enviar(e) {
    e.preventDefault()
    if (!resposta) salvar() // Enter numa pergunta respondida não vira pensamento guardado
  }

  function salvar() {
    if (!r) return
    if (r.certeza) concluir(r.area)
    else if (!r.area && padrao) concluir(padrao) // sem palpite nenhum, vai para a área padrão escolhida no Perfil
    else setDuvida(r)
  }

  async function naAgenda(inicio, fim) {
    setCriando(true)
    setAviso('')
    const r = await criarEvento(limpar(t), inicio, fim)
    setCriando(false)
    if (r.erro) return setAviso(r.erro)
    setCriado(r.link)
    setTexto('')
    caixa.current?.querySelector('input').focus() // o botão some e o foco se perderia
  }

  function ouvir() {
    if (!Fala) return setAviso('Este navegador não reconhece voz. No Chrome costuma funcionar.')
    voz.current?.abort()
    const rec = new Fala()
    voz.current = rec
    rec.lang = 'pt-BR'
    rec.onresult = e => { setTexto(e.results[0][0].transcript); setAviso('') }
    rec.onerror = () => setAviso('Não consegui ouvir. Verifique a permissão do microfone.')
    setAviso('Ouvindo…')
    rec.start()
  }

  const opcoes = duvida
    ? [...new Set([...ativos.map(i => i.area), ...Object.keys(PALPITES)])].filter(a => a !== duvida.area).slice(0, 4)
    : []
  const data = t ? quando(t) : null

  return (
    <dialog ref={caixa} className="comando painel" aria-label="Guardar ou buscar" onClose={fechar} onClick={e => e.target === caixa.current && fechar()}>
      <form className="entrada" onSubmit={enviar}>
        <input autoFocus maxLength={3000} className="serif" aria-label="No que está pensando?" placeholder="No que está pensando?" value={texto} onChange={e => { setTexto(e.target.value); setDuvida(null); setFeito(null); setSemData(false); setCriado(null) }} />
        <button type="button" className="ponto" data-dica="Falar" data-lado="esquerda" aria-label="Falar em vez de digitar" onClick={ouvir}><Icone nome="mic" /></button>
      </form>

      <div className="corpo" aria-live="polite">
        {aviso && <p className="apagado">{aviso}</p>}

        {criado && <p className="data-lida"><span>Criado na Google Agenda</span><a href={criado} target="_blank" rel="noreferrer">Abrir</a></p>}

        {data && !feito && (
          <p className="data-lida">
            <span>{semData ? 'Sem data' : porExtenso(data.inicio, data.fim)}</span>
            <button type="button" className="leve" onClick={() => setSemData(!semData)}>{semData ? 'Usar a data' : 'Tirar data'}</button>
            {/* cria só o evento: se também guardasse aqui, a data apareceria duas vezes no Hoje */}
            {criarEvento && !semData && !resposta && <button type="button" className="leve" disabled={criando} onClick={() => naAgenda(data.inicio, data.fim)}>{criando ? 'Criando…' : 'Criar na Google Agenda'}</button>}
          </p>
        )}

        {duvida ? (
          <div className="duvida">
            <h2>{duvida.area ? <>Isso é <em>{duvida.area}</em>?</> : 'Onde isso mora?'}</h2>
            <div className="linha">
              {duvida.area && <button className="item claro" onClick={() => concluir(duvida.area, duvida.area, true)}>Sim, é {duvida.area}</button>}
              {opcoes.map(a => <button key={a} className="item sel" onClick={() => concluir(a, duvida.area, true)}>{a}</button>)}
            </div>
            <form className="linha" onSubmit={e => { e.preventDefault(); if (outra.trim()) concluir(outra.trim(), duvida.area, true) }}>
              <input aria-label="Nome de outra área" placeholder="Outra área…" value={outra} onChange={e => setOutra(e.target.value)} />
              <button className="item sel">Criar</button>
            </form>
          </div>
        ) : feito ? (
          <div className="duvida">
            <h2>{feito.nova ? 'Nasceu uma bolinha: ' : 'Guardado em '}<em>{feito.area}</em></h2>
            <button className="item sel" onClick={() => verNaMente(feito.id)}>Ver na Mente</button>
          </div>
        ) : (
          <>
            {resposta && (
              <section className="respondido">
                <small>RESPOSTA · {resposta.rotulo.toUpperCase()}</small>
                <h2>{resposta.titulo}</h2>
                {resposta.linhas.map((l, n) => {
                  const Linha = l.id ? 'button' : 'div'
                  return (
                    <Linha key={n} className="achado" onClick={l.id ? () => verNaMente(l.id) : undefined}>
                      {l.quando && <b className={l.alerta ? 'alerta-data' : ''}>{l.quando}</b>}
                      <span>{l.texto}</span>
                    </Linha>
                  )
                })}
                {resposta.dados && <button className="leve" onClick={verDados}>Atualizar o que sei</button>}
              </section>
            )}
            {t && !resposta && ePergunta(t) && <p className="apagado rotulo">SEM RESPOSTA PRONTA · BUSCA NORMAL</p>}
            {t && (
              <button className="opcao sel" onClick={salvar}>
                <Icone nome="mais" />
                <span>Guardar{r.certeza && <> em <b>{r.area}</b></>}</span>
                {!resposta && <kbd>Enter</kbd>}
              </button>
            )}
            {!t && achados.length > 0 && <p className="apagado rotulo">RECENTES</p>}
            {achados.map(i => (
              <button key={i.id} className="opcao" onClick={() => verNaMente(i.id)}>
                <Icone nome={t ? 'busca' : 'mente'} />
                <span>{i.texto}</span>
                <kbd>{i.area}</kbd>
              </button>
            ))}
            {!t && !achados.length && <p className="apagado rotulo">Use # para escolher a área e escreva “sexta”, “dia 10” ou “15/01” para marcar a data.</p>}
          </>
        )}
      </div>
    </dialog>
  )
}

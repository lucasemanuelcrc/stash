import { useState } from 'react'
import { supabase } from './supabase.js'
import { Captcha, captcha } from './Entrar.jsx'
import { MODELOS, ehComprovante, pastasDoCofre, textoValidade } from './contas.js'
import { semAcento } from './entender.js'
import Icone from './Icone.jsx'
import Janela from './Janela.jsx'
import { Guardar, useDocs, useMiniaturas } from './Arquivos.jsx'

const ok = ({ data, error }) => {
  if (error) throw error
  return data
}

// shortcut: a trava pede a senha só na tela; para o banco exigir também, usar MFA do Supabase.
// confere a senha da conta: serve para abrir o cofre e para desligar a tranca
export function PedirSenha({ abrir, acao = 'Abrir cofre' }) {
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [tentativa, setTentativa] = useState(0)

  async function conferir(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setOcupado(true)
    setErro('')
    try {
      const { user } = ok(await supabase.auth.getSession()).session
      ok(await supabase.auth.signInWithPassword({ email: user.email, password: f.get('senha'), options: { captchaToken: f.get('cf-turnstile-response') || undefined } }))
      abrir()
    } catch (falha) {
      setErro(falha.code === 'invalid_credentials' ? 'Senha não confere.' : 'Não consegui conferir agora. Tente de novo.')
      setOcupado(false)
      setTentativa(n => n + 1)
    }
  }

  return (
        <form className="entrar painel" onSubmit={conferir}>
          <label>Sua senha<input name="senha" type="password" required autoComplete="current-password" /></label>
          {captcha && <Captcha key={tentativa} />}
          {erro && <p role="alert">{erro}</p>}
          <button className="item claro" disabled={ocupado}>{ocupado ? 'Conferindo…' : acao}</button>
        </form>
  )
}

function Trancado({ abrir }) {
  return (
    <main className="trancado">
      <div className="anel"><Icone nome="cofre" /></div>
      <h1>Seu cofre está fechado</h1>
      {supabase ? <PedirSenha abrir={abrir} /> : <p className="apagado">O cofre precisa do login, que não está configurado aqui.</p>}
    </main>
  )
}

function Aberto({ trancar, porConta, desligar, minhasPastas, pastasOcultas = [], validades, validar }) {
  const { docs, erro, guardar, abrir, apagar } = useDocs(desligar)
  const [pasta, setPasta] = useState('Tudo')
  const [busca, setBusca] = useState('')
  const [janela, setJanela] = useState(null) // 'guardar' | 'pasta' | o documento da validade
  const [aviso, setAviso] = useState('')

  // comprovantes ficam em Finanças
  const ligados = new Set(Object.values(porConta))
  const meus = (docs ?? []).filter(d => !ehComprovante(d, ligados))
  const miniaturas = useMiniaturas(docs)
  const pastas = pastasDoCofre(minhasPastas, meus, pastasOcultas)
  const procurado = semAcento(busca.trim())
  const lista = meus.filter(d => (pasta === 'Tudo' || d.area === pasta) && semAcento(d.titulo + ' ' + d.area).includes(procurado))

  async function criarPasta(e) {
    e.preventDefault()
    const nome = new FormData(e.currentTarget).get('pasta').trim()
    if (!nome) return
    try {
      ok(await supabase.auth.updateUser({ data: { stash_pastas: [...new Set([...(minhasPastas ?? []), nome])] } }))
      setPasta(nome)
      setJanela(null)
    } catch {
      setAviso('Não consegui criar a pasta. Verifique a conexão.')
    }
  }

  async function alternarModelo(nome) {
    setAviso('')
    const ocultas = pastasOcultas.includes(nome) ? pastasOcultas.filter(p => p !== nome) : [...pastasOcultas, nome]
    try {
      ok(await supabase.auth.updateUser({ data: { stash_pastas_ocultas: ocultas } }))
      if (ocultas.includes(pasta)) setPasta('Tudo')
    } catch {
      setAviso('Não consegui salvar. Verifique a conexão.')
    }
  }

  return (
    <main className="cofre">
      <header>
        <h1>Cofre</h1>
        <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar…" aria-label="Buscar no cofre" />
        <button className="item claro" onClick={() => setJanela('guardar')}>+ Guardar</button>
        {trancar && <button className="item sel" onClick={trancar}>Trancar</button>}
      </header>
      <div className="linha filtros" role="group" aria-label="Pastas">
        {['Tudo', ...pastas].map(x => <button key={x} className={'item ' + (x === pasta ? 'claro' : 'sel')} aria-pressed={x === pasta} onClick={() => setPasta(x)}>{x}</button>)}
        <button className="item sel" onClick={() => { setAviso(''); setJanela('pasta') }}>+ Pasta</button>
        <button className="item sel" onClick={() => { setAviso(''); setJanela('modelos') }}>Ocultar pastas</button>
      </div>
      {erro && <p role="alert">{erro}</p>}
      {docs && !lista.length && <p className="apagado">{procurado ? 'Nada com esse nome.' : 'Nada guardado aqui ainda.'}</p>}
      <ul className="grade">
        {lista.map(d => {
          const m = miniaturas[d.id]
          const ate = validades.find(v => v.doc === d.id)?.ate
          const validade = ate && textoValidade(ate)
          return (
            <li key={d.id}>
              <button className="mini" onClick={() => abrir(d)} aria-label={'Abrir ' + d.titulo}>
                {m?.url ? <img src={m.url} alt="" loading="lazy" /> : <Icone nome="cofre" />}
                {m && <em>{m.rotulo}</em>}
              </button>
              <b>{d.titulo}</b>
              <small className="apagado">{d.area}</small>
              <button className={'validade' + (validade?.alerta ? ' alerta-data' : '')} onClick={() => setJanela(d)} aria-label={'Validade de ' + d.titulo}>{validade ? validade.texto : '+ Validade'}</button>
              <span className="linha">
                <button className="leve" onClick={() => abrir(d, true)} aria-label={'Baixar ' + d.titulo}>Baixar</button>
                <button className="leve" onClick={() => apagar(d)} aria-label={'Apagar ' + d.titulo}>Apagar</button>
              </span>
            </li>
          )
        })}
      </ul>
      {janela === 'guardar' && (
        <Janela titulo="Guardar no cofre" fechar={() => setJanela(null)}>
          <Guardar pastas={pastas} pasta={pasta === 'Tudo' ? pastas[0] : pasta} enviar={async (arquivos, campos) => { await guardar(arquivos, { ...campos, tipo: 'Documentos' }); setJanela(null) }} />
        </Janela>
      )}
      {janela?.id && (
        <Janela titulo="Validade" fechar={() => setJanela(null)}>
          <form className="editar" onSubmit={e => { e.preventDefault(); validar(janela, new Date(`${new FormData(e.currentTarget).get('ate')}T12:00`).getTime()); setJanela(null) }}>
            <p className="apagado">{janela.titulo}. O Hoje avisa 30 dias antes.</p>
            <label>Vence em<input name="ate" type="date" required min="2000-01-01" defaultValue={validades.find(v => v.doc === janela.id) ? new Date(validades.find(v => v.doc === janela.id).ate).toLocaleDateString('en-CA') : ''} /></label>
            <button className="item claro">Salvar</button>
            {validades.some(v => v.doc === janela.id) && <button type="button" className="item sel" onClick={() => { validar(janela, null); setJanela(null) }}>Tirar validade</button>}
          </form>
        </Janela>
      )}
      {janela === 'modelos' && (
        <Janela titulo="Pastas modelo" fechar={() => setJanela(null)}>
          <p className="apagado">Toque para ocultar ou mostrar. Nenhum arquivo é apagado: o que estiver numa pasta oculta continua em Tudo.</p>
          <div className="linha" role="group" aria-label="Pastas modelo">
            {MODELOS.map(m => <button key={m} className={'item ' + (pastasOcultas.includes(m) ? 'sel' : 'claro')} aria-pressed={!pastasOcultas.includes(m)} onClick={() => alternarModelo(m)}>{m}{pastasOcultas.includes(m) && ' · oculta'}</button>)}
          </div>
          {aviso && <p role="alert">{aviso}</p>}
        </Janela>
      )}
      {janela === 'pasta' && (
        <Janela titulo="Nova pasta" fechar={() => setJanela(null)}>
          <form className="editar" onSubmit={criarPasta}>
            <label>Nome da pasta<input name="pasta" required maxLength={40} placeholder="Viagem" /></label>
            {aviso && <p role="alert">{aviso}</p>}
            <button className="item claro">Criar pasta</button>
          </form>
        </Janela>
      )}
    </main>
  )
}

export default function Cofre({ semSenha, ...ligacao }) {
  const [aberto, setAberto] = useState(false) // sair da tela já tranca
  return aberto || semSenha ? <Aberto trancar={semSenha ? null : () => setAberto(false)} {...ligacao} /> : <Trancado abrir={() => setAberto(true)} />
}

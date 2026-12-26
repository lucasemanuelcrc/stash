import { useState } from 'react'
import { supabase } from './supabase.js'
import { Captcha, captcha } from './Entrar.jsx'
import { MODELOS, ehComprovante, pastasDoCofre, textoValidade } from './contas.js'
import { semAcento } from './entender.js'
import Icone from './Icone.jsx'
import Janela from './Janela.jsx'
import { useVoltar } from './voltar.js'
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

const quantos = n => `${n} ${n === 1 ? 'arquivo' : 'arquivos'}`
const dia = data => new Date(`${data}T12:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })

function Aberto({ trancar, porConta, desligar, minhasPastas, pastasOcultas = [], validades, validar }) {
  const { docs, erro, guardar, abrir, apagar } = useDocs(desligar)
  const [pasta, setPasta] = useState(null) // null é o início, com todas as pastas
  const [busca, setBusca] = useState(null) // null é a busca fechada
  const [janela, setJanela] = useState(null) // 'guardar' | 'pastas' | o documento da validade
  const [menu, setMenu] = useState(null) // o arquivo com o ⋯ aberto
  const [aviso, setAviso] = useState('')
  useVoltar(pasta !== null, () => setPasta(null))

  // comprovantes ficam em Finanças
  const ligados = new Set(Object.values(porConta))
  const meus = (docs ?? []).filter(d => !ehComprovante(d, ligados))
  const miniaturas = useMiniaturas(docs)
  const carregando = !docs && !erro
  const pastas = pastasDoCofre(minhasPastas, meus, pastasOcultas)
  const procurado = semAcento((busca ?? '').trim())
  const lista = meus.filter(d => (!pasta || d.area === pasta) && semAcento(d.titulo + ' ' + d.area).includes(procurado))

  async function criarPasta(e) {
    e.preventDefault()
    const nome = new FormData(e.currentTarget).get('pasta').trim()
    if (!nome) return
    setAviso('')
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
    } catch {
      setAviso('Não consegui salvar. Verifique a conexão.')
    }
  }

  // o foco volta ao ⋯ do arquivo, para quem usa o teclado não se perder
  const fecharMenu = e => { e.currentTarget.closest('li').querySelector('.mais').focus(); setMenu(null) }
  const escolher = fazer => e => { fecharMenu(e); fazer() }

  return (
    <main className="cofre">
      <div className="barra-cofre painel" role="toolbar" aria-label="Cofre">
        {busca !== null ? (
          <>
            <input type="search" autoFocus value={busca} onChange={e => setBusca(e.target.value)} onKeyDown={e => e.key === 'Escape' && setBusca(null)} placeholder={pasta ? `Buscar em ${pasta}…` : 'Buscar no cofre…'} aria-label="Buscar no cofre" />
            <button className="item sel" onClick={() => setBusca(null)}>Fechar</button>
          </>
        ) : (
          <>
            {pasta ? <button className="item" onClick={() => setPasta(null)} aria-label="Voltar para as pastas">‹<span className="so-largo"> Pastas</span></button>
              : <button className="item" onClick={() => setBusca('')} aria-label="Buscar no cofre"><Icone nome="busca" /><span className="so-largo">Buscar</span></button>}
            <button className="item claro guardar" onClick={() => setJanela('guardar')}>+ Guardar{pasta && ` em ${pasta}`}</button>
            {pasta ? <button className="item" onClick={() => setBusca('')} aria-label={'Buscar em ' + pasta}><Icone nome="busca" /></button>
              : <button className="item" onClick={() => { setAviso(''); setJanela('pastas') }}>Pastas</button>}
            {trancar && <button className="item" onClick={trancar} aria-label="Trancar o cofre"><Icone nome="cofre" /><span className="so-largo">Trancar</span></button>}
          </>
        )}
      </div>
      <header>
        <h1>{pasta ?? 'Cofre'}</h1>
        {pasta && !carregando && <small className="apagado">{quantos(meus.filter(d => d.area === pasta).length)}</small>}
      </header>
      {erro && <p role="alert">{erro}</p>}
      <div className="miolo">
        {!pasta && !procurado && (
          <ul className="pastas" aria-label="Pastas">
            {pastas.map(p => (
              <li key={p}>
                <button onClick={() => { setBusca(null); setPasta(p) }}>
                  <Icone nome="pasta" />
                  <b>{p}</b>
                  {carregando ? <span className="esqueleto linha-curta" aria-hidden="true" /> : <small className="apagado">{quantos(meus.filter(d => d.area === p).length)}</small>}
                </button>
              </li>
            ))}
          </ul>
        )}
        {carregando && (
          <div role="status" aria-label="Carregando os arquivos">
            <ul className="grade" aria-hidden="true">
              {[0, 1, 2, 3].map(i => <li key={i}><span className="esqueleto capa" /><span className="esqueleto" /><span className="esqueleto linha-curta" /></li>)}
            </ul>
          </div>
        )}
        {docs && !lista.length && <p className="apagado">{procurado ? 'Nada com esse nome.' : 'Nada guardado aqui ainda.'}</p>}
        {!pasta && !procurado && lista.length > 0 && <h2>Tudo no cofre</h2>}
        <ul className="grade">
          {lista.map(d => {
            const m = miniaturas[d.id]
            const ate = validades.find(v => v.doc === d.id)?.ate
            const validade = ate && textoValidade(ate)
            return (
              <li key={d.id} onKeyDown={e => e.key === 'Escape' && menu === d.id && fecharMenu(e)}>
                <button className="mini" onClick={() => abrir(d)} aria-label={'Abrir ' + d.titulo}>
                  {m?.url ? <img src={m.url} alt="" loading="lazy" /> : <Icone nome="cofre" />}
                  {m && <em>{m.rotulo}</em>}
                </button>
                <button className="mais" onClick={() => setMenu(menu === d.id ? null : d.id)} aria-label={'Opções de ' + d.titulo} aria-expanded={menu === d.id}>⋯</button>
                {menu === d.id && (
                  <>
                    <button className="veu" onClick={fecharMenu} aria-label="Fechar opções" tabIndex={-1} />
                    <div className="opcoes">
                      <button autoFocus onClick={escolher(() => abrir(d))}>Abrir</button>
                      <button onClick={escolher(() => abrir(d, true))}>Baixar</button>
                      <button onClick={escolher(() => setJanela(d))}>{ate ? 'Mudar validade' : 'Pôr validade'}</button>
                      <button className="apagar-arquivo" onClick={escolher(() => apagar(d))}>Apagar</button>
                    </div>
                  </>
                )}
                <b>{d.titulo}</b>
                <small className={validade?.alerta ? 'alerta-data' : 'apagado'}>{validade ? validade.texto : pasta ? dia(d.data) : d.area}</small>
              </li>
            )
          })}
        </ul>
      </div>
      {janela === 'guardar' && (
        <Janela titulo="Guardar no cofre" fechar={() => setJanela(null)}>
          <Guardar pastas={pastas} pasta={pasta ?? pastas[0]} enviar={async (arquivos, campos) => { await guardar(arquivos, { ...campos, tipo: 'Documentos' }); setJanela(null) }} />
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
      {janela === 'pastas' && (
        <Janela titulo="Pastas" fechar={() => setJanela(null)}>
          <p className="apagado">Toque para ocultar ou mostrar. Nenhum arquivo é apagado: o que estiver numa pasta oculta continua em Tudo no cofre.</p>
          <div className="linha" role="group" aria-label="Pastas modelo">
            {MODELOS.map(m => <button key={m} className={'item ' + (pastasOcultas.includes(m) ? 'sel' : 'claro')} aria-pressed={!pastasOcultas.includes(m)} onClick={() => alternarModelo(m)}>{m}{pastasOcultas.includes(m) && ' · oculta'}</button>)}
          </div>
          <form className="editar" onSubmit={criarPasta}>
            <label>Nova pasta<input name="pasta" required maxLength={40} placeholder="Viagem" /></label>
            <button className="item claro">Criar pasta</button>
          </form>
          {aviso && <p role="alert">{aviso}</p>}
        </Janela>
      )}
    </main>
  )
}

export default function Cofre({ semSenha, ...ligacao }) {
  const [aberto, setAberto] = useState(false) // sair da tela já tranca
  return aberto || semSenha ? <Aberto trancar={semSenha ? null : () => setAberto(false)} {...ligacao} /> : <Trancado abrir={() => setAberto(true)} />
}

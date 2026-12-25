import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { Captcha, captcha } from './Entrar.jsx'
import { PALPITES } from './entender.js'
import { lerValor, hoje, problemaNoDocumento, sugerirConta } from './contas.js'
import Icone from './Icone.jsx'
import { reduzir } from './foto.js'
import { confirmar } from './confirmar.js'

const FILTROS = ['Tudo', 'Pix', 'Documentos']
const PASTA = 'stash-cofre'
const reais = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const nomeMes = data => new Date(data + 'T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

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

function Aberto({ areas, trancar, alvo, contas, porConta, ligar, desligar }) {
  const [docs, setDocs] = useState(null)
  const [filtro, setFiltro] = useState('Tudo')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erroForm, setErroForm] = useState('')
  const [novo, setNovo] = useState(!!alvo?.conta) // no celular o formulário abre por cima
  const [digitado, setDigitado] = useState({ titulo: '', valor: '' })
  const [escolha, setEscolha] = useState(alvo?.conta ?? null) // null: vale a sugestão
  const livres = contas.filter(c => !porConta[c.chave])
  const conta = livres.find(c => c.chave === (escolha ?? sugerirConta(livres, digitado.titulo, lerValor(digitado.valor))))
  const opcoes = [...new Set([conta, ...livres.slice(0, 5)])].filter(Boolean)
  const nomeConta = c => `${c.nome} · ${c.data.slice(5, 7)}/${c.data.slice(0, 4)}`

  const formulario = useRef(null)
  const camera = useRef(null)

  // a foto entra no mesmo campo de arquivo do formulário, que abre já preenchido
  function fotografada(e) {
    const [foto] = e.target.files
    if (!foto) return
    const caixa = new DataTransfer()
    caixa.items.add(foto)
    formulario.current.elements.arquivo.files = caixa.files
    e.target.value = ''
    setErroForm('')
    setNovo(true)
  }

  const carregar = async () => {
    // shortcut: a API devolve até 1000 registros; paginar quando chegar perto disso.
    try {
      setDocs(ok(await supabase.from('stash_docs').select('*').order('data', { ascending: false })))
    } catch {
      setErro('Não consegui abrir os documentos. Verifique a conexão.')
    }
  }
  useEffect(() => { carregar() }, [])

  async function guardar(e) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    const escolhido = f.get('arquivo')
    const valor = f.get('valor').trim()
    setOcupado(true)
    const arquivo = await reduzir(escolhido)
    const problema = problemaNoDocumento(valor, arquivo)
    if (problema) {
      setOcupado(false)
      form.elements[problema[0]].focus()
      return setErroForm(problema[1])
    }
    const cents = valor ? lerValor(valor) : null
    setErroForm('')
    try {
      const { user } = ok(await supabase.auth.getSession()).session
      const id = crypto.randomUUID()
      const caminho = `${user.id}/${id}`
      ok(await supabase.storage.from(PASTA).upload(caminho, arquivo, { contentType: arquivo.type }))
      const { error } = await supabase.from('stash_docs').insert({ id, titulo: f.get('titulo').trim(), tipo: f.get('tipo'), area: f.get('area'), data: f.get('data'), valor_cents: cents, caminho })
      if (error) {
        await supabase.storage.from(PASTA).remove([caminho]) // não deixa arquivo solto
        throw error
      }
      if (conta) ligar(conta.chave, id, nomeConta(conta))
      form.reset()
      setDigitado({ titulo: '', valor: '' })
      setEscolha(null)
      setNovo(false)
      await carregar()
    } catch {
      setErroForm('Não consegui guardar agora. Verifique a conexão e tente de novo.')
    }
    setOcupado(false)
  }

  async function ver(doc) {
    setErro('')
    const aba = window.open('', '_blank') // abre já no clique, para o navegador não bloquear
    try {
      const { signedUrl } = ok(await supabase.storage.from(PASTA).createSignedUrl(doc.caminho, 60))
      aba.opener = null
      aba.location = signedUrl
    } catch {
      aba?.close()
      setErro('Não consegui abrir o arquivo.')
    }
  }

  async function apagar(doc) {
    if (!(await confirmar('Apagar documento?', `“${doc.titulo}” e o arquivo serão apagados. Não dá para desfazer.`, 'Apagar'))) return
    setErro('')
    try {
      ok(await supabase.storage.from(PASTA).remove([doc.caminho]))
      ok(await supabase.from('stash_docs').delete().eq('id', doc.id))
      desligar(doc.id)
      await carregar()
    } catch {
      setErro('Não consegui apagar. Tente de novo.')
    }
  }

  const lista = (docs ?? []).filter(d => filtro === 'Tudo' || d.tipo === filtro)
  return (
    <main className="cofre">
      <section className="acervo">
      <header>
        <h1>Cofre</h1>
        <span className="apagado">Comprovantes e documentos, só seus.</span>
      </header>
      <div className="linha filtros" role="group" aria-label="Filtros">
        {FILTROS.map(x => <button key={x} className={'item ' + (x === filtro ? 'claro' : 'sel')} aria-pressed={x === filtro} onClick={() => setFiltro(x)}>{x}</button>)}
        {trancar && <button className="item sel" onClick={trancar}>Trancar</button>}
      </div>
      <div className="so-celular captura">
        <button className="item claro" onClick={() => camera.current.click()}>Fotografar</button>
        <button className="item sel" onClick={() => { setNovo(true); formulario.current.elements.arquivo.click() }}>Escolher arquivo</button>
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={fotografada} />
      </div>
      <div className="lista">
        {erro && <p role="alert">{erro}</p>}
        {docs && !lista.length && <p className="apagado">Nada guardado aqui ainda.</p>}
        {Object.entries(Object.groupBy(lista, d => nomeMes(d.data))).map(([mes, doMes]) => (
          <section key={mes}>
            <h3 className="apagado">{mes}</h3>
            {doMes.map(d => (
              <div className={'recibo' + (alvo?.doc === d.id ? ' alvo' : '')} key={d.id} ref={alvo?.doc === d.id ? el => el?.scrollIntoView({ block: 'nearest' }) : undefined}>
                <span className="ponto"><Icone nome="cofre" /></span>
                <span><b className="serif">{d.titulo}</b><br /><small className="apagado">{d.area} · {d.tipo}</small></span>
                <b>{d.valor_cents === null ? '' : reais(d.valor_cents)}</b>
                <span className="linha">
                  <button className="leve" onClick={() => ver(d)}>Abrir</button>
                  <button className="leve" onClick={() => apagar(d)}>Apagar</button>
                </span>
              </div>
            ))}
          </section>
        ))}
      </div>
      <div className="soma painel">
        <span className="apagado">Total na lista · {lista.length} documento(s)</span>
        <strong className="serif">{reais(lista.reduce((s, d) => s + (d.valor_cents ?? 0), 0))}</strong>
      </div>
      </section>
      <aside className={novo ? 'aberta' : ''}>
        <form ref={formulario} className="painel novo" onSubmit={guardar} onInput={e => { const { titulo, valor } = e.currentTarget.elements; setDigitado({ titulo: titulo.value, valor: valor.value }) }}>
          <h2>Guardar documento</h2>
          <label>Nome<input name="titulo" required maxLength={120} placeholder="Pix da oficina" /></label>
          <label>Arquivo<input name="arquivo" type="file" required accept="application/pdf,image/jpeg,image/png,image/webp" /></label>
          <label>Tipo<select name="tipo"><option>Pix</option><option>Documentos</option></select></label>
          <label>Área<select name="area">{areas.map(a => <option key={a}>{a}</option>)}</select></label>
          <label>Valor (opcional)<input name="valor" inputMode="decimal" placeholder="120,00" /></label>
          <label>Data<input name="data" type="date" required defaultValue={hoje()} /></label>
          {!!opcoes.length && (
            <fieldset className="contas">
              <legend>É de qual conta?</legend>
              {[...opcoes, null].map(c => (
                <label key={c?.chave ?? ''}>
                  <input type="radio" name="conta" checked={(conta?.chave ?? '') === (c?.chave ?? '')} onChange={() => setEscolha(c?.chave ?? '')} />
                  <span>{c ? nomeConta(c) : 'Nenhuma'}</span>
                </label>
              ))}
            </fieldset>
          )}
          {erroForm && <p role="alert">{erroForm}</p>}
          <button className="item claro" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar no cofre'}</button>
          <button type="button" className="leve so-celular" onClick={() => setNovo(false)}>Fechar</button>
        </form>
      </aside>
    </main>
  )
}

export default function Cofre({ itens, semSenha, ...ligacao }) {
  const [aberto, setAberto] = useState(false) // sair da tela já tranca
  const areas = [...new Set([...itens.map(i => i.area), ...Object.keys(PALPITES)])]
  return aberto || semSenha ? <Aberto areas={areas} trancar={semSenha ? null : () => setAberto(false)} {...ligacao} /> : <Trancado abrir={() => setAberto(true)} />
}

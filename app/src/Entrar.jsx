import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'

export const captcha = import.meta.env.VITE_TURNSTILE_SITE_KEY

const ERROS = {
  invalid_credentials: 'E-mail ou senha não conferem.',
  email_not_confirmed: 'Confirme seu e-mail antes de entrar.',
  captcha_failed: 'A verificação de segurança não passou. Espere ela terminar e tente de novo.',
}

export function Captcha() {
  const caixa = useRef(null)
  useEffect(() => {
    let id, saiu = false
    const desenhar = () => {
      if (!saiu) id = window.turnstile.render(caixa.current, { sitekey: captcha, theme: 'dark', language: 'pt-br' })
    }
    let script
    if (window.turnstile) desenhar()
    else {
      script = document.createElement('script')
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.addEventListener('load', desenhar)
      document.head.append(script)
    }
    return () => {
      saiu = true
      script?.removeEventListener('load', desenhar)
      if (id) window.turnstile.remove(id)
    }
  }, [])
  return <div ref={caixa} />
}

function Formulario() {
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [tentativa, setTentativa] = useState(0) // cada resposta do captcha vale uma vez

  async function entrar(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setOcupado(true)
    setErro('')
    const { error } = await supabase.auth.signInWithPassword({
      email: f.get('email'),
      password: f.get('senha'),
      options: { captchaToken: f.get('cf-turnstile-response') || undefined },
    })
    setOcupado(false)
    setTentativa(n => n + 1)
    if (error) setErro(ERROS[error.code] ?? 'Não consegui entrar. Verifique a conexão e tente de novo.')
  }

  return (
    <main className="trancado">
      <h1>Que bom te ver.</h1>
      <p className="apagado">Entre com a mesma conta do Wallet.</p>
      <form className="entrar painel" onSubmit={entrar}>
        <label>E-mail<input name="email" type="email" required autoComplete="email" /></label>
        <label>Senha<input name="senha" type="password" required autoComplete="current-password" /></label>
        {captcha && <Captcha key={tentativa} />}
        {erro && <p role="alert">{erro}</p>}
        <button className="item claro" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  )
}

export default function Portao({ children }) {
  const [sessao, setSessao] = useState(supabase ? undefined : null)
  useEffect(() => {
    if (!supabase) return
    // dispara na hora com a sessão guardada e depois a cada entrada ou saída
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!supabase) return children
  if (sessao === undefined) return null
  if (!sessao) {
    return (
      <>
        <div className="luz um" />
        <div className="luz dois" />
        <span className="marca serif">Stash</span>
        <Formulario />
      </>
    )
  }
  return (
    <>
      {children}
      {/* scope local: sair daqui não derruba a sessão do Wallet */}
      <button className="sair leve" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sair</button>
    </>
  )
}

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

// o que a barra faz de verdade, com situações que quase todo mundo tem
const EXEMPLOS = [
  ['consulta no dentista dia 15', 'guarda em Saúde, com a data no Hoje'],
  ['o que tenho essa semana?', 'junta suas datas e a agenda da semana'],
  ['pagar o aluguel dia 10', 'guarda em Dinheiro, com a data no Hoje'],
  ['o que preciso comprar?', 'mostra o que está para comprar'],
]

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
    <main className="porta">
      <section className="porta-texto">
        <h1>Sua <em>segunda mente.</em></h1>
        <p>Escreva do seu jeito. O Stash guarda no lugar certo e responde depois.</p>
        <ul className="exemplos" aria-label="Exemplos do que escrever">
          {EXEMPLOS.map(([frase, destino], i) => (
            <li key={frase} style={{ animationDelay: i * 4 + 's' }}><q className="serif">{frase}</q><small>→ {destino}</small></li>
          ))}
        </ul>
      </section>
      <section className="porta-login">
        <h2>Que bom te ver.</h2>
        <p>Uma conta só para o Stash e o Wallet.</p>
        <form className="entrar painel" onSubmit={entrar}>
          <label>E-mail<input name="email" type="email" required autoComplete="email" /></label>
          <label>Senha<input name="senha" type="password" required autoComplete="current-password" /></label>
          {captcha && <Captcha key={tentativa} />}
          {erro && <p role="alert">{erro}</p>}
          <button className="item claro" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar'}</button>
        </form>
      </section>
      <p className="assina">Um produto <span className="prumo">Prumo</span></p>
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
        <span className="marca na-porta serif">stash<i aria-hidden="true" /></span>
        <Formulario />
      </>
    )
  }
  return children
}

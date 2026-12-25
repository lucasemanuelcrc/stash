// Google Agenda, só leitura, pelo login oficial do Google (sem servidor). Nada é gravado no banco.
import { useEffect, useState } from 'react'
import { agendasMinhas, chaveDe, deEventos, deTarefas, visiveis } from './agenda.js'
import { supabase } from './supabase.js'

// o ID do cliente é público (vai no código de qualquer site) e só funciona nos endereços cadastrados no Google
const CHAVE = import.meta.env.VITE_GOOGLE_CLIENT_ID || '723263088051-h1c659c0h1c0lqemjaespgnk1sl88odf.apps.googleusercontent.com'
const ESCOPOS = 'https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/tasks.readonly'
const DIA = 864e5

// a autorização (só leitura, cerca de 1 hora) vale para todas as abas e sai junto com o login
const ler = () => JSON.parse(localStorage.getItem('stash-google') ?? 'null')
supabase?.auth.onAuthStateChange(evento => evento === 'SIGNED_OUT' && localStorage.removeItem('stash-google'))

function carregarGoogle() {
  if (document.getElementById('gsi')) return
  const s = document.createElement('script')
  s.id = 'gsi'
  s.src = 'https://accounts.google.com/gsi/client'
  s.onerror = () => s.remove()
  document.head.append(s)
}

async function baixar(token) {
  const pedir = async (url, parametros) => {
    const r = await fetch(`${url}?${new URLSearchParams(parametros)}`, { headers: { Authorization: `Bearer ${token}` } })
    if (!r.ok) throw Object.assign(new Error('google'), { status: r.status })
    return (await r.json()).items ?? []
  }
  const calendario = 'https://www.googleapis.com/calendar/v3'
  const hoje = new Date().setHours(0, 0, 0, 0)
  // shortcut: próximos 90 dias, até 250 eventos por agenda; paginar se um dia faltar coisa.
  const janela = { timeMin: new Date(hoje).toISOString(), timeMax: new Date(hoje + 90 * DIA).toISOString(), singleEvents: true, orderBy: 'startTime', maxResults: 250 }
  const eventos = async () => {
    const agendas = agendasMinhas(await pedir(`${calendario}/users/me/calendarList`, {}))
    return deEventos((await Promise.all(agendas.map(a => pedir(`${calendario}/calendars/${encodeURIComponent(a.id)}/events`, janela)))).flat())
  }
  const tarefas = async () => {
    const tasks = 'https://tasks.googleapis.com/tasks/v1'
    const listas = await pedir(`${tasks}/users/@me/lists`, {})
    const todas = await Promise.all(listas.map(l => pedir(`${tasks}/lists/${l.id}/tasks`, { showCompleted: false, maxResults: 100 })))
    return deTarefas(todas.flat()).filter(t => t.prazo >= hoje - 30 * DIA && t.prazo < hoje + 90 * DIA)
  }
  const [a, b] = await Promise.allSettled([eventos(), tarefas()])
  if (a.status === 'rejected') throw a.reason
  return { itens: [...a.value, ...(b.value ?? [])].sort((x, y) => x.prazo - y.prazo), semTarefas: b.status === 'rejected' }
}

export function useAgenda(usuario) {
  const uid = usuario?.id
  // só os códigos dos ocultos vão para a conta (valem no computador e no celular), nunca o conteúdo
  const ocultos = usuario?.user_metadata.stash_ocultos ?? []
  const [ligada, setLigada] = useState(() => localStorage.getItem('stash-agenda'))
  const [itens, setItens] = useState(null) // null: ainda não lida
  const [aviso, setAviso] = useState('')
  const minha = !!uid && ligada === uid

  async function atualizar(token) {
    try {
      const lido = await baixar(token)
      setItens(lido.itens)
      setAviso(lido.semTarefas ? 'Li os eventos, mas não as tarefas. Confira se a Google Tasks API está ativada.' : '')
    } catch (e) {
      if (e.status === 401) localStorage.removeItem('stash-google')
      setItens(null)
      setAviso('Não consegui ler a agenda. Toque em atualizar.')
    }
  }

  useEffect(() => {
    if (!CHAVE || !uid) return
    carregarGoogle() // já fica pronto: a janela do Google só abre se vier direto do clique
    const t = ler()
    if (minha && t?.uid === uid && t.ate > Date.now()) atualizar(t.token)
    else setItens(null)
  }, [uid, minha])

  function conectar() {
    if (!window.google) {
      carregarGoogle()
      return setAviso('O login do Google ainda está carregando. Toque de novo.')
    }
    setAviso('')
    window.google.accounts.oauth2.initTokenClient({
      client_id: CHAVE,
      scope: ESCOPOS,
      callback: r => {
        if (r.error) return setAviso('O Google não autorizou. Tente de novo.')
        localStorage.setItem('stash-google', JSON.stringify({ uid, token: r.access_token, ate: Date.now() + (r.expires_in - 60) * 1000 }))
        localStorage.setItem('stash-agenda', uid)
        setLigada(uid)
        atualizar(r.access_token)
      },
      error_callback: () => setAviso('A janela do Google foi fechada ou bloqueada.'),
    }).requestAccessToken({ prompt: minha ? '' : 'consent' })
  }

  function desconectar() {
    const t = ler()
    if (t) window.google?.accounts.oauth2.revoke(t.token)
    localStorage.removeItem('stash-google')
    localStorage.removeItem('stash-agenda')
    setLigada(null)
    setItens(null)
    setAviso('')
  }

  async function guardarOcultos(lista) {
    const { error } = await supabase.auth.updateUser({ data: { stash_ocultos: lista } })
    if (error) setAviso('Não consegui salvar. Verifique a conexão.')
  }
  // shortcut: guarda os últimos 100 ocultos, para o login não ficar pesado; criar tabela se faltar.
  const ocultar = item => guardarOcultos([...ocultos, chaveDe(item)].slice(-100))
  const mostrarTudo = () => guardarOcultos([])

  return { temChave: !!CHAVE, ligada: minha, itens: itens && visiveis(itens, ocultos), escondidos: ocultos.length, aviso, conectar, desconectar, ocultar, mostrarTudo }
}

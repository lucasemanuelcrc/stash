// O navegador é a cópia local; com login, o Supabase guarda tudo na nuvem.
import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { juntar, versao } from './juntar.js'

const CHAVE = 'stash'
const VAZIA = { itens: [], aprendido: {}, km: null }
const PAGINA = 1000

function ler() {
  const bruto = localStorage.getItem(CHAVE)
  if (!bruto) return VAZIA
  try {
    return { ...VAZIA, ...JSON.parse(bruto) }
  } catch {
    localStorage.setItem(CHAVE + '-corrompido', bruto) // não sobrescreve sem guardar cópia
    return VAZIA
  }
}

const ok = ({ data, error }) => {
  if (error) throw error
  return data
}

async function baixarItens() {
  const itens = []
  for (let de = 0; ; de += PAGINA) {
    const linhas = ok(await supabase.from('stash_items').select('item').order('id').range(de, de + PAGINA - 1))
    itens.push(...linhas.map(l => l.item))
    if (linhas.length < PAGINA) return itens
  }
}

async function baixar() {
  const [itens, prefs] = await Promise.all([baixarItens(), supabase.from('stash_prefs').select('aprendido, km').maybeSingle().then(ok)])
  return { itens, prefs }
}

export function useMemoria() {
  const [db, setDb] = useState(ler)
  const [semLocal, setSemLocal] = useState(false)
  const [semNuvem, setSemNuvem] = useState(false)
  const [pronto, setPronto] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const [sincronizado, setSincronizado] = useState(null)
  const enviado = useRef({ itens: new Map(), prefs: '' })
  const fila = useRef(Promise.resolve())

  useEffect(() => {
    const voltou = () => setTentativa(n => n + 1)
    addEventListener('online', voltou)
    return () => removeEventListener('online', voltou)
  }, [])

  // primeiro baixa e junta; só depois disso algo é enviado
  useEffect(() => {
    if (!supabase || pronto) return
    let saiu = false
    baixar().then(
      remoto => {
        if (saiu) return
        enviado.current.itens = new Map(remoto.itens.map(i => [i.id, versao(i)]))
        if (remoto.prefs) enviado.current.prefs = JSON.stringify([remoto.prefs.aprendido, remoto.prefs.km])
        setDb(d => juntar(d, remoto))
        setPronto(true)
        setSemNuvem(false)
      },
      () => !saiu && setSemNuvem(true),
    )
    return () => { saiu = true }
  }, [pronto, tentativa])

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(db))
      setSemLocal(false)
    } catch {
      setSemLocal(true)
    }
    if (!pronto) return
    // em fila, para uma resposta atrasada não gravar por cima de uma mais nova
    fila.current = fila.current.then(async () => {
      const { itens, prefs } = enviado.current
      const novos = db.itens.filter(i => itens.get(i.id) !== versao(i))
      if (novos.length) {
        ok(await supabase.from('stash_items').upsert(novos.map(i => ({ id: i.id, item: i }))))
        novos.forEach(i => itens.set(i.id, versao(i)))
      }
      const atual = JSON.stringify([db.aprendido, db.km])
      if (atual !== prefs) {
        const { user } = ok(await supabase.auth.getSession()).session
        ok(await supabase.from('stash_prefs').upsert({ user_id: user.id, aprendido: db.aprendido, km: db.km }))
        enviado.current.prefs = atual
      }
      setSemNuvem(false)
      setSincronizado(Date.now())
    }).catch(() => setSemNuvem(true))
  }, [db, pronto, tentativa])

  const erro = semLocal
    ? 'Não consegui salvar neste navegador. O que você guardar pode se perder.'
    : semNuvem ? 'Sem contato com a nuvem. Está salvo só neste navegador, e envio quando der.' : ''
  return [db, setDb, erro, sincronizado]
}

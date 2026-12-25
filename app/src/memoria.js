// shortcut: tudo fica no localStorage deste navegador; trocar pelo Supabase quando houver conta e login.
import { useEffect, useState } from 'react'

const CHAVE = 'stash'
const VAZIA = { itens: [], aprendido: {}, km: null }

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

export function useMemoria() {
  const [db, setDb] = useState(ler)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(db))
      setErro(false)
    } catch {
      setErro(true)
    }
  }, [db])
  return [db, setDb, erro]
}

// Só leitura: o Stash nunca grava nem chama função do Wallet.
import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'

async function tudo(tabela, ordem) {
  const linhas = []
  for (;;) {
    const { data, error } = await supabase.from(tabela).select('*').order(ordem).range(linhas.length, linhas.length + 999)
    if (error) throw error
    linhas.push(...data)
    if (data.length < 1000) return linhas
  }
}

const FONTES = {
  saldos: ['account_balances', 'name'],
  cartoes: ['cards', 'name'],
  faturas: ['invoice_summary', 'closing_month'],
  lancamentos: ['account_entries', 'id'],
  itensCartao: ['card_entries', 'id'],
  compras: ['purchases', 'id'],
  fixos: ['recurring', 'day'],
  fixosFeitos: ['recurring_posts', 'month'],
  orcamento: ['budgets', 'user_id'],
}

// relê ao abrir o Hoje ou as Finanças ou o Cofre (as únicas que usam), para refletir o que foi lançado no Wallet
export function useFinancas(tela) {
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    if (!supabase || !['hoje', 'financas', 'cofre'].includes(tela)) return
    let saiu = false
    Promise.all(Object.values(FONTES).map(([t, o]) => tudo(t, o))).then(
      listas => {
        if (saiu) return
        setDados(Object.fromEntries(Object.keys(FONTES).map((k, i) => [k, listas[i]])))
        setErro(false)
      },
      () => !saiu && setErro(true),
    )
    return () => { saiu = true }
  }, [tela])
  return { dados, erro }
}

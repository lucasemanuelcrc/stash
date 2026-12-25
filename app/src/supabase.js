import { createClient } from '@supabase/supabase-js'

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: chave } = import.meta.env
// mesmo projeto Supabase do Wallet. Sem as variáveis, o Stash segue no modo local, sem login.
export const supabase = url && chave ? createClient(url, chave) : null

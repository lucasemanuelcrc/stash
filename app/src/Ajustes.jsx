import { useState } from 'react'
import { supabase } from './supabase.js'

export default function Ajustes({ usuario, oculto, alternar, arquivados, restaurar, excluir }) {
  const [aviso, setAviso] = useState('')

  // o nome fica nos dados da conta (a mesma do Wallet), numa chave só do Stash
  async function salvarNome(e) {
    e.preventDefault()
    const nome = new FormData(e.currentTarget).get('nome').trim()
    setAviso('Salvando…')
    const { error } = await supabase.auth.updateUser({ data: { stash_nome: nome } })
    setAviso(error ? 'Não consegui salvar o nome. Verifique a conexão e tente de novo.' : 'Nome salvo.')
  }

  const apagar = i => confirm(`Excluir “${i.texto.slice(0, 80)}” de vez? Não dá para desfazer.`) && excluir(i)

  return (
    <main className="ajustes">
      <div className="coluna">
        <header>
          <h1>Ajustes</h1>
          <span className="apagado">Seu perfil e suas preferências.</span>
        </header>
        <section className="cartao">
          <small>PERFIL</small>
          {usuario ? (
            <>
              <form className="nome" key={usuario.user_metadata.stash_nome} onSubmit={salvarNome}>
                <label htmlFor="nome">Como quer ser chamado</label>
                <div className="linha">
                  <input id="nome" name="nome" maxLength={40} autoComplete="given-name" defaultValue={usuario.user_metadata.stash_nome} />
                  <button className="leve">Salvar</button>
                </div>
              </form>
              <p>{usuario.email}</p>
              <p role="status">{aviso}</p>
            </>
          ) : <p>Sem login neste navegador.</p>}
        </section>
        <section className="cartao">
          <small>PREFERÊNCIAS</small>
          <button className="leve" aria-pressed={oculto} onClick={alternar}>{oculto ? 'Mostrar valores das finanças' : 'Esconder valores das finanças'}</button>
        </section>
      </div>

      <section className="painel arquivo-morto" aria-labelledby="arquivados">
        <h2 id="arquivados">Arquivados ({arquivados.length})</h2>
        <div className="rolagem" aria-live="polite">
          {!arquivados.length && <p className="apagado">Nada arquivado. O que você arquivar na Mente aparece aqui.</p>}
          {[...arquivados].sort((a, b) => b.mudou - a.mudou).map(i => (
            <div className="arquivo" key={i.id}>
              <span><b>{i.texto}</b><small className="apagado">{i.area} · guardado em {new Date(i.criado).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</small></span>
              <button className="leve" onClick={() => restaurar(i)}>Restaurar</button>
              <button className="leve" onClick={() => apagar(i)}>Excluir</button>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}

import { useState } from 'react'
import { supabase } from './supabase.js'
import { resumo } from './juntar.js'
import { confirmar } from './confirmar.js'
import Janela from './Janela.jsx'
import { PedirSenha } from './Cofre.jsx'
import { useFoto } from './avatar.js'
import { CORES_AREA, corDaArea } from './cores.js'

const BREVE = ['Lembretes de datas', 'Cofre mais forte', 'Assistente']
const CORES = [['lavanda', 'Lavanda'], ['rosa', 'Rosa']]

export default function Ajustes({ usuario, itens, areas, arquivados, restaurar, excluir, oculto, alternar, telas, inicio, mudarInicio, padrao, mudarPadrao, sincronizado, erro, copia, abrirSei, semSenha, mudarTranca, agenda }) {
  const [janela, setJanela] = useState(null)
  const [aviso, setAviso] = useState('')
  const foto = useFoto(usuario?.id)
  const dados = usuario?.user_metadata ?? {}
  const nome = dados.stash_nome
  const cor = dados.stash_cor === 'rosa' ? 'rosa' : 'lavanda'
  const { pensamentos, areas: quantasAreas, dias, desde } = resumo(itens)

  // nome, frase e cor ficam nos dados da conta (a mesma do Wallet), em chaves só do Stash
  async function salvar(campos) {
    setAviso('Salvando…')
    const { error } = await supabase.auth.updateUser({ data: campos })
    setAviso(error ? 'Não consegui salvar. Verifique a conexão e tente de novo.' : '')
    return !error
  }

  async function editar(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (await salvar({ stash_nome: f.get('nome').trim(), stash_frase: f.get('frase').trim() })) setJanela(null)
  }

  function baixar() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(copia(), null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `stash-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const apagar = async i => (await confirmar('Excluir de vez?', `“${i.texto.slice(0, 120)}” será apagado. Não dá para desfazer.`, 'Excluir')) && excluir(i)

  return (
    <main className={'perfil ' + cor}>
      <section className="topo">
        <div className="eu" aria-hidden="true">{foto.url ? <img src={foto.url} alt="" /> : (nome || usuario?.email || 'S')[0].toUpperCase()}</div>
        <div>
          <h1>{nome || 'Seu perfil'}</h1>
          <p>{dados.stash_frase && `“${dados.stash_frase}” · `}{desde ? `no Stash desde ${new Date(desde).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}` : 'recém-chegado ao Stash'}</p>
          <div className="numeros">
            <div><b>{pensamentos}</b><span>pensamento(s)</span></div>
            <div><b>{quantasAreas}</b><span>área(s)</span></div>
            <div><b>{dias}</b><span>dia(s) com algo guardado</span></div>
          </div>
        </div>
        {usuario && <button className="leve" onClick={() => { setAviso(''); setJanela('editar') }}>Editar perfil</button>}
      </section>

      <div className="cartoes">
        <section className="cartao">
          <small>PREFERÊNCIAS</small>
          <div className="lin"><span>Valores das finanças</span><button className="leve" aria-pressed={oculto} onClick={alternar}>{oculto ? 'Escondidos' : 'Visíveis'}</button></div>
          <label className="lin">Abrir o app em
            <select value={inicio} onChange={e => mudarInicio(e.target.value)}>{telas.map(([id, , n]) => <option key={id} value={id}>{n}</option>)}</select>
          </label>
          <label className="lin">Área padrão
            <select value={padrao} onChange={e => mudarPadrao(e.target.value)}>
              <option value="">Perguntar</option>
              {areas.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </label>
          {usuario && (
            <div className="lin"><span>Senha do cofre</span>
              {/* ligar é direto; desligar pede a senha, para ninguém destrancar com o app aberto */}
              <button className="leve" aria-label={semSenha ? 'Voltar a pedir a senha do cofre' : 'Desligar a senha do cofre'} onClick={() => (semSenha ? mudarTranca(false) : setJanela('tranca'))}>{semSenha ? 'Desligada' : 'Ligada'}</button>
            </div>
          )}
          {usuario && <div className="lin"><span>Cores das áreas</span><button className="leve" onClick={() => { setAviso(''); setJanela('cores') }}>Escolher</button></div>}
          {usuario && (
            <div className="lin"><span>Cor do seu símbolo</span>
              <span className="linha">{CORES.map(([id, n]) => <button key={id} className={'cor ' + id} aria-label={n} aria-pressed={cor === id} onClick={() => salvar({ stash_cor: id })} />)}</span>
            </div>
          )}
        </section>

        <section className="cartao">
          <small>SEUS DADOS</small>
          <div className="lin"><span>Cópia dos pensamentos</span><button className="leve" onClick={baixar}>Baixar</button></div>
          <div className="lin"><span>O que sei de você</span><button className="leve" onClick={abrirSei}>Ver</button></div>
          <div className="lin"><span>Arquivados</span><button className="leve" onClick={() => setJanela('arquivados')}>Ver {arquivados.length}</button></div>
          <div className="lin"><span>Guardado em</span><span>{usuario ? 'nuvem e navegador' : 'só neste navegador'}</span></div>
        </section>

        <section className="cartao">
          <small>CONTA</small>
          {usuario ? (
            <>
              <div className="lin"><span>E-mail</span><span className="quebra">{usuario.email}</span></div>
              <div className="lin"><span>Sincronizado</span><span>{erro ? 'com problema' : sincronizado ? `às ${new Date(sincronizado).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'aguardando…'}</span></div>
              {usuario && (
                <div className="lin"><span>Google Agenda</span>
                  <button className="leve" disabled={!agenda.temChave} onClick={agenda.ligada ? agenda.desconectar : agenda.conectar}>{!agenda.temChave ? 'Falta a chave' : agenda.ligada ? 'Desconectar' : 'Conectar'}</button>
                </div>
              )}
              {usuario && agenda.escondidos > 0 && <div className="lin"><span>Ocultos da agenda · {agenda.escondidos}</span><button className="leve" onClick={agenda.mostrarTudo}>Mostrar todos</button></div>}
              {agenda.aviso && <p role="status">{agenda.aviso}</p>}
              {/* scope local: sair daqui não derruba a sessão do Wallet */}
              <div className="lin"><span>Sessão neste navegador</span><button className="leve" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sair</button></div>
            </>
          ) : <p className="apagado">Sem login neste navegador.</p>}
          {!janela && <p role="status">{aviso}</p>}
        </section>
      </div>

      <section className="breve">
        <small>EM BREVE</small>
        {BREVE.map(x => <span key={x}>{x}</span>)}
      </section>

      {janela === 'editar' && (
        <Janela titulo="Editar perfil" fechar={() => setJanela(null)}>
          <form className="editar" onSubmit={editar}>
            <label>Sua foto<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => { const [f] = e.target.files; if (f) foto.trocar(f); e.target.value = '' }} /></label>
            {foto.minha && <button type="button" className="leve" onClick={foto.tirar}>Tirar a foto do Stash</button>}
            {foto.aviso && <p role="status">{foto.aviso}</p>}
            <label>Como quer ser chamado<input name="nome" maxLength={40} autoComplete="off" defaultValue={nome} /></label>
            <label>Uma frase sua<input name="frase" maxLength={80} autoComplete="off" placeholder="Guardar para lembrar…" defaultValue={dados.stash_frase} /></label>
            {aviso && <p role="alert">{aviso}</p>}
            <button className="item claro">Salvar</button>
          </form>
        </Janela>
      )}

      {janela === 'cores' && (
        <Janela titulo="Cores das áreas" fechar={() => setJanela(null)}>
          {aviso && <p role="status">{aviso}</p>}
          {areas.map((a, k) => (
            <div className="lin" key={a} role="group" aria-label={a}><span>{a}</span>
              <span className="linha">{CORES_AREA.map(([cor, n]) => <button key={cor} className="amostra" style={{ background: cor }} aria-label={`${n} para ${a}`} aria-pressed={corDaArea(a, k, dados.stash_cores) === cor} onClick={() => salvar({ stash_cores: { ...dados.stash_cores, [a]: cor } })} />)}</span>
            </div>
          ))}
        </Janela>
      )}

      {janela === 'tranca' && (
        <Janela titulo="Desligar a senha do cofre" fechar={() => setJanela(null)}>
          <p className="apagado">Neste aparelho, quem estiver com o Stash aberto vai ver seus documentos. Dá para ligar de novo quando quiser.</p>
          <PedirSenha acao="Desligar a senha" abrir={() => { mudarTranca(true); setJanela(null) }} />
        </Janela>
      )}

      {janela === 'arquivados' && (
        <Janela titulo="Arquivados" fechar={() => setJanela(null)}>
          {!arquivados.length && <p className="apagado">Nada arquivado. O que você arquivar na Mente aparece aqui.</p>}
          {[...arquivados].sort((a, b) => b.mudou - a.mudou).map(i => (
            <div className="arquivo" key={i.id}>
              <span><b>{i.texto}</b><small className="apagado">{i.area} · guardado em {new Date(i.criado).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</small></span>
              <button className="leve" onClick={() => restaurar(i)}>Restaurar</button>
              <button className="leve" onClick={() => apagar(i)}>Excluir</button>
            </div>
          ))}
        </Janela>
      )}
    </main>
  )
}

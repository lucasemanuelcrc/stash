import { startTransition, useEffect, useMemo, useState, ViewTransition } from 'react'
import { useMemoria } from './memoria.js'
import { entender, PALPITES, aprender, compartilhado, limpar, quando } from './entender.js'
import Hoje from './Hoje.jsx'
import Mente from './Mente.jsx'
import Cofre from './Cofre.jsx'
import Financas from './Financas.jsx'
import Ajustes from './Ajustes.jsx'
import { supabase } from './supabase.js'
import { excluido, recuperarCopia } from './juntar.js'
import { confirmar } from './confirmar.js'
import { useFinancas } from './useFinancas.js'
import { useAgenda } from './useAgenda.js'
import { paraMente } from './agenda.js'
import Barra from './Barra.jsx'
import Sei from './Sei.jsx'
import { analisar, perguntaDoDia, relacionados } from './assuntos.js'
import { hoje, pastasDoCofre } from './contas.js'
import Icone from './Icone.jsx'
import { useVoltar } from './voltar.js'
import Recebido from './Recebido.jsx'
import { lerRecebidos } from './recebido.js'

const TELAS = [['hoje', 'casa', 'Hoje'], ['mente', 'mente', 'Mente'], ['cofre', 'cofre', 'Cofre'], ['financas', 'financas', 'Finanças'], ['ajustes', 'perfil', 'Perfil e configurações']]

export default function App() {
  const [db, setDb, erro, sincronizado] = useMemoria()
  // preferências deste navegador
  const [inicio, setInicio] = useState(() => TELAS.find(t => t[0] === localStorage.getItem('stash-inicio'))?.[0] ?? 'hoje')
  const [padrao, setPadrao] = useState(() => localStorage.getItem('stash-area') ?? '')
  const mudarInicio = v => { localStorage.setItem('stash-inicio', v); setInicio(v) }
  const mudarPadrao = v => { localStorage.setItem('stash-area', v); setPadrao(v) }
  const [tela, setTela] = useState(inicio)
  const [recebido, setRecebido] = useState(() => compartilhado(location.search))
  const [barra, setBarra] = useState(!!recebido) // compartilhado de outro app: já abre para guardar
  useEffect(() => {
    if (location.search) history.replaceState(null, '', location.pathname)
  }, [])
  // arquivos vindos do "Compartilhar" do Android, esperando o destino
  const [anexos, setAnexos] = useState([])
  useEffect(() => { lerRecebidos().then(setAnexos).catch(() => {}) }, [])
  const [foco, setFoco] = useState(null)
  // a tranca do cofre é desligada só neste navegador, e só para a conta que desligou
  const [livre, setLivre] = useState(() => localStorage.getItem('stash-cofre-livre'))
  const mudarTranca = semSenha => {
    const v = semSenha ? usuario.id : ''
    localStorage.setItem('stash-cofre-livre', v)
    setLivre(v)
  }
  const [usuario, setUsuario] = useState(null)
  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_, s) => setUsuario(s?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  const semSenha = !!usuario && livre === usuario.id
  const agenda = useAgenda(usuario)
  // só mudança dentro de startTransition anima
  const ir = id => startTransition(() => setTela(id))
  useVoltar(tela !== inicio, () => ir(inicio)) // o voltar do aparelho leva à tela inicial

  // Arquivar e Feito agem na hora, com 10 s para desfazer
  const [volta, setVolta] = useState(null)
  useEffect(() => {
    if (!volta) return
    const relogio = setTimeout(() => setVolta(null), 10000)
    return () => clearTimeout(relogio)
  }, [volta])

  const financas = useFinancas(barra || tela === 'sei' ? 'hoje' : tela) // a barra responde sobre contas
  const [oculto, setOculto] = useState(() => localStorage.getItem('stash-oculto') === '1')
  const alternar = () => {
    localStorage.setItem('stash-oculto', oculto ? '0' : '1')
    setOculto(!oculto)
  }

  useEffect(() => {
    const tecla = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setBarra(aberta => !aberta)
      }
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [])

  // mesma lista enquanto os itens não mudam, para a Mente não remontar o mapa à toa
  const ativos = useMemo(() => db.itens.filter(i => !i.arquivado && !i.tipo), [db.itens])
  const arquivados = db.itens.filter(i => i.arquivado && !i.apagado && !i.tipo)
  // o que o Stash sabe: respostas guardadas como itens à parte (tipo "ficha"), sincronizados como os outros
  const fichas = db.itens.filter(i => i.tipo === 'ficha' && !i.apagado)
  const assuntos = analisar({ itens: ativos, fichas, financas: financas.dados, kmAntigo: db.km, hojeISO: hoje() })
  const mudar = (id, campos) => setDb(d => ({ ...d, itens: d.itens.map(i => (i.id === id ? { ...i, ...campos, mudou: Date.now() } : i)) }))

  const comVolta = (aviso, id, campos, antes) => {
    mudar(id, campos)
    setVolta({ aviso, id, antes })
  }
  const arquivar = item => comVolta('Arquivado.', item.id, { arquivado: true }, { arquivado: false })
  const concluirData = item => comVolta('Data marcada como feita.', item.id, { prazo: null, fim: null }, { prazo: item.prazo, fim: item.fim })

  async function responder(assunto, campo, dados) {
    const antes = fichas.filter(f => f.assunto === assunto.id && f.campo === campo.id).at(-1)
    const dito = dados.valor ?? (dados.nao ? 'não tenho' : 'depois')
    // nasce arquivada e com texto legível: uma versão antiga do app não a mostra na Mente
    const ficha = { tipo: 'ficha', assunto: assunto.id, campo: campo.id, valor: null, nao: false, adiado: null, arquivado: true, area: assunto.nome, texto: `${campo.rotulo}: ${dito}`, ...dados }
    // cada km informado fica com a data, para prever a troca de óleo
    if (campo.id === 'km' && dados.valor && !dados.adiado) {
      let leituras = antes?.historico ?? (antes?.valor && !antes.adiado ? [{ valor: antes.valor, em: antes.mudou }] : [])
      const anterior = leituras.at(-1)?.valor
      if (dados.valor < anterior) {
        if (!(await confirmar('Km menor que o anterior', `Antes eram ${anterior.toLocaleString('pt-BR')} km. Guardar mesmo assim recomeça o cálculo do seu ritmo.`, 'Guardar', '<path d="M12 8v5M12 16h.01M12 3 2.5 20h19z"/>'))) return
        leituras = []
      }
      ficha.historico = [...leituras, { valor: dados.valor, em: Date.now() }].slice(-30)
    }
    if (antes) return mudar(antes.id, ficha)
    const agora = Date.now()
    setDb(d => ({ ...d, itens: [...d.itens, { id: crypto.randomUUID(), criado: agora, mudou: agora, ...ficha }] }))
  }

  // qual comprovante do Cofre pagou qual conta do Wallet: itens à parte, como as fichas
  const recibos = db.itens.filter(i => i.tipo === 'recibo' && !i.apagado)
  const porConta = Object.fromEntries(recibos.map(r => [r.conta, r.doc]))
  // validade de documento: mesmo esquema, um item à parte por documento
  const validades = db.itens.filter(i => i.tipo === 'validade' && !i.apagado)
  const desligar = doc => [...recibos, ...validades].filter(r => r.doc === doc).forEach(excluir)
  function validar(doc, ate) {
    const antes = validades.find(v => v.doc === doc.id)
    if (!ate) return antes && excluir(antes)
    const campos = { ate, texto: `Validade: ${doc.titulo}` }
    if (antes) return mudar(antes.id, campos)
    const agora = Date.now()
    setDb(d => ({ ...d, itens: [...d.itens, { id: crypto.randomUUID(), criado: agora, mudou: agora, tipo: 'validade', doc: doc.id, arquivado: true, area: 'Cofre', ...campos }] }))
  }
  const recuperar = copia => setDb(d => ({ ...d, ...recuperarCopia(d, copia) }))
  function ligar(conta, doc, nome) {
    const antes = recibos.find(r => r.conta === conta)
    if (antes) return mudar(antes.id, { doc })
    const agora = Date.now()
    setDb(d => ({ ...d, itens: [...d.itens, { id: crypto.randomUUID(), criado: agora, mudou: agora, tipo: 'recibo', conta, doc, arquivado: true, area: 'Finanças', texto: `Comprovante: ${nome}` }] }))
  }

  const restaurar = item => mudar(item.id, { arquivado: false })
  const excluir = item => {
    setVolta(null) // um Desfazer pendente traria de volta um item vazio
    setDb(d => ({ ...d, itens: d.itens.map(i => (i.id === item.id ? excluido(i) : i)) }))
  }

  function guardar(texto, area, palpite, ensinar, semData) {
    const q = semData ? null : quando(texto)
    const item = { id: crypto.randomUUID(), texto: limpar(texto), original: texto, area, criado: Date.now(), prazo: q?.inicio ?? null, fim: q?.fim ?? null, forca: 0 }
    setDb(d => ({
      ...d,
      itens: [...d.itens, item],
      aprendido: ensinar ? aprender(d.aprendido, texto, area, palpite) : d.aprendido,
    }))
    return item.id
  }

  const verNaMente = id => {
    setFoco(id)
    ir('mente')
    setBarra(false)
  }

  return (
    <>
      <div className="luz um" />
      <div className="luz dois" />
      <span className="marca serif">stash<i aria-hidden="true" /></span>
      {erro && <p className="alerta" role="alert">{erro}</p>}

      {/* as telas são vizinhas, sem hierarquia: esmaecem, sem deslizar para os lados */}
      <ViewTransition key={tela} enter="entra" exit="sai" default="none">
      {tela === 'hoje' && <Hoje validades={validades} agenda={agenda} semSenha={semSenha} nome={usuario?.user_metadata.stash_nome} financas={financas.dados} oculto={oculto} ativos={ativos} assuntos={assuntos} pergunta={perguntaDoDia(assuntos, fichas)} responder={responder} concluirData={concluirData} ir={ir} abrirBarra={() => setBarra(true)} verNaMente={verNaMente} />}
      {tela === 'mente' && <Mente ocultar={agenda.ocultar} daAgenda={paraMente(agenda.itens ?? [], Date.now(), t => entender(t, db.aprendido).area)} cores={usuario?.user_metadata.stash_tema} itens={ativos} foco={foco} setFoco={setFoco} mudar={mudar} arquivar={arquivar} excluir={excluir} ligados={i => relacionados(i, ativos)} />}
      {tela === 'sei' && <Sei assuntos={assuntos} responder={responder} esquecer={excluir} arquivar={arquivar} verNaMente={verNaMente} />}
      {tela === 'cofre' && <Cofre semSenha={semSenha} minhasPastas={usuario?.user_metadata.stash_pastas} pastasOcultas={usuario?.user_metadata.stash_pastas_ocultas} porConta={porConta} desligar={desligar} validades={validades} validar={validar} />}
      {tela === 'financas' && <Financas financas={financas} oculto={oculto} alternar={alternar} porConta={porConta} ligar={ligar} desligar={desligar} semSenha={semSenha} />}
      {tela === 'ajustes' && (
        <Ajustes
          agenda={agenda} semSenha={semSenha} mudarTranca={mudarTranca} usuario={usuario} itens={db.itens.filter(i => !i.tipo)} abrirSei={() => ir('sei')} arquivados={arquivados} restaurar={restaurar} excluir={excluir}
          areas={[...new Set([...ativos.map(i => i.area), ...Object.keys(PALPITES)])]}
          oculto={oculto} alternar={alternar} telas={TELAS} inicio={inicio} mudarInicio={mudarInicio}
          padrao={padrao} mudarPadrao={mudarPadrao} sincronizado={sincronizado} erro={erro}
          recuperar={recuperar} atual={db}
          copia={() => ({ itens: db.itens.filter(i => !i.apagado), aprendido: db.aprendido, km: db.km })}
        />
      )}
      </ViewTransition>

      {supabase && anexos.length > 0 && <Recebido arquivos={anexos} pastas={pastasDoCofre(usuario?.user_metadata.stash_pastas, [], usuario?.user_metadata.stash_pastas_ocultas)} desligar={desligar} pronto={() => setAnexos([])} />}

      <div role="status">
        {volta && (
          <div className="volta painel">
            {volta.aviso}
            <button className="leve" onClick={() => { mudar(volta.id, volta.antes); setVolta(null) }}>Desfazer</button>
          </div>
        )}
      </div>

      <div className="base">
        <button className="chamar painel" onClick={() => setBarra(true)}>
          <span>Guarde ou busque…</span>
          <kbd>Ctrl K</kbd>
        </button>
        <nav className="dock painel" aria-label="Telas">
          {TELAS.map(([id, icone, nome]) => (
            <button key={id} className={'ponto' + (tela === id ? ' claro' : '')} aria-label={nome} aria-current={tela === id ? 'page' : undefined} data-dica={nome} onClick={() => { setFoco(null); ir(id) }}>
              <Icone nome={icone} />
            </button>
          ))}
        </nav>
      </div>

      {barra && <Barra inicial={recebido} padrao={padrao} db={db} ativos={ativos} guardar={guardar} fechar={() => { setBarra(false); setRecebido('') }} verNaMente={verNaMente} agenda={agenda.itens ?? []} criarEvento={agenda.ligada ? agenda.criar : null} assuntos={assuntos} verDados={() => { setBarra(false); ir('sei') }} />}
    </>
  )
}

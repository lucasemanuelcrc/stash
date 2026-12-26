// Arquivos do Cofre e comprovantes das Finanças: a mesma tabela e a mesma pasta privada.
import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { hoje, lerValor, nomeDoDocumento, problemaNoDocumento, tipoDoArquivo } from './contas.js'
import { reduzir } from './foto.js'
import { confirmar } from './confirmar.js'

const PASTA = 'stash-cofre'
const ok = ({ data, error }) => {
  if (error) throw error
  return data
}

// zip e rar guardam a extensão no nome, para o arquivo baixado abrir
const comExtensao = (titulo, original) => {
  const fim = original.match(/\.(zip|rar)$/i)?.[0].toLowerCase()
  return fim && !titulo.toLowerCase().endsWith(fim) ? titulo + fim : titulo
}

export function useDocs(desligar) {
  const [docs, setDocs] = useState(null)
  const [erro, setErro] = useState('')

  async function carregar() {
    // shortcut: a API devolve até 1000 registros; paginar quando chegar perto disso.
    try {
      setDocs(ok(await supabase.from('stash_docs').select('*').order('data', { ascending: false })))
    } catch {
      setErro('Não consegui abrir os arquivos. Verifique a conexão.')
    }
  }
  useEffect(() => { if (supabase) carregar() }, [])

  // confere todos antes de enviar o primeiro; devolve os ids guardados
  async function guardar(escolhidos, { nome, pasta, tipo, valor, data }) {
    // o envio usa o tipo que está no próprio arquivo, então o compactado é refeito com o tipo certo
    const arquivos = (await Promise.all(escolhidos.map(reduzir))).map(a => (tipoDoArquivo(a) === a.type ? a : new File([a], a.name, { type: tipoDoArquivo(a) })))
    for (const a of arquivos) {
      const problema = problemaNoDocumento(valor, a)
      if (problema) throw Object.assign(new Error(problema[1]), { aviso: problema[1] })
    }
    const { user } = ok(await supabase.auth.getSession()).session
    const ids = []
    try {
      for (const [i, arquivo] of arquivos.entries()) {
        const id = crypto.randomUUID()
        const caminho = `${user.id}/${id}`
        ok(await supabase.storage.from(PASTA).upload(caminho, arquivo, { contentType: arquivo.type }))
        const { error } = await supabase.from('stash_docs').insert({ id, titulo: comExtensao(nomeDoDocumento(nome, escolhidos[i].name, i, arquivos.length), escolhidos[i].name), tipo, area: pasta, data: data || hoje(), valor_cents: valor ? lerValor(valor) : null, caminho })
        if (error) {
          await supabase.storage.from(PASTA).remove([caminho]) // não deixa arquivo solto
          throw error
        }
        ids.push(id)
      }
    } catch {
      await carregar()
      const aviso = ids.length ? `Guardei ${ids.length} de ${arquivos.length}. Envie de novo só os que faltaram.` : 'Não consegui guardar agora. Verifique a conexão e tente de novo.'
      throw Object.assign(new Error(aviso), { aviso })
    }
    await carregar()
    return ids
  }

  async function abrir(doc, baixar) {
    setErro('')
    const aba = window.open('', '_blank') // abre já no clique, para o navegador não bloquear
    try {
      const { signedUrl } = ok(await supabase.storage.from(PASTA).createSignedUrl(doc.caminho, 60, baixar ? { download: doc.titulo } : undefined))
      aba.opener = null
      aba.location = signedUrl
    } catch {
      aba?.close()
      setErro('Não consegui abrir o arquivo.')
    }
  }

  async function apagar(doc) {
    if (!(await confirmar('Apagar arquivo?', `“${doc.titulo}” e o arquivo serão apagados. Não dá para desfazer.`, 'Apagar'))) return
    setErro('')
    try {
      ok(await supabase.storage.from(PASTA).remove([doc.caminho]))
      ok(await supabase.from('stash_docs').delete().eq('id', doc.id))
      desligar(doc.id)
      await carregar()
    } catch {
      setErro('Não consegui apagar. Tente de novo.')
    }
  }

  return { docs, erro, guardar, abrir, apagar }
}

// o tipo de cada arquivo (e a miniatura das fotos), para a grade do Cofre
export function useMiniaturas(docs) {
  const [mapa, setMapa] = useState({})
  useEffect(() => {
    if (!docs?.length) return
    let saiu = false
    ;(async () => {
      const { user } = ok(await supabase.auth.getSession()).session
      // shortcut: até 1000 arquivos, e a miniatura é a própria foto; gerar versões pequenas se ficar lento.
      const tipos = new Map(ok(await supabase.storage.from(PASTA).list(user.id, { limit: 1000 })).map(f => [`${user.id}/${f.name}`, f.metadata?.mimetype]))
      const fotos = docs.map(d => d.caminho).filter(c => tipos.get(c)?.startsWith('image/'))
      const links = fotos.length ? ok(await supabase.storage.from(PASTA).createSignedUrls(fotos, 600)) : []
      const urls = new Map(links.map(l => [l.path, l.signedUrl]))
      if (!saiu) setMapa(Object.fromEntries(docs.map(d => [d.id, { url: urls.get(d.caminho), rotulo: { 'application/pdf': 'PDF', 'application/zip': 'ZIP', 'application/vnd.rar': 'RAR' }[tipos.get(d.caminho)] ?? 'FOTO' }])))
    })().catch(() => {}) // sem miniatura, fica o desenho de folha
    return () => { saiu = true }
  }, [docs])
  return mapa
}

// formulário de guardar: no Cofre pede pasta e aceita vários; nas Finanças pede valor e data
export function Guardar({ pastas, pasta, nome = '', valor, data, comprovante, iniciais, enviar }) {
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const arquivo = useRef(null)
  const camera = useRef(null)

  // foto tirada ou arquivo compartilhado entram no mesmo campo de arquivo do formulário
  function colocar(arquivos) {
    const caixa = new DataTransfer()
    for (const a of arquivos) caixa.items.add(a)
    arquivo.current.files = caixa.files
  }
  useEffect(() => { if (iniciais) colocar(iniciais) }, [iniciais])
  function fotografada(e) {
    const [foto] = e.target.files
    if (!foto) return
    colocar([foto])
    e.target.value = ''
    setErro('')
  }

  async function guardar(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setOcupado(true)
    setErro('')
    try {
      await enviar([...arquivo.current.files], { nome: f.get('nome'), pasta: f.get('pasta') ?? pasta, valor: (f.get('valor') ?? '').trim(), data: f.get('data') })
    } catch (falha) {
      setErro(falha.aviso ?? 'Não consegui guardar agora. Verifique a conexão e tente de novo.')
      setOcupado(false)
    }
  }

  return (
    <form className="editar" onSubmit={guardar}>
      <label>{comprovante ? 'Arquivo' : 'Arquivos'}<input ref={arquivo} type="file" required multiple={!comprovante} accept={'application/pdf,image/jpeg,image/png,image/webp' + (comprovante ? '' : ',.zip,.rar')} /></label>
      <button type="button" className="leve so-celular" onClick={() => camera.current.click()}>Fotografar</button>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={fotografada} />
      <label>Nome (opcional)<input name="nome" maxLength={120} defaultValue={nome} placeholder={comprovante ? 'Pix da oficina' : 'Se vazio, usa o nome do arquivo'} /></label>
      {pastas && <label>Pasta<select name="pasta" defaultValue={pasta}>{pastas.map(p => <option key={p}>{p}</option>)}</select></label>}
      {comprovante && (
        <>
          <label>Valor (opcional)<input name="valor" inputMode="decimal" defaultValue={valor} placeholder="120,00" /></label>
          <label>Data<input name="data" type="date" required defaultValue={data ?? hoje()} /></label>
        </>
      )}
      {erro && <p role="alert">{erro}</p>}
      <button className="item claro" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button>
    </form>
  )
}

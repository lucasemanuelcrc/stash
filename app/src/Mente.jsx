import { useEffect, useRef, useState } from 'react'
import { PALPITES, link, porExtenso } from './entender.js'
import { corDaArea } from './cores.js'
import { escolher } from './mente.js'
import { confirmar } from './confirmar.js'

const VELHA = 14 * 864e5

// Mantém posição e velocidade de quem já existia; só os novos nascem no centro.
function montar(antes, visao, todos, cores) {
  const velhos = new Map(antes.nos.map(n => [n.chave, n]))
  const nos = []
  const elos = []
  const criar = (chave, dados) => {
    const n = { x: (Math.random() - 0.5) * 90, y: (Math.random() - 0.5) * 90, vx: 0, vy: 0, fase: Math.random() * 9, nasce: 0, ...velhos.get(chave), fixo: false, abre: null, numero: null, ...dados, chave }
    nos.push(n)
    return n
  }
  // as áreas saem de todos, para a cor não mudar quando só uma está na tela
  const areas = [...new Set(todos.map(i => i.area))]
  const aberta = visao.modo === 'area'
  const eu = criar('eu', { titulo: 'Você', r: 42, cor: '#f4f5f7', eu: true, ...(!aberta && { fixo: true, x: 0, y: 0 }) })
  areas.forEach((area, k) => {
    if (aberta && area !== visao.area) return
    const cor = corDaArea(area, k, cores)
    const quantos = todos.filter(i => i.area === area).length
    const centro = criar('a:' + area, {
      titulo: area, cor, r: 20 + Math.min(20, quantos * (visao.modo === 'tudo' ? 3 : 0.7)),
      ...(visao.modo === 'areas' && { abre: area, numero: quantos }),
      ...(aberta && { fixo: true, x: 0, y: 0, r: 44 }),
    })
    elos.push({ a: eu, b: centro, l: aberta ? 300 : 210 })
    for (const i of visao.itens.filter(i => i.area === area)) {
      const m = criar('i:' + i.id, { titulo: i.texto, id: i.id, google: i.google, cor, r: 9 + i.forca * 4, velha: Date.now() - (i.alimentado ?? i.criado) > VELHA })
      elos.push({ a: centro, b: m, l: aberta ? 170 : 110 })
    }
    if (visao.resto.length) elos.push({ a: centro, b: criar('mais', { titulo: 'ver os outros', numero: '+' + visao.resto.length, mais: true, cor: '#3a3f55', r: 24 }), l: 170 })
  })
  return { nos, elos, recentrar: antes.modo !== visao.modo || antes.area !== visao.area, modo: visao.modo, area: visao.area }
}

const apagar = async (i, excluir, depois) => {
  if (!(await confirmar('Excluir de vez?', `“${i.texto.slice(0, 120)}” será apagado. Não dá para desfazer.`, 'Excluir'))) return
  excluir(i)
  depois()
}

export default function Mente({ itens, foco, setFoco, mudar, arquivar, excluir, ligados, cores, daAgenda, ocultar }) {
  const tela = useRef(null)
  const grafo = useRef({ nos: [], elos: [] })
  const focoRef = useRef(foco)
  focoRef.current = foco
  // os do Google entram depois, para não mudar as cores das áreas que já existem
  const todos = [...itens, ...daAgenda]
  const item = todos.find(i => i.id === foco)
  const versaoAgenda = daAgenda.map(i => i.id + i.area + i.texto).join()
  const [aberta, setAberta] = useState(null)
  const [vendoResto, setVendoResto] = useState(false)
  const [editando, setEditando] = useState(null) // id do pensamento em edição
  const visao = escolher(todos, item?.area ?? aberta, foco)
  const versaoVisao = [visao.modo, visao.area, visao.resto.length, ...visao.itens.map(i => i.id)].join()
  const voltar = () => { setVendoResto(false); setAberta(null); setFoco(null) }

  // quem chega por busca ou pelo Hoje continua na área do pensamento depois de fechar o cartão
  useEffect(() => {
    setEditando(null)
    if (item) { setAberta(item.area); setVendoResto(false) }
  }, [foco])

  useEffect(() => {
    grafo.current = montar(grafo.current, visao, todos, cores)
  }, [itens, cores, versaoAgenda, versaoVisao])

  useEffect(() => {
    const cv = tela.current
    const g = cv.getContext('2d')
    const calmo = matchMedia('(prefers-reduced-motion: reduce)')
    const cam = { x: 0, y: 0 }
    const arrasto = { x: 0, y: 0 }
    let W, H, zoom, base, quadro, pego = null, ultimo = null, andou = 0, pinca = 0
    const dedos = new Map()
    const abertura = () => { const [a, b] = [...dedos.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1 }
    const ampliar = fator => { zoom = Math.max(0.35, Math.min(2.5, zoom * fator)) }

    const medir = () => {
      const d = devicePixelRatio || 1
      W = cv.clientWidth
      H = cv.clientHeight
      cv.width = W * d
      cv.height = H * d
      g.setTransform(d, 0, 0, d, 0, 0)
      zoom = base = Math.max(W < 700 ? 0.5 : 0.6, Math.min(1.2, Math.min(W / 900, H / 760)))
    }
    const naTela = n => ({ x: (n.x - cam.x) * zoom + W / 2, y: (n.y - cam.y) * zoom + H / 2 })
    const achar = (x, y) => grafo.current.nos.find(n => {
      const p = naTela(n)
      return Math.hypot(p.x - x, p.y - y) < Math.max(24, n.r * zoom + 10)
    })

    cv.onpointerdown = e => {
      cv.setPointerCapture(e.pointerId)
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (dedos.size === 2) { // dois dedos: aproximar, sem arrastar nem abrir nada
        pinca = abertura()
        pego = ultimo = null
        return
      }
      ultimo = { x: e.clientX, y: e.clientY }
      andou = 0
      pego = achar(e.offsetX, e.offsetY)
    }
    cv.onpointermove = e => {
      if (dedos.has(e.pointerId)) dedos.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (dedos.size > 1) {
        const agora = abertura()
        ampliar(agora / pinca)
        pinca = agora
        return
      }
      if (!ultimo) return void (cv.style.cursor = achar(e.offsetX, e.offsetY) ? 'pointer' : 'grab')
      const dx = e.clientX - ultimo.x
      const dy = e.clientY - ultimo.y
      ultimo = { x: e.clientX, y: e.clientY }
      andou += Math.abs(dx) + Math.abs(dy)
      if (pego && !pego.fixo) {
        pego.x += dx / zoom
        pego.y += dy / zoom
      } else {
        arrasto.x -= dx / zoom
        arrasto.y -= dy / zoom
      }
    }
    cv.onpointerup = e => {
      dedos.delete(e.pointerId)
      if (ultimo && andou < 8) {
        setFoco(pego?.id ?? null)
        setVendoResto(!!pego?.mais)
        if (pego?.abre) setAberta(pego.abre)
        if (pego?.eu && grafo.current.modo === 'area') setAberta(null)
      }
      pego = ultimo = null
    }
    cv.onpointercancel = e => {
      dedos.delete(e.pointerId)
      pego = ultimo = null
    }
    const roda = e => {
      e.preventDefault()
      ampliar(e.deltaY < 0 ? 1.1 : 0.9)
    }
    cv.addEventListener('wheel', roda, { passive: false })

    const desenhar = ms => {
      const t = calmo.matches ? 0 : ms / 1000
      const { nos, elos } = grafo.current
      if (grafo.current.recentrar) { // mudou de vista: volta ao enquadramento inicial
        grafo.current.recentrar = false
        arrasto.x = arrasto.y = 0
        zoom = base
      }
      // cada par uma vez só: o empurrão em uma é o oposto do empurrão na outra
      for (let i = 0; i < nos.length; i++) {
        const a = nos[i]
        for (let j = i + 1; j < nos.length; j++) {
          const b = nos[j]
          const dx = a.x - b.x, dy = a.y - b.y, q = dx * dx + dy * dy || 1
          if (q < 50000) {
            const fx = (dx * 65) / q, fy = (dy * 65) / q
            a.vx += fx
            a.vy += fy
            b.vx -= fx
            b.vy -= fy
          }
        }
      }
      for (const { a, b, l } of elos) {
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = ((d - l) / d) * 0.005
        a.vx += dx * f
        a.vy += dy * f
        b.vx -= dx * f
        b.vy -= dy * f
      }
      // parada, a mente cabe na tela: fora do título, da barra de baixo e com o nome inteiro nas bordas
      const [lado, cima, baixo] = W < 700 ? [72, 120, 190] : [100, 90, 150]
      const dentro = (v, de, ate) => Math.max(de, Math.min(ate, v))
      for (const n of nos) {
        if (n.fixo || n === pego) {
          n.vx = n.vy = 0
          continue
        }
        n.vx *= 0.85
        n.vy *= 0.85
        n.x = dentro(n.x + n.vx, (lado - W / 2) / base, (W / 2 - lado) / base)
        n.y = dentro(n.y + n.vy, (cima - H / 2) / base, (H / 2 - baixo) / base)
      }
      const aberto = nos.find(n => n.id && n.id === focoRef.current)
      // o cartão do pensamento fica à direita no computador e embaixo no celular
      const alvo = !aberto ? arrasto : W < 700 ? { x: aberto.x, y: aberto.y + 150 / zoom } : { x: aberto.x + 180 / zoom, y: aberto.y }
      const passo = calmo.matches ? 1 : 0.07
      cam.x += (alvo.x - cam.x) * passo
      cam.y += (alvo.y - cam.y) * passo

      g.clearRect(0, 0, W, H)
      elos.forEach((e, k) => {
        const a = naTela(e.a), b = naTela(e.b)
        const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.18, my = (a.y + b.y) / 2 - (b.x - a.x) * 0.18
        g.globalAlpha = 0.4
        g.strokeStyle = e.b.cor
        g.lineWidth = 1.4
        g.setLineDash(e.b.velha ? [3, 7] : [])
        g.beginPath()
        g.moveTo(a.x, a.y)
        g.quadraticCurveTo(mx, my, b.x, b.y)
        g.stroke()
        g.setLineDash([])
        if (!calmo.matches) {
          const u = (t * 0.22 + k * 0.37) % 1, v = 1 - u
          g.globalAlpha = Math.sin(u * Math.PI)
          g.fillStyle = '#fff'
          g.beginPath()
          g.arc(v * v * a.x + 2 * v * u * mx + u * u * b.x, v * v * a.y + 2 * v * u * my + u * u * b.y, 2, 0, 7)
          g.fill()
        }
      })
      for (const n of nos) {
        const p = naTela(n)
        n.nasce += (1 - n.nasce) * (calmo.matches ? 1 : 0.04)
        const r = n.r * zoom * n.nasce * (n === aberto ? 1.3 : 1)
        g.globalAlpha = n.velha ? 0.35 + 0.2 * Math.sin(t * 2 + n.fase) : 1
        const brilho = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3 + 1)
        brilho.addColorStop(0, n.cor + '55')
        brilho.addColorStop(1, n.cor + '00')
        g.fillStyle = brilho
        g.beginPath()
        g.arc(p.x, p.y, r * 3 + 1, 0, 7)
        g.fill()
        g.fillStyle = n.cor
        g.beginPath()
        for (let i = 0; i <= 28; i++) {
          const a = (i / 28) * Math.PI * 2, k = r * (1 + 0.07 * Math.sin(a * 3 + t * 1.6 + n.fase))
          g[i ? 'lineTo' : 'moveTo'](p.x + Math.cos(a) * k, p.y + Math.sin(a) * k)
        }
        g.fill()
        if (n.google) { // vazado: veio da agenda, não é um pensamento guardado
          g.fillStyle = '#0b0c0e'
          g.beginPath()
          g.arc(p.x, p.y, r * 0.55, 0, 7)
          g.fill()
        }
        g.textAlign = 'center'
        if (n.numero) {
          g.fillStyle = n.mais ? '#f4f5f7' : '#0b0c0e'
          g.font = '600 15px Figtree, sans-serif'
          g.fillText(n.numero, p.x, p.y + 5)
        }
        g.fillStyle = n.eu ? '#0b0c0e' : '#f4f5f7'
        g.font = n.eu ? 'italic 300 20px Fraunces, Georgia, serif' : n.id || n.mais ? '500 13px Figtree, sans-serif' : '300 22px Fraunces, Georgia, serif'
        g.fillText(n.titulo.length > (W < 700 ? 18 : 24) ? n.titulo.slice(0, W < 700 ? 17 : 23) + '…' : n.titulo, p.x, n.eu ? p.y + 7 : p.y + r + 20)
      }
      g.globalAlpha = 1
      quadro = requestAnimationFrame(desenhar)
    }

    const observador = new ResizeObserver(medir)
    observador.observe(cv)
    medir()
    quadro = requestAnimationFrame(desenhar)
    return () => {
      cancelAnimationFrame(quadro)
      observador.disconnect()
      cv.removeEventListener('wheel', roda)
    }
  }, [setFoco])

  useEffect(() => {
    // Esc fecha uma coisa por vez: cartão, lista, área
    const tecla = e => {
      if (e.key !== 'Escape') return
      if (foco) setFoco(null)
      else if (vendoResto) setVendoResto(false)
      else setAberta(null)
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  }, [foco, vendoResto, setFoco])

  const areas = new Set(todos.map(i => i.area)).size
  const endereco = item && !item.google && link(item.original)

  return (
    <main className="mente">
      <canvas ref={tela} role="img" aria-label="Mapa dos seus pensamentos" />
      <header>
        <h1>{visao.modo === 'area' ? visao.area : 'Sua mente'}</h1>
        <span className="apagado">{visao.modo === 'area' ? `${visao.total} na área · mostrando ${visao.itens.length}` : todos.length ? `${areas} área(s) · ${itens.length} pensamento(s)${daAgenda.length ? ` · ${daAgenda.length} da agenda` : ''}` : 'Vazia por enquanto. Guarde algo pela barra de baixo.'}</span>
        {visao.modo === 'area' && <button className="leve" onClick={voltar}>← Todas as áreas</button>}
      </header>
      {/* caminho por teclado e leitor de tela: o canvas não é navegável */}
      <nav className="so-teclado" aria-label="Pensamentos">
        {todos.map(i => <button key={i.id} onClick={() => setFoco(i.id)}>{i.area}: {i.texto}</button>)}
      </nav>
      {vendoResto && !item && visao.resto.length > 0 && (
        <aside className="cartao-lateral painel" aria-live="polite">
          <small>{visao.area}</small>
          <h2>Os outros {visao.resto.length}</h2>
          <div className="resto">{visao.resto.map(i => <button key={i.id} className="leve" onClick={() => setFoco(i.id)}>{i.texto}</button>)}</div>
          <div className="linha"><button className="item sel" onClick={() => setVendoResto(false)}>Fechar</button></div>
        </aside>
      )}
      {item?.google && (
        <aside className="cartao-lateral painel" aria-live="polite">
          <small>{item.area} · Google Agenda</small>
          <h2>{item.texto}</h2>
          <p className="apagado">{porExtenso(item.prazo)}{item.hora && ` · ${new Date(item.prazo).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}</p>
          <p><a href={item.link} target="_blank" rel="noreferrer">Abrir no Google</a></p>
          <div className="linha">
            <button className="item sel" onClick={() => { ocultar(item); setFoco(null) }}>Ocultar</button>
            <button className="item sel" onClick={() => setFoco(null)}>Fechar</button>
          </div>
        </aside>
      )}
      {item && !item.google && editando === item.id && (
        <Editar key={item.id} item={item} areas={[...new Set([...itens.map(i => i.area), ...Object.keys(PALPITES)])]} cancelar={() => setEditando(null)} salvar={campos => { mudar(item.id, campos); setAberta(campos.area); setEditando(null) }} />
      )}
      {item && !item.google && editando !== item.id && (
        <aside className="cartao-lateral painel" aria-live="polite">
          <small>{item.area}</small>
          <h2>{item.texto}</h2>
          <p className="apagado">{item.prazo ? porExtenso(item.prazo, item.fim) : 'Sem data'}</p>
          <Datas key={item.id} item={item} mudar={mudar} />
          {ligados(item).length > 0 && (
            <div className="ligados">
              <span>Ligado a isto</span>
              {ligados(item).map(i => <button key={i.id} className="leve" onClick={() => setFoco(i.id)}>{i.texto}</button>)}
            </div>
          )}
          {endereco && <p><a href={endereco} target="_blank" rel="noreferrer">Abrir o link</a></p>}
          <div className="linha">
            <button className="item claro" disabled={item.forca >= 3} onClick={() => mudar(item.id, { forca: item.forca + 1, alimentado: Date.now() })}>Alimentar</button>
            <button className="item sel" onClick={() => setEditando(item.id)}>Editar</button>
            <button className="item sel" onClick={() => { arquivar(item); setFoco(null) }}>Arquivar</button>
            <button className="item sel" onClick={() => apagar(item, excluir, () => setFoco(null))}>Excluir</button>
            <button className="item sel" onClick={() => setFoco(null)}>Fechar</button>
          </div>
        </aside>
      )}
    </main>
  )
}

function Editar({ item, areas, salvar, cancelar }) {
  const [area, setArea] = useState(item.area)
  function enviar(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const texto = f.get('texto').trim()
    const destino = area === '' ? f.get('nova').trim() : area
    if (!texto || !destino) return
    // o link guardado só muda se o texto novo trouxer outro
    salvar({ texto, area: destino, original: link(texto) ? texto : item.original })
  }
  return (
    <aside className="cartao-lateral painel">
      <form className="editar" onSubmit={enviar}>
        <label>Pensamento<textarea name="texto" rows={4} required maxLength={3000} defaultValue={item.texto} autoFocus /></label>
        <label>Área<select value={area} onChange={e => setArea(e.target.value)}>
          {areas.map(a => <option key={a}>{a}</option>)}
          <option value="">Outra área…</option>
        </select></label>
        {area === '' && <label>Nome da área<input name="nova" required maxLength={40} /></label>}
        <div className="linha">
          <button className="item claro">Salvar</button>
          <button type="button" className="item sel" onClick={cancelar}>Cancelar</button>
        </div>
      </form>
    </aside>
  )
}

const paraCampo = t => (t ? new Date(t).toLocaleDateString('en-CA') : '')
// enquanto o ano está sendo digitado o campo passa por 0002, 0020...: só guarda data completa
const doCampo = v => (v >= '2000' ? new Date(`${v}T12:00`).getTime() : null)

function Datas({ item, mudar }) {
  const [limpezas, setLimpezas] = useState(0)
  const salvar = (prazo, fim) => mudar(item.id, { prazo, fim: fim > prazo ? fim : null })
  return (
    <div className="editar-data" key={limpezas}>
      <label>Data<input type="date" defaultValue={paraCampo(item.prazo)} onChange={e => { const t = doCampo(e.target.value); if (t) salvar(t, item.fim) }} /></label>
      {item.prazo && (
        <>
          <label>Até (opcional)<input type="date" min={paraCampo(item.prazo)} defaultValue={paraCampo(item.fim)} onChange={e => salvar(item.prazo, doCampo(e.target.value))} /></label>
          <button className="leve" onClick={() => { mudar(item.id, { prazo: null, fim: null }); setLimpezas(limpezas + 1) }}>Tirar data</button>
        </>
      )}
    </div>
  )
}

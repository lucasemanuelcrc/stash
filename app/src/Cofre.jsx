import { useState } from 'react'
import Icone from './Icone.jsx'

// shortcut: dados de exemplo e trava de demonstração; arquivos e trava real chegam com o Supabase.
const EXEMPLOS = [
  { mes: 'Dezembro', titulo: 'Pix da oficina', tipo: 'Pix', area: 'Moto', valor: 120 },
  { mes: 'Dezembro', titulo: 'Pix da internet', tipo: 'Pix', area: 'Casa', valor: 99.9 },
  { mes: 'Novembro', titulo: 'Curso de Python', tipo: 'Pix', area: 'Estudo', valor: 49 },
  { mes: 'Novembro', titulo: 'Nota do capacete', tipo: 'Documentos', area: 'Moto', valor: 320 },
]
const FILTROS = ['Tudo', 'Pix', 'Documentos', 'Moto', 'Casa']
const reais = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export default function Cofre() {
  const [aberto, setAberto] = useState(false)
  const [filtro, setFiltro] = useState('Tudo')

  if (!aberto) {
    return (
      <main className="trancado">
        <div className="anel"><Icone nome="cofre" /></div>
        <h1>Seu cofre está fechado</h1>
        <p className="apagado">Demonstração: ainda não há senha, digital nem arquivos de verdade.</p>
        <button className="item claro" onClick={() => setAberto(true)}>Abrir cofre</button>
      </main>
    )
  }

  const lista = EXEMPLOS.filter(e => filtro === 'Tudo' || e.tipo === filtro || e.area === filtro)
  return (
    <main className="cofre">
      <header>
        <h1>Cofre</h1>
        <span className="apagado">Comprovantes e documentos · dados de exemplo</span>
      </header>
      <div className="linha filtros" role="group" aria-label="Filtros">
        {FILTROS.map(f => <button key={f} className={'item ' + (f === filtro ? 'claro' : 'sel')} aria-pressed={f === filtro} onClick={() => setFiltro(f)}>{f}</button>)}
        <button className="item sel" onClick={() => setAberto(false)}>Trancar</button>
      </div>
      <div>
        {[...new Set(lista.map(e => e.mes))].map(mes => (
          <section key={mes}>
            <h3 className="apagado">{mes}</h3>
            {lista.filter(e => e.mes === mes).map(e => (
              <div className="recibo" key={e.titulo}>
                <span className="ponto"><Icone nome="cofre" /></span>
                <span><b className="serif">{e.titulo}</b><br /><small className="apagado">{e.area} · {e.tipo}</small></span>
                <b>{reais(e.valor)}</b>
              </div>
            ))}
          </section>
        ))}
      </div>
      <div className="total painel">
        <span className="apagado">Total na lista</span>
        <strong className="serif">{reais(lista.reduce((s, e) => s + e.valor, 0))}</strong>
        <span className="apagado">{lista.length} comprovante(s)</span>
      </div>
    </main>
  )
}

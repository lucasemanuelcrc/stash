// Comprovantes: as contas pagas (com ou sem arquivo) e os avulsos, por mês. O Wallet só é lido.
import { useState } from 'react'
import { comprovantes } from './contas.js'
import Janela from './Janela.jsx'
import { PedirSenha } from './Cofre.jsx'
import { Guardar, useDocs } from './Arquivos.jsx'

const nomeMes = mes => new Date(mes + '-15T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

export default function Comprovantes({ quitadas, porConta, ligar, desligar, semSenha, valor, diaMes }) {
  const { docs, erro, guardar, abrir, apagar } = useDocs(desligar)
  const [liberado, setLiberado] = useState(false) // sair da tela já tranca
  const [pedido, setPedido] = useState(null) // { doc, fazer: 'abrir' | 'apagar' } esperando a senha
  const [anexo, setAnexo] = useState(null) // conta a receber o arquivo; {} é um avulso

  const meses = comprovantes(quitadas, docs ?? [], porConta)
  const fazer = (doc, qual) => (semSenha || liberado ? (qual === 'abrir' ? abrir : apagar)(doc) : setPedido({ doc, fazer: qual }))

  async function enviar(arquivos, campos) {
    const [id] = await guardar(arquivos, { ...campos, nome: campos.nome || anexo.nome || '', pasta: 'Dinheiro', tipo: 'Pix' })
    if (anexo.chave) ligar(anexo.chave, id, `${anexo.nome} · ${anexo.data.slice(5, 7)}/${anexo.data.slice(0, 4)}`)
    setAnexo(null)
  }

  return (
    <>
      <button className="leve avulso" onClick={() => setAnexo({})}>+ Comprovante avulso</button>
      {erro && <p role="alert">{erro}</p>}
      {meses.map(([mes, linhas]) => (
        <section key={mes}>
          <p className="fin-linha mes"><span>{nomeMes(mes)}</span><b>{valor(linhas.reduce((s, l) => s + (l.doc ? l.cents ?? 0 : 0), 0))}</b></p>
          {linhas.map(l => (
            <p className="fin-linha" key={l.chave}>
              <span className="fin-nome">{l.nome}<small>{diaMes(l.data)}{l.cents !== null && ` · ${valor(l.cents)}`}</small></span>
              {l.doc ? (
                <span className="linha">
                  <button className="comprovante" onClick={() => fazer(l.doc, 'abrir')} aria-label={'Ver comprovante de ' + l.nome}>Ver</button>
                  <button className="comprovante" onClick={() => fazer(l.doc, 'apagar')} aria-label={'Apagar comprovante de ' + l.nome}>×</button>
                </span>
              ) : <button className="comprovante falta" onClick={() => setAnexo(l)} aria-label={'Anexar comprovante de ' + l.nome}>Anexar</button>}
            </p>
          ))}
        </section>
      ))}
      {docs && !meses.length && <p>Nenhum comprovante ainda.</p>}
      {anexo && (
        <Janela titulo={anexo.chave ? anexo.nome : 'Comprovante avulso'} fechar={() => setAnexo(null)}>
          <Guardar comprovante nome={anexo.nome} data={anexo.data} valor={anexo.cents ? (anexo.cents / 100).toFixed(2).replace('.', ',') : ''} enviar={enviar} />
        </Janela>
      )}
      {pedido && (
        <Janela titulo={pedido.doc.titulo} fechar={() => setPedido(null)}>
          {liberado
            ? <button className="item claro" onClick={() => { setPedido(null); fazer(pedido.doc, pedido.fazer) }}>{pedido.fazer === 'abrir' ? 'Abrir o arquivo' : 'Apagar o arquivo'}</button>
            : <PedirSenha acao="Liberar" abrir={() => setLiberado(true)} />}
        </Janela>
      )}
    </>
  )
}

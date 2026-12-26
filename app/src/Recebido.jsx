// Arquivo vindo do "Compartilhar": escolhe se é comprovante ou vai para o Cofre, e guarda.
import { useEffect, useState } from 'react'
import Janela from './Janela.jsx'
import { Guardar, useDocs } from './Arquivos.jsx'
import { limparRecebidos } from './recebido.js'

export default function Recebido({ arquivos, pastas, desligar, pronto }) {
  const { guardar } = useDocs(desligar)
  // comprovante é um arquivo só, em PDF ou imagem
  const podeComprovante = arquivos.length === 1 && /^(application\/pdf|image\/)/.test(arquivos[0].type)
  const [comprovante, setComprovante] = useState(podeComprovante)
  const [guardado, setGuardado] = useState('')

  const fechar = () => { limparRecebidos(); pronto() }
  async function enviar(escolhidos, campos) {
    await guardar(escolhidos, comprovante ? { ...campos, pasta: 'Dinheiro', tipo: 'Pix' } : { ...campos, tipo: 'Documentos' })
    await limparRecebidos()
    setGuardado(comprovante ? 'Guardado nos comprovantes, em Finanças.' : `Guardado no Cofre, em ${campos.pasta}.`)
  }

  return (
    <Janela titulo="Guardar arquivo" fechar={fechar}>
      {guardado ? (
        <div className="editar">
          <p role="status">{guardado}</p>
          <button className="item claro" onClick={fechar}>Pronto</button>
        </div>
      ) : (
        <>
          {podeComprovante && (
            <div className="linha destino" role="group" aria-label="Onde guardar">
              <button className={'item ' + (comprovante ? 'claro' : 'sel')} aria-pressed={comprovante} onClick={() => setComprovante(true)}>Comprovante</button>
              <button className={'item ' + (comprovante ? 'sel' : 'claro')} aria-pressed={!comprovante} onClick={() => setComprovante(false)}>Cofre</button>
            </div>
          )}
          <Guardar key={String(comprovante)} iniciais={arquivos} comprovante={comprovante} pastas={comprovante ? undefined : pastas} pasta={pastas[0]} enviar={enviar} />
        </>
      )}
    </Janela>
  )
}

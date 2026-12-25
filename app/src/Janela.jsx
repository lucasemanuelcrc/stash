import { useEffect, useRef } from 'react'

export default function Janela({ titulo, fechar, children }) {
  const caixa = useRef(null)
  useEffect(() => {
    if (!caixa.current.open) caixa.current.showModal()
  }, [])
  return (
    <dialog ref={caixa} className="comando janela painel" aria-label={titulo} onClose={fechar} onClick={e => e.target === caixa.current && fechar()}>
      <div className="entrada">
        <h2>{titulo}</h2>
        <button className="leve" onClick={fechar}>Fechar</button>
      </div>
      <div className="corpo" aria-live="polite">{children}</div>
    </dialog>
  )
}

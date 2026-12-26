import { useEffect, useRef } from 'react'

// Cada tela ou pasta aberta vale um passo no histórico: o voltar do Android fecha a última, em vez de sair do app.
export function criarVoltar(historico) {
  const pilha = []
  let marcado = false
  let recuando = false // um recuo pedido por nós ainda não chegou
  const aqui = () => historico.state?.nivel ?? 0

  // roda depois que todas as telas se ajustaram: trocar uma por outra não mexe no histórico
  function acertar() {
    marcado = false
    if (recuando) return
    for (let n = aqui(); n < pilha.length; n++) historico.pushState({ nivel: n + 1 }, '')
    if (aqui() > pilha.length) {
      recuando = true
      historico.go(pilha.length - aqui())
    }
  }
  const agendar = () => {
    if (marcado) return
    marcado = true
    queueMicrotask(acertar)
  }

  return {
    abrir(fechar) {
      pilha.push(fechar)
      agendar()
      return () => {
        const i = pilha.indexOf(fechar)
        if (i < 0) return // já saiu pelo voltar
        pilha.splice(i, 1)
        agendar()
      }
    },
    voltou() {
      if (recuando) recuando = false
      else while (pilha.length > aqui()) pilha.pop()()
      agendar()
    },
  }
}

let geral
function doNavegador() {
  if (!geral) {
    geral = criarVoltar(history)
    addEventListener('popstate', geral.voltou)
  }
  return geral
}

export function useVoltar(aberto, fechar) {
  const atual = useRef(fechar)
  useEffect(() => { atual.current = fechar })
  useEffect(() => {
    if (aberto) return doNavegador().abrir(() => atual.current())
  }, [aberto])
}

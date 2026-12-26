import { test } from 'node:test'
import assert from 'node:assert/strict'
import { criarVoltar } from './voltar.js'

// histórico de mentira: go() só avisa quando chamarmos chegar()
function falso() {
  const entradas = [null]
  let i = 0, pendente = null
  return {
    get state() { return entradas[i] },
    get posicao() { return i },
    pushState(s) { entradas.splice(++i, Infinity, s) },
    go(n) { pendente = n },
    chegar(v) { i += pendente; pendente = null; v.voltou() },
    usuarioVolta(v) { i--; v.voltou() },
  }
}
const esperar = () => new Promise(r => setTimeout(r))

test('o voltar fecha uma coisa por vez, da mais nova para a mais antiga', async () => {
  const h = falso(), v = criarVoltar(h), fechados = []
  v.abrir(() => fechados.push('cofre'))
  v.abrir(() => fechados.push('pasta'))
  await esperar()
  assert.equal(h.posicao, 2)
  h.usuarioVolta(v)
  h.usuarioVolta(v)
  assert.deepEqual(fechados, ['pasta', 'cofre'])
})

test('fechar pelo botão do app recua o histórico, e trocar de tela não mexe nele', async () => {
  const h = falso(), v = criarVoltar(h), fechados = []
  const sair = v.abrir(() => fechados.push('pasta'))
  await esperar()
  sair(); v.abrir(() => fechados.push('mente')) // saiu da pasta e abriu outra tela no mesmo instante
  await esperar()
  assert.equal(h.posicao, 1)
  h.usuarioVolta(v)
  assert.deepEqual(fechados, ['mente'])

  const fechar = v.abrir(() => fechados.push('moto'))
  await esperar()
  fechar()
  await esperar()
  h.chegar(v)
  assert.equal(h.posicao, 0)
  assert.deepEqual(fechados, ['mente']) // o recuo pedido pelo app não fecha mais nada
})

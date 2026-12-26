import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { lerRecebidos } from './recebido.js'

// roda o service worker de verdade, com um Cache de mentira
function montar() {
  const lojas = new Map()
  const caches = {
    has: async n => lojas.has(n),
    delete: async n => lojas.delete(n),
    open: async n => {
      const loja = lojas.get(n) ?? lojas.set(n, new Map()).get(n)
      return { put: async (k, r) => loja.set(k, r), keys: async () => [...loja.keys()], match: async k => loja.get(k).clone() }
    },
  }
  const ouvintes = {}
  const self = { addEventListener: (tipo, f) => (ouvintes[tipo] = f) }
  runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), { self, caches, URL, URLSearchParams, Response, fetch })
  const enviar = dados => new Promise(pronto => ouvintes.fetch({ request: new Request('https://stash.test/compartilhar', { method: 'POST', body: dados }), respondWith: pronto }))
  return { caches, enviar }
}

test('arquivo compartilhado fica guardado no aparelho e o app o recebe com nome e tipo', async () => {
  const { caches, enviar } = montar()
  const dados = new FormData()
  dados.append('arquivo', new File(['pix'], 'comprovante março.pdf', { type: 'application/pdf' }))
  const resposta = await enviar(dados)
  assert.equal(resposta.status, 303)
  assert.equal(resposta.headers.get('location'), 'https://stash.test/')
  const [arquivo] = await lerRecebidos(caches)
  assert.equal(arquivo.name, 'comprovante março.pdf')
  assert.equal(arquivo.type, 'application/pdf')
  assert.equal(await arquivo.text(), 'pix')
})

test('texto e link compartilhados continuam abrindo a barra', async () => {
  const { caches, enviar } = montar()
  const dados = new FormData()
  dados.append('texto', 'ver isso')
  dados.append('url', 'https://exemplo.com')
  const resposta = await enviar(dados)
  assert.equal(resposta.headers.get('location'), 'https://stash.test/?texto=ver+isso&url=https%3A%2F%2Fexemplo.com')
  assert.deepEqual(await lerRecebidos(caches), [])
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { medidas, reduzir } from './foto.js'

test('foto grande encolhe mantendo a proporção; pequena fica como está', () => {
  assert.deepEqual(medidas(4000, 3000), [2000, 1500])
  assert.deepEqual(medidas(3000, 4000), [1500, 2000])
  assert.deepEqual(medidas(1080, 1900), [1080, 1900])
})

test('o que não é imagem pesada passa sem mudança', async () => {
  const pdf = { type: 'application/pdf', size: 5e6 }
  const print = { type: 'image/png', size: 200e3 }
  assert.equal(await reduzir(pdf), pdf)
  assert.equal(await reduzir(print), print)
})

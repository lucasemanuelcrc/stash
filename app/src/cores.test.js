import { test } from 'node:test'
import assert from 'node:assert/strict'
import { corDaArea } from './cores.js'

test('cor da área: a escolhida, senão o rodízio; valor estranho é ignorado', () => {
  assert.equal(corDaArea('Moto', 0, { Moto: '#ff9fd6' }), '#ff9fd6')
  assert.equal(corDaArea('Moto', 5, undefined), '#ffc7ec')
  assert.equal(corDaArea('Moto', 0, { Moto: 'red' }), '#c9d4ff')
})

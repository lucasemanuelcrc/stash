import { test } from 'node:test'
import assert from 'node:assert/strict'
import { corDaArea } from './cores.js'

test('cor da área segue o tema em rodízio; sem tema ou com tema estranho, o do Stash', () => {
  assert.equal(corDaArea('Moto', 0, 'vivo'), '#ff6b6b')
  assert.equal(corDaArea('Moto', 5, 'vivo'), '#ff6b6b')
  assert.equal(corDaArea('Moto', 5, undefined), '#ffc7ec')
  assert.equal(corDaArea('Moto', 0, 'outro'), '#c9d4ff')
})

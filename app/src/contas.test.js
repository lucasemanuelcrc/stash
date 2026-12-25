import test from 'node:test'
import assert from 'node:assert/strict'
import { aPagar, comprometido, gastoDoMes, porCategoria, lerValor, problemaNoDocumento } from './contas.js'

const item = (o) => ({ kind: 'purchase', description: 'x', installment: 1, ...o })
const f = {
  cartoes: [{ id: 'c', name: 'Cartão', closing_day: 3, due_day: 10, archived_at: null }],
  faturas: [{ card_id: 'c', effective_due_on: '2026-12-10', total_cents: 5000, remaining_cents: 2000 }],
  lancamentos: [{ kind: 'expense', occurred_on: '2026-12-05', cents: -1000, category: 'Casa' }, { kind: 'payment', occurred_on: '2026-12-10', cents: -3000 }],
  compras: [{ id: 'p', category: 'Moto', canceled_at: null }, { id: 'q', category: 'Lazer', canceled_at: '2026-12-02' }],
  itensCartao: [
    item({ purchase_id: 'p', cents: 700, occurred_on: '2026-11-20', installment: 2 }),
    item({ purchase_id: 'q', cents: 400, occurred_on: '2026-12-01' }),
    item({ purchase_id: 'q', cents: -400, occurred_on: '2026-12-02', kind: 'refund', description: 'Cancelamento' }),
  ],
  fixos: [{ id: 'r', cents: 900, day: 20, card_id: null, paused_at: null }, { id: 's', cents: 100, day: 20, card_id: null, paused_at: 'x' }],
  fixosFeitos: [],
}

test('mesmas regras do Wallet: pagamento não é gasto, parcela cai no mês dela, cancelada some', () => {
  assert.equal(gastoDoMes(f, '2026-12'), 6000)
  assert.deepEqual(porCategoria(f, '2026-12'), [['Casa', 1000], ['Moto', 700]])
  assert.equal(comprometido(f, '2026-12-15'), 900)
  assert.equal(aPagar(f)[0].remaining_cents, 2000)
})

test('valor digitado vira centavos, e o que é duvidoso é recusado', () => {
  assert.equal(lerValor('R$ 1.234,5'), 123450)
  assert.equal(lerValor('120'), 12000)
  assert.equal(lerValor('12.50'), null)
})

test('cofre: aponta o campo com problema', () => {
  const pdf = { type: 'application/pdf', size: 1000 }
  assert.equal(problemaNoDocumento('', pdf), null)
  assert.equal(problemaNoDocumento('abc', pdf)[0], 'valor')
  assert.equal(problemaNoDocumento('10,00', { type: 'text/plain', size: 1 })[0], 'arquivo')
  assert.equal(problemaNoDocumento('', { ...pdf, size: 11 * 1024 * 1024 })[0], 'arquivo')
})

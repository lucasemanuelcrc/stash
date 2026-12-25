import test from 'node:test'
import assert from 'node:assert/strict'
import { aPagar, comprometido, gastoDoMes, porCategoria, lerValor, pagas, problemaNoDocumento, proximos, sugerirConta, ultimos } from './contas.js'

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

test('vem aí junta faturas e custos fixos, por data; o já lançado vai para o mês seguinte', () => {
  const dados = {
    cartoes: [{ id: 'c', name: 'Roxo', archived_at: null }],
    faturas: [{ id: 'i', card_id: 'c', effective_due_on: '2027-01-10', remaining_cents: 900, status: 'open' }],
    fixos: [
      { id: 'a', name: 'Internet', day: 28, cents: 100 },
      { id: 'b', name: 'Academia', day: 5, cents: 200 },
      { id: 's', name: 'Seguro', day: 1, cents: 300, yearly_month: 3 },
      { id: 'p', name: 'Pausado', day: 27, cents: 1, paused_at: 'x' },
    ],
    fixosFeitos: [{ recurring_id: 'b', month: '2026-12-01' }],
  }
  assert.deepEqual(proximos(dados, '2026-12-25').map(p => [p.nome, p.data]), [
    ['Internet', '2026-12-28'], ['Academia', '2027-01-05'], ['Fatura Roxo', '2027-01-10'], ['Seguro', '2027-03-01'],
  ])
})

test('últimos gastos: conta e cartão, sem cancelados, apagados ou futuros', () => {
  const dados = {
    lancamentos: [{ id: '1', kind: 'expense', occurred_on: '2026-12-20', description: 'Posto', cents: -40 }, { id: '2', kind: 'income', occurred_on: '2026-12-24', description: 'x', cents: 9 }, { id: '3', kind: 'expense', occurred_on: '2026-12-30', description: 'futuro', cents: -1 }],
    compras: [{ id: '4', purchased_on: '2026-12-22', description: 'Mercado', total_cents: 48 }, { id: '5', purchased_on: '2026-12-23', description: 'c', total_cents: 1, canceled_at: 'x' }, { id: '6', purchased_on: '2026-12-23', description: 'd', total_cents: 1, deleted_at: 'x' }],
  }
  assert.deepEqual(ultimos(dados, '2026-12-25').map(g => [g.nome, g.cents]), [['Mercado', 48], ['Posto', 40]])
})

test('pagas: fixo lançado e fatura quitada; a sugestão vai pelo valor ou pelo nome', () => {
  const dados = {
    cartoes: [{ id: 'c', name: 'Nubank' }],
    fixos: [{ id: 'r', name: 'Claro' }, { id: 's', name: 'Spotify' }],
    fixosFeitos: [
      { recurring_id: 'r', month: '2026-12-01', account_entry_id: 'e' },
      { recurring_id: 's', month: '2026-12-01', account_entry_id: null },
    ],
    lancamentos: [{ id: 'e', occurred_on: '2026-12-10', cents: -9990 }],
    faturas: [
      { id: 'f1', card_id: 'c', status: 'paid', total_cents: 500, effective_due_on: '2026-11-10' },
      { id: 'f2', card_id: 'c', status: 'open', total_cents: 500, effective_due_on: '2027-01-10' },
    ],
  }
  const lista = pagas(dados, '2026-12-25')
  assert.deepEqual(lista.map(c => c.chave), ['r:2026-12', 'f1'])
  assert.equal(sugerirConta(lista, 'qualquer', 500), 'f1')
  assert.equal(sugerirConta(lista, 'Pix da CLARO', null), 'r:2026-12')
  assert.equal(sugerirConta(lista, 'oficina', 1), '')
})

// Pruebas del panel en portugués. Correr: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aPt } from '../lib/panel-pt.ts'

test('traduce textos exactos del panel y respeta los espacios', () => {
  assert.equal(aPt('Guardar cambios'), 'Salvar alterações')
  assert.equal(aPt('  Reservas del mes '), '  Reservas do mês ')
})

test('traduce textos armados con datos', () => {
  assert.equal(aPt('Llega Ana Pérez'), 'Chega Ana Pérez')
  assert.equal(aPt('Cabaña 2 · 3 noches'), 'Cabaña 2 · 3 noites')
  assert.equal(aPt('lunes, 7 de diciembre'), 'segunda-feira, 7 de dezembro')
  assert.equal(aPt('7 dic al 9 dic'), '7 dez a 9 dez')
})

test('no toca lo que no conoce (nombres, datos de huéspedes)', () => {
  assert.equal(aPt('Martina Gómez'), null)
  assert.equal(aPt('Cabañas El Manantial'), null)
})

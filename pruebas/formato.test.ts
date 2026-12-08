// Pruebas de fechas y montos que usan reservas y precios. Correr: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ars, dinero, esFecha, noches, sumarDias } from '../lib/formato.ts'

test('cuenta noches sin correrse por el horario de verano', () => {
  assert.equal(noches('2026-12-30', '2027-01-02'), 3)
  assert.equal(noches('2026-03-28', '2026-03-29'), 1)
})

test('suma días cruzando meses y años bisiestos', () => {
  assert.equal(sumarDias('2028-02-28', 1), '2028-02-29')
  assert.equal(sumarDias('2026-12-31', 1), '2027-01-01')
})

test('valida fechas', () => {
  assert.ok(esFecha('2026-12-07'))
  for (const v of ['2026-13-01', '07/12/2026', '', null, 20261207]) assert.equal(esFecha(v), false, String(v))
})

test('muestra pesos sin decimales y guion si falta el dato', () => {
  assert.match(ars(150000), /150\.000/)
  assert.equal(ars(null), '—')
})

test('muestra reales para alojamientos de Brasil y pesos por defecto', () => {
  assert.match(dinero(350, 'BRL'), /R\$\s?350/)
  assert.match(dinero(150000, 'ARS'), /150\.000/)
  assert.match(dinero(150000), /150\.000/)
})

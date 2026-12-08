// Pruebas de qué pantalla abre cada rol. Correr: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inicioDe, permitido, veIngresos } from '../lib/roles.ts'

test('quien creó el alojamiento entra a todo menos la pantalla de recepción', () => {
  for (const r of ['/business', '/business/plan', '/business/equipo', '/business/tarifas']) assert.ok(permitido('owner', r), r)
  assert.equal(permitido('owner', '/business/recepcion'), false)
})

test('un administrador invitado tiene todas las opciones, igual que quien creó el alojamiento', () => {
  for (const r of ['/business', '/business/tarifas', '/business/fotos', '/business/estadisticas', '/business/plan', '/business/cobros', '/business/equipo']) assert.ok(permitido('admin', r), r)
})

test('recepción ve solo su pantalla y la operación', () => {
  for (const r of ['/business/recepcion', '/business/reservas', '/business/reservas/nueva', '/business/calendario', '/business/huespedes', '/business/limpieza']) assert.ok(permitido('recepcion', r), r)
  for (const r of ['/business', '/business/tarifas', '/business/fotos', '/business/plan', '/business/estadisticas', '/business/exportar', '/business/reservasx']) assert.equal(permitido('recepcion', r), false, r)
})

test('limpieza ve solo su lista', () => {
  assert.ok(permitido('limpieza', '/business/limpieza'))
  for (const r of ['/business', '/business/recepcion', '/business/reservas', '/business/huespedes']) assert.equal(permitido('limpieza', r), false, r)
})

test('sin rol no entra a nada', () => assert.equal(permitido(null, '/business'), false))

test('cada rol arranca en su pantalla y solo dueño y encargado ven plata', () => {
  assert.equal(inicioDe('owner'), '/business')
  assert.equal(inicioDe('recepcion'), '/business/recepcion')
  assert.equal(inicioDe('limpieza'), '/business/limpieza')
  assert.deepEqual((['owner', 'admin', 'recepcion', 'limpieza'] as const).map(veIngresos), [true, true, false, false])
})

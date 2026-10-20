import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateRegistracion } from '../src/modules/auth/auth.validation.js'
import { cents, money } from '../src/utils/validation.js'
import { isAdult, isDate, localClock } from '../src/utils/dates.js'
import { validateCheckout } from '../src/modules/pedidos/pedidos.validation.js'
import { CartStore } from '../src/modules/carrito/carrito.store.js'
import { rateLimit } from '../src/middleware/rate-limit.js'

const account = { nombre: 'Matías', apellido: 'Prueba', email: 'prueba@example.test', password: 'Una frase muy larga', fechaNacimiento: '1995-01-01', telefono: '1100000000' }
const now = new Date('2026-10-18T02:30:00Z') // Todavía es 17 en Argentina.
const delivery = { tipo: 'inmediata', calle: 'Prueba', numero: '123', ciudad: 'CABA', codigo_postal: '1000' }

test('registro: teléfono obligatorio, límites, Unicode, fechas reales y día argentino', () => {
  assert.equal(validateRegistracion(account, now), null)
  for (const field of Object.keys(account)) {
    for (const value of [null, '', '   ', 123, [], {}]) assert.ok(validateRegistracion({ ...account, [field]: value }, now))
  }
  for (const value of ['2025-02-29','2026-13-01','0000-01-01','2026-10-18','18-10-2020']) assert.ok(validateRegistracion({ ...account, fechaNacimiento: value }, now))
  assert.equal(validateRegistracion({ ...account, fechaNacimiento: '2024-02-29' }, now), null)
  assert.equal(validateRegistracion({ ...account, fechaNacimiento: '2026-10-17' }, now), null)
  assert.equal(validateRegistracion({ ...account, password: '🍹'.repeat(15) }, now), null)
  assert.ok(validateRegistracion({ ...account, password: '🍹'.repeat(14) }, now))
  assert.ok(validateRegistracion({ ...account, password: 'a'.repeat(129) }, now))
  assert.ok(validateRegistracion({ ...account, telefono: '1'.repeat(31) }, now))
  assert.ok(validateRegistracion({ ...account, nombre: 'a'.repeat(101) }, now))
  assert.ok(validateRegistracion({ ...account, email: 'no-es-correo' }, now))
})
test('dinero: centavos exactos y rechazo de valores ambiguos o fuera de rango', () => {
  assert.equal(cents('1250.15') * 2, 250030)
  assert.equal(money(250030 + 100000), '3500.30')
  assert.equal(cents('0', 'Costo', { zero: true }), 0)
  for (const invalid of [-1, 0, '1e3', '1,20', '12.123', true, null, '10000000000']) assert.throws(() => cents(invalid))
  assert.throws(() => money(1000000000000))
})
test('edad y calendario: cumpleaños, año bisiesto y cambio de día local', () => {
  assert.equal(localClock(now).date, '2026-10-17')
  assert.equal(isAdult('2008-10-17', now), true)
  assert.equal(isAdult('2008-10-18', now), false)
  assert.equal(isDate('2024-02-29'), true)
  assert.equal(isDate('2025-02-29'), false)
})
test('entregas: fecha futura, franja habilitada y rechazo de campos manipulados', () => {
  assert.equal(validateCheckout({ entrega: delivery }, now).delivery.fecha_programada, null)
  assert.throws(() => validateCheckout({ entrega: delivery, total: 1 }, now))
  const scheduled = { ...delivery, tipo: 'programada', fecha_programada: '2026-10-18', franja_horaria: '09:00-13:00' }
  assert.equal(validateCheckout({ entrega: scheduled }, now).delivery.tipo, 'programada')
  assert.throws(() => validateCheckout({ entrega: { ...scheduled, fecha_programada: '2026-10-17' } }, now))
  assert.throws(() => validateCheckout({ entrega: { ...scheduled, franja_horaria: '08:00-12:00' } }, now))
  assert.throws(() => validateCheckout({ entrega: { ...delivery, fecha_programada: '2026-10-18' } }, now))
})
test('carrito: sesiones aisladas, vencimiento, copia defensiva y límite de 50 productos', () => {
  const carts = new CartStore()
  const session = { hash: 'uno', expiresAt: Date.now() + 60000 }
  const other = { hash: 'dos', expiresAt: Date.now() + 60000 }
  carts.set(session, 1, 2)
  carts.get(session).clear()
  assert.equal(carts.get(session).get(1), 2)
  assert.equal(carts.get(other).size, 0)
  for (let id = 2; id <= 50; id++) assert.equal(carts.set(session, id, 1), true)
  assert.equal(carts.set(session, 51, 1), false)
  carts.removeSnapshot(session, new Map([[1, 1], [2, 1]]))
  assert.equal(carts.get(session).get(1), 2)
  assert.equal(carts.get(session).has(2), false)
  carts.set({ hash: 'vieja', expiresAt: Date.now() - 1 }, 1, 2)
  assert.equal(carts.get({ hash: 'vieja' }).size, 0)
  carts.clear(session)
  assert.equal(carts.get(session).size, 0)
})
test('límite de autenticación: respuestas 429 y aislamiento por IP', () => {
  const limit = rateLimit({ limit: 2 })
  const req = { ip: '127.0.0.1' }
  const res = { set(name, value) { this[name] = value } }
  let calls = 0
  limit(req, res, () => calls++)
  limit(req, res, () => calls++)
  assert.throws(() => limit(req, res, error => { if (error) throw error; calls++ }), error => error.status === 429)
  assert.ok(Number(res['Retry-After']) > 0)
  limit({ ip: '127.0.0.2' }, res, () => calls++)
  assert.equal(calls, 3)
})

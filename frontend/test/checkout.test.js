import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  checkoutPayload,
  deliveryClock,
  validateDelivery,
  remainingSeconds,
} from '../src/utils/checkout.js'
import { createCheckoutClient } from '../src/services/checkout-client.js'
import { checkoutStorageKey, readCheckout, saveCheckout } from '../src/services/checkout-storage.js'
import { ApiError, requestData } from '../src/services/api.js'

const config = {
  zona_horaria: 'America/Argentina/Buenos_Aires',
  franjas_horarias: ['09:00-13:00', '13:00-17:00', '17:00-21:00'],
}
const date = new Date('2026-11-28T16:00:00Z')
const values = {
  tipo: 'inmediata',
  calle: ' Calle de prueba ',
  numero: '001 A',
  ciudad: 'Ciudad',
  codigo_postal: '0010',
  piso_departamento: ' ',
  referencias: '',
  confirma_mayoria_edad: false,
}
const body = checkoutPayload(values)
const token = 'a'.repeat(64)
const order = (estado = 'pendiente_pago') => ({
  id_pedido: 7,
  estado,
  segundos_restantes: 1800,
  total: '2250.15',
})
function deferred() {
  let resolve, reject
  const promise = new Promise((a, b) => {
    resolve = a
    reject = b
  })
  return { promise, resolve, reject }
}
function client(options = {}) {
  return createCheckoutClient(token, 1, {
    read: () => null,
    save: () => true,
    newKey: () => 'compra-prueba-001',
    ...options,
  })
}

test('entrega inmediata válida; número y código postal conservan letras y ceros', () => {
  assert.deepEqual(validateDelivery(values, config, false, date), {})
  assert.equal(body.entrega.calle, 'Calle de prueba')
  assert.equal(body.entrega.numero, '001 A')
  assert.equal(body.entrega.codigo_postal, '0010')
  assert.equal(body.entrega.piso_departamento, null)
  assert.equal(body.entrega.fecha_programada, undefined)
})
test('payload solo lleva campos admitidos y elimina fecha/franja de entrega inmediata', () => {
  const result = checkoutPayload({
    ...values,
    precio: 0,
    tipo_usuario: 'administrador',
    fecha_programada: '2026-12-01',
    franja_horaria: '09:00-13:00',
  })
  assert.deepEqual(result, body)
})
test('valida obligatorios y longitudes Unicode como el backend', () => {
  for (const field of ['calle', 'numero', 'ciudad', 'codigo_postal'])
    assert.ok(validateDelivery({ ...values, [field]: ' ' }, config, false, date)[field])
  assert.equal(
    validateDelivery({ ...values, calle: '🧉'.repeat(150) }, config, false, date).calle,
    undefined,
  )
  assert.ok(validateDelivery({ ...values, calle: 'x'.repeat(151) }, config, false, date).calle)
  assert.ok(
    validateDelivery({ ...values, referencias: 'x'.repeat(2001) }, config, false, date).referencias,
  )
})
test('alcohol exige confirmación explícita; bebidas sin alcohol no la requieren', () => {
  assert.ok(validateDelivery(values, config, true, date).confirma_mayoria_edad)
  assert.deepEqual(
    validateDelivery({ ...values, confirma_mayoria_edad: true }, config, true, date),
    {},
  )
})
test('reloj de entrega usa Argentina y no el día UTC ni zona del navegador', () => {
  assert.deepEqual(deliveryClock(new Date('2026-11-28T01:30:00Z')), {
    date: '2026-11-27',
    time: '22:30',
  })
})
for (const invalid of ['2026-02-29', '0000-01-01', '2026-13-01', '2026-11-27', '']) {
  test(`fecha programada inválida: ${JSON.stringify(invalid)}`, () => {
    assert.ok(
      validateDelivery(
        { ...values, tipo: 'programada', fecha_programada: invalid, franja_horaria: '17:00-21:00' },
        config,
        false,
        date,
      ).fecha_programada,
    )
  })
}
test('franja de hoy debe comenzar después de ahora, no a la misma hora', () => {
  const scheduled = { ...values, tipo: 'programada', fecha_programada: '2026-11-28' }
  for (const slot of ['09:00-13:00', '13:00-17:00', '18:00-23:00', ''])
    assert.ok(
      validateDelivery({ ...scheduled, franja_horaria: slot }, config, false, date).franja_horaria,
    )
  assert.deepEqual(
    validateDelivery({ ...scheduled, franja_horaria: '17:00-21:00' }, config, false, date),
    {},
  )
  assert.deepEqual(
    validateDelivery(
      { ...scheduled, fecha_programada: '2026-11-29', franja_horaria: '09:00-13:00' },
      config,
      false,
      date,
    ),
    {},
  )
})
test('el reloj consume segundos del servidor; nunca reinicia la reserva ni muestra negativos', () => {
  assert.equal(remainingSeconds(order(), 500, 30500), 1770)
  assert.equal(remainingSeconds(order(), 500, 400), 1800)
  assert.equal(remainingSeconds(order(), 500, 2000000), 0)
  assert.equal(remainingSeconds(order('confirmado'), 500, 500), 0)
})
test('la API envía la clave de compra en cabecera, nunca en la URL ni el cuerpo', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/pedidos')
    assert.equal(options.headers['Idempotency-Key'], 'compra-prueba-001')
    assert.equal(options.headers.Authorization, `Bearer ${token}`)
    assert.deepEqual(JSON.parse(options.body), body)
    return Response.json({ data: order() })
  })
  await requestData('/pedidos', {
    method: 'POST',
    token,
    body,
    idempotencyKey: 'compra-prueba-001',
  })
})
test('crea una sola compra ante doble envío y guarda recuperación antes de enviar', async () => {
  const pending = deferred(),
    saved = [],
    calls = []
  const c = client({
    save: (_id, value) => {
      saved.push(value)
      return true
    },
    request: async (path, options) => {
      assert.ok(saved[0].attempt)
      calls.push({ path, options })
      return pending.promise
    },
  })
  const first = c.start(body)
  assert.equal(await c.start(body), false)
  pending.resolve(order())
  assert.equal(await first, true)
  assert.equal(calls.length, 1)
  assert.deepEqual(saved.at(-1), { orderId: 7 })
  assert.equal(c.getSnapshot().order.total, '2250.15')
})
test('respuesta perdida conserva la misma clave y cuerpo, sin permitir otra compra', async () => {
  const attempts = []
  const c = client({
    request: async (_path, options) => {
      attempts.push(options)
      if (attempts.length === 1) throw new TypeError('Conexión')
      return order()
    },
  })
  const input = structuredClone(body)
  await c.start(input)
  input.entrega.calle = 'Otra calle'
  assert.equal(c.getSnapshot().phase, 'uncertain')
  assert.equal(c.reset(), false)
  assert.equal(await c.start(input), false)
  await c.retry()
  assert.equal(attempts[0].idempotencyKey, attempts[1].idempotencyKey)
  assert.deepEqual(attempts[1].body, body)
})
test('recarga con compra dudosa no escribe automáticamente; reintento usa la clave guardada', async () => {
  let calls = 0
  const c = client({
    read: () => ({ attempt: { key: 'compra-guardada', body } }),
    request: async (_p, options) => {
      calls++
      assert.equal(options.idempotencyKey, 'compra-guardada')
      return order()
    },
  })
  await c.refresh()
  assert.equal(calls, 0)
  assert.deepEqual(c.getSnapshot().draft, body)
  await c.retry()
  assert.equal(calls, 1)
})
test('recuperar pedido conocido hace GET, no crea otra reserva', async () => {
  const c = client({
    read: () => ({ orderId: 7 }),
    request: async (path, options) => {
      assert.equal(path, '/pedidos/7')
      assert.equal(options.method, undefined)
      return order()
    },
  })
  await c.refresh()
  assert.equal(c.getSnapshot().phase, 'ready')
})
for (const status of [400, 403, 409]) {
  test(`rechazo conocido ${status} permite corregir; no queda una compra incierta`, async () => {
    let saved,
      rechecked = false
    const c = client({
      save: (_id, value) => {
        saved = value
        return true
      },
      onForbidden: () => {
        rechecked = true
      },
      request: async () => {
        throw new ApiError(status, 'Rechazado')
      },
    })
    await c.start(body)
    assert.equal(c.getSnapshot().phase, 'idle')
    assert.equal(c.getSnapshot().notice, 'Rechazado')
    assert.deepEqual(c.getSnapshot().draft, body)
    assert.equal(saved, null)
    assert.equal(rechecked, status === 403)
  })
}
test('pago con respuesta perdida requiere consultar antes de volver a operar', async () => {
  let reads = 0,
    writes = 0
  const c = client({
    read: () => ({ orderId: 7 }),
    request: async (_path, options) => {
      if (options.method === 'POST') {
        writes++
        throw new TypeError('Conexión')
      }
      return order(++reads === 1 ? 'pendiente_pago' : 'confirmado')
    },
  })
  await c.refresh()
  await c.pay('aprobado')
  assert.equal(c.getSnapshot().phase, 'error')
  assert.equal(await c.pay('rechazado'), false)
  assert.equal(await c.cancel(), false)
  assert.equal(c.reset(), false)
  await c.refresh()
  assert.equal(c.getSnapshot().order.estado, 'confirmado')
  assert.equal(await c.pay('aprobado'), false)
  assert.equal(writes, 1)
})
test('cancelación y pago simultáneos: solo se envía una operación', async () => {
  const pending = deferred()
  let writes = 0
  const c = client({
    read: () => ({ orderId: 7 }),
    request: async (_path, options) => {
      if (options.method !== 'POST') return order()
      writes++
      return pending.promise
    },
  })
  await c.refresh()
  const first = c.cancel()
  assert.equal(await c.pay('aprobado'), false)
  pending.resolve(order('cancelado'))
  await first
  assert.equal(writes, 1)
  assert.equal(c.reset(), true)
})
test('410 de pago se verifica leyendo el estado vencido, sin recrear pedido', async () => {
  let expired = false
  const c = client({
    read: () => ({ orderId: 7 }),
    request: async (_path, options) => {
      if (options.method === 'POST') {
        expired = true
        throw new ApiError(410)
      }
      return order(expired ? 'vencido' : 'pendiente_pago')
    },
  })
  await c.refresh()
  await c.pay('aprobado')
  await c.refresh()
  assert.equal(c.getSnapshot().order.estado, 'vencido')
})
test('401 retira datos pero conserva referencia para recuperar tras ingresar', async () => {
  let invalidated,
    bad = false,
    saved
  const c = client({
    read: () => ({ orderId: 7 }),
    save: (_id, value) => {
      saved = value
      return true
    },
    onUnauthorized: (t) => {
      invalidated = t
    },
    request: async () => {
      if (bad) throw new ApiError(401)
      return order()
    },
  })
  await c.refresh()
  bad = true
  await c.refresh()
  assert.equal(c.getSnapshot().order, null)
  assert.equal(invalidated, token)
  assert.deepEqual(saved, { orderId: 7 })
})
test('respuesta de una sesión cerrada no escribe almacenamiento ni recupera datos', async () => {
  const pending = deferred(),
    saved = []
  const c = client({
    save: (_id, value) => {
      saved.push(value)
      return true
    },
    request: () => pending.promise,
  })
  const first = c.start(body)
  c.dispose()
  pending.resolve(order())
  await first
  assert.equal(c.getSnapshot().order, null)
  assert.equal(saved.length, 1)
  assert.ok(saved[0].attempt)
})
test('StrictMode ignora una lectura anterior después de reactivar', async () => {
  const pending = deferred()
  let reads = 0
  const c = client({
    read: () => ({ orderId: 7 }),
    request: () => (++reads === 1 ? pending.promise : Promise.resolve(order('confirmado'))),
  })
  const first = c.refresh()
  c.dispose()
  c.activate()
  await c.refresh()
  pending.resolve(order())
  await first
  assert.equal(c.getSnapshot().order.estado, 'confirmado')
})
test('almacenamiento bloqueado informa que no podrá recuperar después de recargar', async () => {
  const c = client({ save: () => false, request: async () => order() })
  await c.start(body)
  assert.equal(c.getSnapshot().persisted, false)
})
test('sin autenticación no crea pedidos ni guarda datos de entrega', async () => {
  const c = createCheckoutClient(null, null, {
    request: () => assert.fail(),
    save: () => assert.fail(),
  })
  assert.equal(await c.start(body), false)
})
test('pedido inexistente puede descartarse; uno pendiente no', async () => {
  const c = client({
    read: () => ({ orderId: 7 }),
    request: async () => {
      throw new ApiError(404)
    },
  })
  assert.equal(c.reset(), false)
  await c.refresh()
  assert.equal(c.getSnapshot().phase, 'missing')
  assert.equal(c.reset(), true)
})
test('almacenamiento: separa usuarios, valida IDs y no conserva dirección después de crear', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  const data = new Map()
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
      removeItem: (key) => data.delete(key),
    },
  })
  t.after(() =>
    previous
      ? Object.defineProperty(globalThis, 'sessionStorage', previous)
      : delete globalThis.sessionStorage,
  )
  assert.equal(saveCheckout(1, { attempt: { key: 'compra-prueba', body } }), true)
  assert.ok(readCheckout(1).attempt)
  assert.equal(readCheckout(2), null)
  saveCheckout(2, { orderId: 9 })
  assert.deepEqual(readCheckout(2), { orderId: 9 })
  assert.ok(readCheckout(1).attempt)
  saveCheckout(2, null)
  assert.ok(readCheckout(1).attempt)
  saveCheckout(1, { orderId: 7 })
  assert.deepEqual(readCheckout(1), { orderId: 7 })
  assert.ok(!data.get(checkoutStorageKey(1)).includes('Calle'))
  for (const orderId of ['7', '../usuarios', -1]) {
    data.set(checkoutStorageKey(1), JSON.stringify({ userId: 1, orderId }))
    assert.equal(readCheckout(1), null)
  }
  for (const entrega of [
    {},
    { ...body.entrega, tipo: 'programada', fecha_programada: null },
    { ...body.entrega, numero: {} },
  ]) {
    data.set(
      checkoutStorageKey(1),
      JSON.stringify({
        userId: 1,
        attempt: { key: 'compra-prueba', body: { entrega, confirma_mayoria_edad: false } },
      }),
    )
    assert.equal(readCheckout(1), null)
  }
  data.set(checkoutStorageKey(1), '{corrupto')
  assert.equal(readCheckout(1), null)
})

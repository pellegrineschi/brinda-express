import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCartClient } from '../src/services/cart-client.js'
import { ApiError } from '../src/services/api.js'
import { parseCartQuantity, cartUnits } from '../src/utils/cart.js'

const token = 'a'.repeat(64)
const product = { id_producto: 7, nombre: 'Bebida de prueba' }
const empty = {
  items: [],
  subtotal: '0.00',
  costo_envio: '0.00',
  total: '0.00',
  puede_comprar: false,
}
const summary = (quantity) => ({
  items: [
    {
      ...product,
      cantidad: quantity,
      precio_unitario: '1250.15',
      stock_disponible: 10,
      disponible: true,
    },
  ],
  subtotal: '2500.30',
  costo_envio: '1000.00',
  total: '3500.30',
  puede_comprar: true,
})
function deferred() {
  let resolve, reject
  const promise = new Promise((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

test('cantidad: admite extremos, espacios y ceros iniciales sin enviar texto al backend', () => {
  for (const [value, quantity] of [
    ['1', 1],
    ['999', 999],
    [' 02 ', 2],
  ])
    assert.deepEqual(parseCartQuantity(value), { quantity })
})
for (const value of ['', '0', '-1', '1.5', '1e2', '1000', 'NaN', 'Infinity']) {
  test(`cantidad: rechaza ${JSON.stringify(value)}`, () =>
    assert.ok(parseCartQuantity(value).error))
}
test('cantidad: respeta la disponibilidad y permite reducir a lo que queda', () => {
  assert.ok(parseCartQuantity('2', 1).error)
  assert.deepEqual(parseCartQuantity('1', 1), { quantity: 1 })
  assert.ok(parseCartQuantity('1', 0).error)
})
test('contador: suma unidades, no tipos de producto ni importes', () => {
  assert.equal(cartUnits(null), 0)
  assert.equal(cartUnits(empty), 0)
  assert.equal(cartUnits({ items: [{ cantidad: 2 }, { cantidad: 3 }] }), 5)
})

test('sin credencial no consulta ni modifica un carrito', async () => {
  const client = createCartClient(null, { request: () => assert.fail('No debe consultar') })
  assert.equal(await client.load(), false)
  assert.equal(await client.add(product), false)
  assert.equal(client.getSnapshot().phase, 'idle')
})

test('agregar lee la cantidad vigente antes del PUT y adopta importes exactos del servidor', async () => {
  const calls = []
  const response = summary(3)
  const client = createCartClient(token, {
    request: async (path, options) => {
      calls.push({ path, options })
      if (options.method === 'PUT') return response
      return summary(calls.length === 1 ? 1 : 2)
    },
  })
  await client.load()
  assert.equal(await client.add(product), true)
  assert.equal(calls[2].path, '/carrito/items/7')
  assert.deepEqual(calls[2].options.body, { cantidad: 3 })
  assert.equal(calls[2].options.token, token)
  assert.equal(client.getSnapshot().data, response)
  assert.match(client.getSnapshot().notice.message, /Agregaste/)
})

test('doble clic y lectura mientras guarda: una sola mutación y ninguna lectura que pise el resultado', async () => {
  const waiting = deferred()
  let puts = 0,
    gets = 0
  const client = createCartClient(token, {
    request: async (_path, options) => {
      if (options.method === 'PUT') {
        puts++
        return waiting.promise
      }
      gets++
      return empty
    },
  })
  await client.load()
  const first = client.add(product)
  await Promise.resolve()
  assert.equal(await client.add(product), false)
  assert.equal(await client.load(), false)
  waiting.resolve(summary(1))
  await first
  assert.equal(puts, 1)
  assert.equal(gets, 2)
  assert.equal(client.getSnapshot().phase, 'ready')
})

test('al perder la respuesta no repite el cambio y obliga a leer antes de seguir', async () => {
  let serverCart = empty,
    writes = 0
  const client = createCartClient(token, {
    request: async (_path, options) => {
      if (options.method === 'PUT') {
        writes++
        serverCart = summary(1)
        throw new TypeError('Conexión perdida')
      }
      return serverCart
    },
  })
  await client.load()
  assert.equal(await client.add(product), false)
  assert.equal(client.getSnapshot().phase, 'error')
  assert.equal(client.getSnapshot().data, null)
  assert.equal(await client.add(product), false)
  await client.load()
  assert.equal(client.getSnapshot().data.items[0].cantidad, 1)
  assert.equal(writes, 1)
})

test('stock insuficiente: muestra el rechazo y refresca disponibilidad y precios', async () => {
  let rejected = false
  const changed = {
    ...summary(2),
    puede_comprar: false,
    items: [{ ...summary(2).items[0], stock_disponible: 1, disponible: false }],
  }
  const client = createCartClient(token, {
    request: async (_path, options) => {
      if (options.method === 'PUT') {
        rejected = true
        throw new ApiError(409, 'No hay suficiente stock disponible')
      }
      return rejected ? changed : summary(2)
    },
  })
  await client.load()
  assert.equal(await client.setQuantity(7, 3), false)
  assert.equal(client.getSnapshot().data, changed)
  assert.equal(client.getSnapshot().phase, 'ready')
  assert.match(client.getSnapshot().notice.message, /stock/)
})

test('quitar y vaciar usan DELETE; la respuesta vacía se confirma con una nueva lectura', async () => {
  let data = summary(2)
  const calls = []
  const client = createCartClient(token, {
    request: async (path, options) => {
      calls.push([path, options.method ?? 'GET'])
      if (options.method === 'DELETE') {
        data = empty
        return path === '/carrito' ? null : empty
      }
      return data
    },
  })
  await client.load()
  await client.remove(7)
  assert.equal(client.getSnapshot().data, empty)
  data = summary(2)
  await client.load()
  await client.clear()
  assert.deepEqual(calls.slice(-2), [
    ['/carrito', 'DELETE'],
    ['/carrito', 'GET'],
  ])
  assert.equal(client.getSnapshot().data, empty)
})

test('sesión vencida: no conserva los datos privados y avisa qué credencial invalidar', async () => {
  let expired = false,
    invalidated
  const client = createCartClient(token, {
    onUnauthorized: (value) => {
      invalidated = value
    },
    request: async () => {
      if (expired) throw new ApiError(401)
      return summary(1)
    },
  })
  await client.load()
  expired = true
  await client.load()
  assert.equal(invalidated, token)
  assert.equal(client.getSnapshot().data, null)
})

test('rol sin permiso: pide verificar la sesión y no expone un carrito anterior', async () => {
  let checked = false
  const client = createCartClient(token, {
    onForbidden: () => {
      checked = true
    },
    request: async () => {
      throw new ApiError(403)
    },
  })
  await client.load()
  assert.equal(checked, true)
  assert.equal(client.getSnapshot().data, null)
})

test('cambio de sesión durante una lectura: ignora la respuesta antigua', async () => {
  const waiting = deferred()
  const old = createCartClient(token, { request: () => waiting.promise })
  const loading = old.load()
  old.dispose()
  const next = createCartClient('b'.repeat(64), { request: async () => empty })
  await next.load()
  waiting.resolve(summary(8))
  await loading
  assert.equal(old.getSnapshot().data, null)
  assert.equal(next.getSnapshot().data, empty)
})

test('cerrar sesión mientras prepara un agregado impide enviar el PUT pendiente', async () => {
  const waiting = deferred()
  let reads = 0,
    writes = 0
  const client = createCartClient(token, {
    request: async (_path, options) => {
      if (options.method === 'PUT') {
        writes++
        return summary(1)
      }
      return ++reads === 1 ? empty : waiting.promise
    },
  })
  await client.load()
  const adding = client.add(product)
  client.dispose()
  waiting.resolve(empty)
  assert.equal(await adding, false)
  assert.equal(writes, 0)
})

test('StrictMode: reactivar no deja que la primera lectura sobrescriba a la nueva', async () => {
  const waiting = deferred()
  let reads = 0
  const client = createCartClient(token, {
    request: async () => (++reads === 1 ? waiting.promise : summary(2)),
  })
  const first = client.load()
  client.dispose()
  client.activate()
  await client.load()
  waiting.resolve(empty)
  await first
  assert.equal(client.getSnapshot().data.items[0].cantidad, 2)
})

test('una notificación HTTP tardía de otra sesión no invalida la nueva', async () => {
  const waiting = deferred()
  let calls = 0
  const client = createCartClient(token, {
    request: () => waiting.promise,
    onUnauthorized: () => {
      calls++
    },
  })
  const reading = client.load()
  client.dispose()
  waiting.reject(new ApiError(401))
  await reading
  assert.equal(calls, 0)
})

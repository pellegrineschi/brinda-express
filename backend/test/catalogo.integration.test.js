import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { before, after, test } from 'node:test'
import { createApp } from '../src/app.js'
import { pool } from '../src/db/pool.js'
import { env } from '../src/config/env.js'

if (!env.database.name.endsWith('_test') || !/^test_[a-f0-9]{32}$/.test(env.database.schema)) {
  throw new Error('Usá npm run test:integration: el catálogo requiere una base y un esquema de pruebas')
}

let server, base
const prefix = `catalogo-${randomUUID()}`
const categories = {}
const products = {}

async function get(path, status = 200) {
  const response = await fetch(`${base}${path}`)
  const body = await response.json()
  assert.equal(response.status, status, JSON.stringify(body))
  if (status === 200) return body.data
  assert.equal(typeof body.error, 'string')
  assert.ok(body.error.length > 0)
  assert.equal(body.data, undefined)
  return body
}

before(async () => {
  // Datos propios de esta suite; no depende de IDs o nombres de la semilla.
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    for (const [key, active] of [['activa', true], ['vacia', true], ['inactiva', false]]) {
      const { rows } = await client.query('INSERT INTO categorias(nombre, activo) VALUES ($1, $2) RETURNING id_categoria',
        [`${prefix}-${key}`, active])
      categories[key] = rows[0].id_categoria
    }
    for (const [key, category, active, stock] of [
      ['disponible', 'activa', true, 5], ['agotado', 'activa', true, 0],
      ['inactivo', 'activa', false, 5], ['categoriaOculta', 'inactiva', true, 5],
    ]) {
      const { rows } = await client.query(`INSERT INTO productos(id_categoria, nombre, presentacion_ml, precio, activo, stock)
        VALUES ($1, $2, 500, 1250.15, $3, $4) RETURNING id_producto`, [categories[category], `${prefix}-${key}`, active, stock])
      products[key] = rows[0].id_producto
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally { client.release() }
  server = await new Promise((resolve, reject) => {
    const listening = createApp().listen(0, '127.0.0.1', () => resolve(listening))
    listening.once('error', reject)
  })
  base = `http://127.0.0.1:${server.address().port}/api`
})

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve))
  // El ejecutor elimina todo el esquema temporal al terminar todas las suites.
  await pool.end()
})

test('categorías públicas: incluye activas y vacías, excluye inactivas', async () => {
  const rows = await get('/categorias')
  assert.ok(Array.isArray(rows))
  const ours = rows.filter(row => row.nombre.startsWith(prefix))
  assert.deepEqual(ours.map(row => row.id_categoria).sort((a, b) => a - b), [categories.activa, categories.vacia].sort((a, b) => a - b))
  assert.ok(!rows.some(row => row.id_categoria === categories.inactiva))
})

test('listado sin filtro de categoría: devuelve productos activos de categorías activas', async () => {
  const rows = await get('/productos')
  assert.ok(Array.isArray(rows))
  assert.ok(rows.length > 0)
  assert.ok(rows.every(row => row.activo && row.categoria_activa))
})

test('catálogo público: excluye producto inactivo y producto de categoría oculta', async () => {
  const rows = await get(`/productos?buscar=${prefix}`)
  assert.deepEqual(rows.map(row => row.id_producto).sort((a, b) => a - b), [products.disponible, products.agotado].sort((a, b) => a - b))
})

test('filtro por categoría válida: devuelve únicamente sus productos visibles', async () => {
  const rows = await get(`/productos?categoria=${categories.activa}`)
  assert.deepEqual(rows.map(row => row.id_producto).sort((a, b) => a - b), [products.disponible, products.agotado].sort((a, b) => a - b))
  assert.ok(rows.every(row => row.id_categoria === categories.activa))
})

test('producto agotado: sigue visible en listado y detalle con disponibilidad cero', async () => {
  const rows = await get(`/productos?categoria=${categories.activa}`)
  const listed = rows.find(row => row.id_producto === products.agotado)
  assert.ok(listed)
  for (const product of [listed, await get(`/productos/${products.agotado}`)]) {
    assert.equal(product.stock, 0)
    assert.equal(product.stock_disponible, 0)
    assert.equal(product.precio, '1250.15')
  }
})

for (const category of ['vacia', 'inactiva']) {
  test(`filtro por categoría ${category}: responde 200 con una lista vacía`, async () => {
    assert.deepEqual(await get(`/productos?categoria=${categories[category]}`), [])
  })
}

test('categoría inexistente y búsqueda sin coincidencias: listas vacías válidas', async () => {
  assert.deepEqual(await get('/productos?categoria=2147483647'), [])
  assert.deepEqual(await get(`/productos?buscar=sin-coincidencias-${prefix}`), [])
})

for (const value of ['', 'abc', '0', '-1', '1.5', '2147483648']) {
  test(`filtro de categoría ${JSON.stringify(value)}: responde 400`, async () => {
    await get(`/productos?categoria=${encodeURIComponent(value)}`, 400)
  })
}

test('filtro de categoría repetido: responde 400 incluso si los valores coinciden', async () => {
  await get(`/productos?categoria=${categories.activa}&categoria=${categories.activa}`, 400)
})

for (const value of ['abc', '0', '-1', '1.5', '2147483648']) {
  test(`detalle con ID ${JSON.stringify(value)}: responde 400`, async () => {
    await get(`/productos/${value}`, 400)
  })
}

test('detalle con ID válido inexistente: responde 404', async () => {
  await get('/productos/2147483647', 404)
})

for (const key of ['inactivo', 'categoriaOculta']) {
  test(`detalle de producto ${key}: responde 404`, async () => {
    await get(`/productos/${products[key]}`, 404)
  })
}

import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { before, after, beforeEach, afterEach, test } from 'node:test'
import { pool } from '../src/db/pool.js'
import { env } from '../src/config/env.js'

if (!env.database.name.endsWith('_test') || !/^test_[a-f0-9]{32}$/.test(env.database.schema)) {
  throw new Error('Usá npm run test:integration: las restricciones requieren un esquema aislado')
}

// Manifiesto independiente del catálogo de PostgreSQL: si se elimina una regla,
// su prueba debe fallar, no desaparecer junto con la regla.
const tables = {
  roles: { key: 'id_rol', required: ['id_rol', 'nombre'] },
  usuarios: { key: 'id_usuario', required: ['id_usuario', 'id_rol', 'nombre', 'apellido', 'email', 'password_hash', 'fecha_nacimiento', 'activo', 'creado_en'] },
  categorias: { key: 'id_categoria', required: ['id_categoria', 'nombre', 'activo', 'creado_en'] },
  productos: { key: 'id_producto', required: ['id_producto', 'id_categoria', 'nombre', 'presentacion_ml', 'precio', 'contiene_alcohol', 'porcentaje_alcohol', 'stock', 'activo', 'creado_en', 'actualizado_en'] },
  pedidos: { key: 'id_pedido', required: ['id_pedido', 'id_usuario', 'fecha', 'estado', 'subtotal', 'total', 'confirma_mayoria_edad'] },
  detalles_pedido: { key: 'id_detalle', required: ['id_detalle', 'id_pedido', 'id_producto', 'cantidad', 'precio_unitario', 'producto_nombre', 'presentacion_ml'] },
  reservas_stock: { key: 'id_reserva', required: ['id_reserva', 'id_pedido', 'id_producto', 'cantidad', 'estado', 'vence_en', 'creado_en'] },
  pagos: { key: 'id_pago', required: ['id_pago', 'id_pedido', 'fecha', 'metodo', 'estado', 'monto'] },
  entregas: { key: 'id_entrega', required: ['id_entrega', 'id_pedido', 'tipo', 'estado', 'calle', 'numero', 'ciudad', 'codigo_postal', 'costo'] },
  sesiones: { key: 'token_hash', required: ['token_hash', 'id_usuario', 'creado_en', 'vence_en'] },
  schema_migrations: { key: 'name', required: ['name', 'applied_at'] },
}
const fixture = Object.fromEntries(Object.keys(tables).map(table => [table, []]))
let client

// Tabla y columnas siempre provienen de las constantes de este archivo, no de la API.
async function insert(table, values, { remember = true, overrideIdentity = false } = {}) {
  const columns = Object.keys(values)
  const { rows } = await client.query(`INSERT INTO ${table} (${columns.join(', ')}) ${overrideIdentity ? 'OVERRIDING SYSTEM VALUE' : ''}
    VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`, Object.values(values))
  if (remember) fixture[table].push(rows[0])
  return rows[0]
}
// Para probar PK aislamos la clave que queremos romper: el resto de los
// valores únicos y relaciones deben seguir siendo válidos.
async function freshValues(table) {
  const values = { ...fixture[table][0] }
  delete values[tables[table].key]
  if (table === 'detalles_pedido') delete values.subtotal // Columna generada.
  if (table === 'roles') values.nombre = `sql-${randomUUID().slice(0, 20)}`
  if (table === 'categorias') values.nombre = `SQL ${randomUUID()}`
  if (table === 'usuarios') values.email = `sql-${randomUUID()}@example.test`
  if (table === 'pedidos') values.idempotency_key = randomUUID()
  if (table === 'detalles_pedido' || table === 'reservas_stock') values.id_producto = fixture.productos[1].id_producto
  if (table === 'reservas_stock') await insert('detalles_pedido', await freshValues('detalles_pedido'), { remember: false })
  if (table === 'pagos' || table === 'entregas') {
    const order = await insert('pedidos', await freshValues('pedidos'), { remember: false })
    values.id_pedido = order.id_pedido
  }
  if (table === 'pagos') values.referencia_simulada = randomUUID()
  return values
}

async function update(table, values, row = 0) {
  const columns = Object.keys(values)
  return client.query(`UPDATE ${table} SET ${columns.map((column, i) => `${column}=$${i + 1}`).join(', ')}
    WHERE ${tables[table].key}=$${columns.length + 1} RETURNING *`, [...Object.values(values), fixture[table][row][tables[table].key]])
}
function pgError(code, table, details = {}) {
  return error => {
    assert.equal(error.code, code, error.message)
    if (table) assert.equal(error.table, table)
    for (const [field, value] of Object.entries(details)) assert.equal(error[field], value)
    return true
  }
}

before(async () => {
  client = await pool.connect()
  const { rows } = await client.query('SELECT current_database() AS database, current_schema() AS schema')
  assert.equal(rows[0].database, env.database.name)
  assert.equal(rows[0].schema, env.database.schema)
  await client.query('BEGIN')
  for (let index = 0; index < 2; index++) {
    const suffix = randomUUID()
    const role = await insert('roles', { nombre: `sql-${suffix.slice(0, 20)}` })
    const category = await insert('categorias', { nombre: `SQL ${suffix}` })
    const user = await insert('usuarios', { id_rol: role.id_rol, nombre: 'SQL', apellido: 'Prueba',
      email: `sql-${suffix}@example.test`, password_hash: 'hash-ficticio-solo-para-restricciones', fecha_nacimiento: '1990-01-01' })
    const product = await insert('productos', { id_categoria: category.id_categoria, nombre: `Bebida SQL ${suffix}`,
      presentacion_ml: 500, precio: '50.25', stock: 20 })
    const order = await insert('pedidos', { id_usuario: user.id_usuario, subtotal: '100.50', total: '1100.50',
      idempotency_key: `sql-${suffix}`, vence_en: '2030-01-01T12:30:00Z' })
    await insert('detalles_pedido', { id_pedido: order.id_pedido, id_producto: product.id_producto, cantidad: 2,
      precio_unitario: '50.25', producto_nombre: product.nombre, presentacion_ml: product.presentacion_ml })
    await insert('reservas_stock', { id_pedido: order.id_pedido, id_producto: product.id_producto, cantidad: 2,
      creado_en: '2030-01-01T12:00:00Z', vence_en: '2030-01-01T12:30:00Z' })
    await insert('pagos', { id_pedido: order.id_pedido, estado: 'aprobado', monto: '1100.50', referencia_simulada: suffix })
    await insert('entregas', { id_pedido: order.id_pedido, tipo: 'inmediata', calle: 'Prueba', numero: '123',
      ciudad: 'CABA', codigo_postal: '1000', costo: '1000.00' })
    await insert('sesiones', { token_hash: randomBytes(32).toString('hex'), id_usuario: user.id_usuario, vence_en: '2030-01-01T20:00:00Z' })
    await insert('schema_migrations', { name: `prueba-sql-${suffix}` })
  }
})

// Un rechazo SQL aborta la transacción hasta volver al savepoint. Cada caso
// comienza con los mismos datos, incluso cuando el caso anterior debe fallar.
beforeEach(async () => { await client.query('SAVEPOINT caso') })
afterEach(async () => {
  await client.query('ROLLBACK TO SAVEPOINT caso')
  await client.query('RELEASE SAVEPOINT caso')
})
after(async () => {
  if (client) {
    try { await client.query('ROLLBACK') } finally { client.release() }
  }
  await pool.end()
})

test('SQL: acepta un conjunto completo de registros y relaciones válidas', async () => {
  for (const [table, { key }] of Object.entries(tables)) {
    const { rowCount } = await client.query(`SELECT 1 FROM ${table} WHERE ${key}=$1 OR ${key}=$2`, fixture[table].map(row => row[key]))
    assert.equal(rowCount, 2, table)
  }
})

for (const [table, { key, required }] of Object.entries(tables)) {
  const identity = key.startsWith('id_')
  test(`SQL PK: ${table} rechaza una clave primaria repetida`, async () => {
    const values = { ...await freshValues(table), [key]: fixture[table][1][key] }
    // INSERT permite OVERRIDING SYSTEM VALUE para probar la PK aun con IDs
    // GENERATED ALWAYS. UPDATE no lo permite y fallaría antes de llegar a la PK.
    await assert.rejects(insert(table, values, { remember: false, overrideIdentity: identity }),
      pgError('23505', table, { constraint: `${table}_pkey` }))
  })
  if (identity) {
    test(`SQL IDENTITY: ${table} impide asignar un ID manual mediante UPDATE`, async () => {
      await assert.rejects(update(table, { [key]: fixture[table][1][key] }), pgError('428C9'))
    })
  }
  for (const column of required) {
    test(`SQL NOT NULL: ${table}.${column} rechaza null`, async () => {
      if (identity && column === key) {
        const values = { ...await freshValues(table), [key]: null }
        await assert.rejects(insert(table, values, { remember: false, overrideIdentity: true }), pgError('23502', table, { column }))
      } else {
        await assert.rejects(update(table, { [column]: null }), pgError('23502', table, { column }))
      }
    })
  }
}

const foreignKeys = [
  ['usuarios', 'id_rol'], ['productos', 'id_categoria'], ['pedidos', 'id_usuario'],
  ['detalles_pedido', 'id_pedido'], ['detalles_pedido', 'id_producto'],
  ['reservas_stock', 'id_pedido'], ['reservas_stock', 'id_producto'],
  ['pagos', 'id_pedido'], ['entregas', 'id_pedido'], ['sesiones', 'id_usuario'],
]
for (const [table, column] of foreignKeys) {
  test(`SQL FK: ${table}.${column} rechaza una referencia inexistente`, async () => {
    // Quitar solo el hijo temporal aísla la FK saliente del detalle; la
    // protección contra borrar detalles reservados se prueba por separado.
    if (table === 'detalles_pedido') await client.query('DELETE FROM reservas_stock WHERE id_reserva=$1', [fixture.reservas_stock[0].id_reserva])
    await assert.rejects(update(table, { [column]: -1 }), pgError('23503', table, { constraint: `${table}_${column}_fkey` }))
  })
}

test('SQL FK compuesta: no permite reservar un producto que no pertenece al detalle del pedido', async () => {
  // El producto y el pedido existen, pero esa pareja no existe en detalles_pedido.
  await assert.rejects(update('reservas_stock', { id_producto: fixture.productos[1].id_producto }),
    pgError('23503', 'reservas_stock', { constraint: 'fk_reserva_detalle' }))
})

for (const [table, column] of [['roles', 'nombre'], ['categorias', 'nombre'], ['usuarios', 'email'], ['pagos', 'id_pedido'],
  ['pagos', 'referencia_simulada'], ['entregas', 'id_pedido']]) {
  test(`SQL UNIQUE: ${table}.${column} no permite repetir el valor`, async () => {
    await assert.rejects(update(table, { [column]: fixture[table][1][column] }), pgError('23505', table))
  })
}
for (const table of ['detalles_pedido', 'reservas_stock']) {
  test(`SQL UNIQUE: ${table} no duplica producto dentro del pedido`, async () => {
    await assert.rejects(update(table, { id_pedido: fixture[table][1].id_pedido, id_producto: fixture[table][1].id_producto }), pgError('23505', table))
  })
}
test('SQL UNIQUE: email normalizado ignora mayúsculas y espacios externos', async () => {
  await assert.rejects(update('usuarios', { email: ` ${fixture.usuarios[1].email.toUpperCase()} ` }),
    pgError('23505', 'usuarios', { constraint: 'usuarios_email_normalizado_key' }))
})
test('SQL UNIQUE: la clave de checkout no se puede repetir para el mismo cliente', async () => {
  await assert.rejects(update('pedidos', { id_usuario: fixture.pedidos[1].id_usuario, idempotency_key: fixture.pedidos[1].idempotency_key }),
    pgError('23505', 'pedidos', { constraint: 'pedidos_idempotencia_key' }))
})
test('SQL UNIQUE: distintos clientes sí pueden usar la misma clave de checkout', async () => {
  const { rows } = await update('pedidos', { idempotency_key: fixture.pedidos[1].idempotency_key })
  assert.equal(rows[0].idempotency_key, fixture.pedidos[1].idempotency_key)
})

const invalidChecks = [
  ['productos', { presentacion_ml: 0 }, 'presentación cero'],
  ['productos', { presentacion_ml: -1 }, 'presentación negativa'],
  ['productos', { precio: '0.00' }, 'precio cero'],
  ['productos', { precio: '-0.01' }, 'precio negativo'],
  ['productos', { stock: -1 }, 'stock negativo'],
  ['productos', { contiene_alcohol: false, porcentaje_alcohol: '1.00' }, 'porcentaje en bebida sin alcohol'],
  ['productos', { contiene_alcohol: true, porcentaje_alcohol: '0.00' }, 'alcohol con porcentaje cero'],
  ['productos', { contiene_alcohol: true, porcentaje_alcohol: '-0.01' }, 'alcohol con porcentaje negativo'],
  ['productos', { contiene_alcohol: true, porcentaje_alcohol: '100.01' }, 'alcohol por encima de 100'],
  ['pedidos', { subtotal: '-0.01' }, 'subtotal negativo'],
  ['pedidos', { total: '100.49' }, 'total menor que subtotal'],
  ['pedidos', { estado: 'inventado' }, 'estado de pedido desconocido'],
  ['detalles_pedido', { cantidad: 0 }, 'cantidad cero'],
  ['detalles_pedido', { cantidad: -1 }, 'cantidad negativa'],
  ['detalles_pedido', { precio_unitario: '0.00' }, 'precio unitario cero'],
  ['detalles_pedido', { precio_unitario: '-0.01' }, 'precio unitario negativo'],
  ['reservas_stock', { cantidad: 0 }, 'cantidad cero'],
  ['reservas_stock', { cantidad: -1 }, 'cantidad negativa'],
  ['reservas_stock', { estado: 'consumida' }, 'estado antiguo consumida'],
  ['reservas_stock', { vence_en: '2030-01-01T12:00:00Z' }, 'vencimiento igual a creación'],
  ['reservas_stock', { vence_en: '2030-01-01T11:59:59Z' }, 'vencimiento anterior a creación'],
  ['pagos', { metodo: 'tarjeta_real' }, 'método distinto de simulado'],
  ['pagos', { estado: 'inventado' }, 'estado de pago desconocido'],
  ['pagos', { monto: '0.00' }, 'monto cero'],
  ['pagos', { monto: '-0.01' }, 'monto negativo'],
  ['entregas', { tipo: 'retiro' }, 'modalidad desconocida'],
  ['entregas', { estado: 'inventado' }, 'estado de entrega desconocido'],
  ['entregas', { costo: '-0.01' }, 'envío negativo'],
  ['entregas', { tipo: 'inmediata', fecha_programada: '2030-01-02' }, 'fecha en entrega inmediata'],
  ['entregas', { tipo: 'inmediata', franja_horaria: '09:00-13:00' }, 'franja en entrega inmediata'],
  ['entregas', { tipo: 'programada' }, 'programada sin fecha ni franja'],
  ['entregas', { tipo: 'programada', fecha_programada: '2030-01-02' }, 'programada sin franja'],
  ['entregas', { tipo: 'programada', franja_horaria: '09:00-13:00' }, 'programada sin fecha'],
  ['entregas', { tipo: 'programada', fecha_programada: '2030-01-02', franja_horaria: '' }, 'franja vacía'],
  ['entregas', { tipo: 'programada', fecha_programada: '2030-01-02', franja_horaria: '   ' }, 'franja con espacios'],
]
for (const [table, changes, label] of invalidChecks) {
  test(`SQL CHECK: ${table} rechaza ${label}`, async () => {
    await assert.rejects(update(table, changes), pgError('23514', table))
  })
}

const validBoundaries = [
  ['productos', { presentacion_ml: 1, precio: '0.01', stock: 0 }, 'mínimos positivos y stock agotado'],
  ['productos', { contiene_alcohol: false, porcentaje_alcohol: '0.00' }, 'bebida sin alcohol'],
  ['productos', { contiene_alcohol: true, porcentaje_alcohol: '0.01' }, 'mínimo porcentaje positivo'],
  ['productos', { contiene_alcohol: true, porcentaje_alcohol: '100.00' }, 'porcentaje 100'],
  ['pedidos', { subtotal: '0.00', total: '0.00' }, 'totales cero válidos en SQL'],
  ['pedidos', { total: '100.50' }, 'total igual al subtotal'],
  ['detalles_pedido', { cantidad: 1, precio_unitario: '0.01' }, 'detalle mínimo'],
  ['reservas_stock', { cantidad: 1, vence_en: '2030-01-01T12:00:00.001Z' }, 'reserva positiva con plazo posterior'],
  ['pagos', { monto: '0.01', metodo: 'simulado' }, 'pago mínimo simulado'],
  ['entregas', { tipo: 'inmediata', costo: '0.00' }, 'inmediata con envío gratuito'],
  ['entregas', { tipo: 'programada', fecha_programada: '2030-01-02', franja_horaria: '09:00-13:00' }, 'programada completa'],
]
for (const [table, changes, label] of validBoundaries) {
  test(`SQL límites válidos: ${table} acepta ${label}`, async () => {
    const { rowCount } = await update(table, changes)
    assert.equal(rowCount, 1)
  })
}

const validStates = {
  pedidos: ['pendiente_pago', 'confirmado', 'en_preparacion', 'enviado', 'entregado', 'cancelado', 'vencido'],
  reservas_stock: ['activa', 'confirmada', 'liberada', 'vencida'],
  pagos: ['pendiente', 'aprobado', 'rechazado'],
  entregas: ['pendiente', 'en_preparacion', 'en_camino', 'entregada', 'cancelada'],
}
for (const [table, states] of Object.entries(validStates)) {
  test(`SQL estados válidos: ${table} admite todos los estados del alcance`, async () => {
    for (const estado of states) assert.equal((await update(table, { estado })).rows[0].estado, estado)
  })
}

test('SQL subtotal generado: calcula y recalcula cantidad por precio sin perder centavos', async () => {
  assert.equal(fixture.detalles_pedido[0].subtotal, '100.50')
  const { rows } = await update('detalles_pedido', { cantidad: 3, precio_unitario: '0.10' })
  assert.equal(rows[0].subtotal, '0.30')
})
test('SQL subtotal generado: no permite imponer un importe manual', async () => {
  await assert.rejects(update('detalles_pedido', { subtotal: '1.00' }), pgError('428C9'))
})
test('SQL opcionales: conserva campos nulos e idempotencia nula de pedidos históricos', async () => {
  for (const [table, columns] of [
    ['roles', ['descripcion']], ['usuarios', ['telefono']], ['categorias', ['descripcion']],
    ['productos', ['marca', 'descripcion', 'imagen_url']], ['pedidos', ['vence_en', 'idempotency_key']],
    ['pagos', ['referencia_simulada']], ['entregas', ['piso_departamento', 'referencias', 'fecha_programada', 'franja_horaria']],
  ]) {
    const changes = Object.fromEntries(columns.map(column => [column, null]))
    for (let index = 0; index < 2; index++) {
      const { rows } = await update(table, changes, index)
      for (const column of columns) assert.equal(rows[0][column], null)
    }
  }
})

for (const table of ['roles', 'usuarios', 'categorias', 'productos', 'pedidos', 'detalles_pedido']) {
  test(`SQL historial: impide borrar ${table} mientras tenga referencias`, async () => {
    const key = tables[table].key
    await assert.rejects(client.query(`DELETE FROM ${table} WHERE ${key}=$1`, [fixture[table][0][key]]), pgError('23503'))
  })
}
test('SQL sesiones: borrar una cuenta sin compras elimina sus sesiones por cascada', async () => {
  const { rows } = await client.query(`INSERT INTO usuarios(id_rol, nombre, apellido, email, password_hash, fecha_nacimiento)
    VALUES ($1, 'Sin', 'Compras', $2, 'hash-ficticio', '1990-01-01') RETURNING id_usuario`,
  [fixture.roles[0].id_rol, `sin-compras-${randomUUID()}@example.test`])
  const userId = rows[0].id_usuario
  const hashes = [randomBytes(32).toString('hex'), randomBytes(32).toString('hex')]
  for (const hash of hashes) await client.query("INSERT INTO sesiones(token_hash,id_usuario,vence_en) VALUES ($1,$2,'2030-01-01')", [hash, userId])
  await client.query('DELETE FROM usuarios WHERE id_usuario=$1', [userId])
  assert.equal((await client.query('SELECT 1 FROM sesiones WHERE token_hash=ANY($1::text[])', [hashes])).rowCount, 0)
  assert.equal((await client.query('SELECT 1 FROM sesiones WHERE token_hash=$1', [fixture.sesiones[0].token_hash])).rowCount, 1)
})

test('SQL rollback: deshace un cambio anterior si falla una operación relacionada', async () => {
  const id = fixture.productos[0].id_producto
  await client.query('SAVEPOINT compra')
  await update('productos', { stock: 19 })
  await assert.rejects(update('pagos', { monto: '-1.00' }), pgError('23514', 'pagos'))
  await client.query('ROLLBACK TO SAVEPOINT compra')
  assert.equal((await client.query('SELECT stock FROM productos WHERE id_producto=$1', [id])).rows[0].stock, 20)
})

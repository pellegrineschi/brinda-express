import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { createApp } from '../src/app.js'
import { pool } from '../src/db/pool.js'
import { env } from '../src/config/env.js'
import { tokenHash } from '../src/middleware/auth.js'

if (!env.database.name.endsWith('_test') || !/^test_[a-f0-9]{32}$/.test(env.database.schema)) {
  throw new Error('Las pruebas de escritura requieren npm run test:integration y su esquema aislado')
}
let server, base, admin, customer, other, minor, category
const password = ' Una contraseña larga con espacios '
const delivery = { tipo: 'inmediata', calle: 'Prueba', numero: '123', ciudad: 'CABA', codigo_postal: '1000' }
const purchase = { entrega: delivery }
async function api(method, path, body, token, headers = {}) {
  const response = await fetch(`${base}${path}`, { method, headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) })
  return { status: response.status, body: response.status === 204 ? null : await response.json() }
}
function ok(result, status = 200) {
  assert.equal(result.status, status, JSON.stringify(result.body))
  return result.body?.data
}
async function account(birth = '1995-01-01') {
  const email = `${randomUUID()}@example.test`
  const user = ok(await api('POST','/auth/registro', { nombre: 'Prueba', apellido: 'API', email, password, fechaNacimiento: birth, telefono: '1100000000' }),201)
  const login = ok(await api('POST','/auth/login', { email, password }))
  return { ...user, email, token: login.token }
}
async function product(changes = {}) {
  return ok(await api('POST','/admin/productos', { id_categoria: category, nombre: `Bebida ${randomUUID()}`, presentacion_ml: 500,
    precio: '1250.15', stock: 10, ...changes }, admin.token),201)
}
async function putCart(user, productId, quantity = 1) {
  return ok(await api('PUT',`/carrito/items/${productId}`,{ cantidad: quantity },user.token))
}
async function order(user, productId, body = purchase, quantity = 1, key = randomUUID()) {
  await api('DELETE','/carrito',undefined,user.token)
  await putCart(user, productId, quantity)
  return ok(await api('POST','/pedidos',body,user.token,{ 'Idempotency-Key': key }),201)
}
async function readProduct(productId) { return ok(await api('GET',`/productos/${productId}`)) }
async function expire(orderId) {
  await pool.query("UPDATE reservas_stock SET creado_en=clock_timestamp()-INTERVAL '31 minutes', vence_en=clock_timestamp()-INTERVAL '1 second' WHERE id_pedido=$1",[orderId])
  await pool.query("UPDATE pedidos SET vence_en=clock_timestamp()-INTERVAL '1 second' WHERE id_pedido=$1",[orderId])
}

before(async () => {
  server = await new Promise((resolve, reject) => {
    const listening = createApp().listen(0,'127.0.0.1',() => resolve(listening))
    listening.once('error',reject)
  })
  base = `http://127.0.0.1:${server.address().port}/api`
  admin = await account()
  await pool.query("UPDATE usuarios SET id_rol=(SELECT id_rol FROM roles WHERE nombre='administrador') WHERE id_usuario=$1", [admin.id_usuario])
  customer = await account()
  other = await account()
  minor = await account('2015-01-01')
  category = ok(await api('POST','/admin/categorias',{ nombre: `Pruebas ${randomUUID()}` },admin.token),201).id_categoria
})
after(async () => {
  if (server) await new Promise(resolve => server.close(resolve))
  await pool.end()
})

test('registro: normaliza email, no permite elegir rol ni repetir correos, incluso simultáneamente', async () => {
  const payload = { nombre: '  Test ', apellido: ' API ', email: `NEW.${randomUUID()}@EXAMPLE.TEST`, password, fechaNacimiento: '2000-01-01', telefono: '111' }
  const results = await Promise.all([api('POST','/auth/registro',payload),api('POST','/auth/registro',{ ...payload,email: ` ${payload.email.toLowerCase()} ` })])
  assert.deepEqual(results.map(r=>r.status).sort(),[201,409])
  const user = results.find(r=>r.status===201).body.data
  assert.equal(user.nombre,'Test')
  assert.equal(user.email,payload.email.toLowerCase())
  assert.equal(user.password_hash,undefined)
  assert.equal((await api('POST','/auth/registro',{ ...payload, rol:'administrador' })).status,400)
  assert.equal((await api('POST','/auth/registro',{ ...payload,telefono:'' })).status,400)
})
test('login: preserva contraseña, token no se guarda en claro, permisos y logout', async () => {
  assert.equal((await api('POST','/auth/login',{ email:customer.email,password:password.trim() })).status,401)
  const session = ok(await api('POST','/auth/login',{ email:customer.email.toUpperCase(),password }))
  assert.match(session.token,/^[a-f0-9]{64}$/)
  const saved = await pool.query('SELECT token_hash FROM sesiones WHERE token_hash=$1',[tokenHash(session.token)])
  assert.equal(saved.rowCount,1)
  assert.notEqual(saved.rows[0].token_hash,session.token)
  assert.equal(ok(await api('GET','/auth/me',undefined,session.token)).rol,'cliente')
  assert.equal((await api('GET','/admin/productos',undefined,session.token)).status,403)
  assert.equal((await api('GET','/carrito')).status,401)
  assert.equal((await api('GET','/carrito',undefined,'inventado')).status,401)
  assert.equal((await api('GET','/carrito',undefined,admin.token)).status,403)
  assert.equal((await api('POST','/auth/logout',undefined,session.token)).status,204)
  assert.equal((await api('GET','/auth/me',undefined,session.token)).status,401)
})
test('sesiones vencidas y cuentas desactivadas no pueden ingresar', async () => {
  const user = await account()
  await pool.query('UPDATE usuarios SET activo=false WHERE id_usuario=$1',[user.id_usuario])
  assert.equal((await api('GET','/auth/me',undefined,user.token)).status,401)
  assert.equal((await api('POST','/auth/login',{ email:user.email,password })).status,401)
  await pool.query('UPDATE usuarios SET activo=true WHERE id_usuario=$1',[user.id_usuario])
  await pool.query("UPDATE sesiones SET vence_en=clock_timestamp()-INTERVAL '1 second' WHERE token_hash=$1",[tokenHash(user.token)])
  assert.equal((await api('GET','/auth/me',undefined,user.token)).status,401)
})
test('catálogo: CRUD, filtros literales, importes válidos, baja lógica y categoría inactiva', async () => {
  const p = await product({ nombre: 'Especial % agua', marca:'Prueba' })
  const list = ok(await api('GET',`/productos?categoria=${category}&buscar=%25&alcohol=false`))
  assert.ok(list.some(row=>row.id_producto===p.id_producto))
  assert.equal(ok(await api('GET','/productos?buscar=%27%20OR%201%3D1')).length,0)
  for (const query of ['categoria=0','categoria=1&categoria=2','alcohol=algo','limit=101','offset=-1']) assert.equal((await api('GET',`/productos?${query}`)).status,400)
  for (const changes of [{precio:-1},{precio:'10.999'},{stock:-1},{contiene_alcohol:true},{imagen_url:'javascript:alert(1)'},{id_categoria:2147483647}]) {
    assert.equal((await api('PATCH',`/admin/productos/${p.id_producto}`,changes,admin.token)).status,400)
  }
  ok(await api('PATCH',`/admin/productos/${p.id_producto}`,{ precio:'1300.50',stock:12 },admin.token))
  assert.equal((await readProduct(p.id_producto)).precio,'1300.50')
  ok(await api('DELETE',`/admin/productos/${p.id_producto}`,undefined,admin.token))
  assert.equal((await api('GET',`/productos/${p.id_producto}`)).status,404)
  ok(await api('PATCH',`/admin/productos/${p.id_producto}`,{ activo:true },admin.token))
  const cat = ok(await api('POST','/admin/categorias',{nombre:randomUUID()},admin.token),201)
  ok(await api('PATCH',`/admin/productos/${p.id_producto}`,{id_categoria:cat.id_categoria},admin.token))
  ok(await api('DELETE',`/admin/categorias/${cat.id_categoria}`,undefined,admin.token))
  assert.equal((await api('GET',`/productos/${p.id_producto}`)).status,404)
  ok(await api('PATCH',`/admin/categorias/${cat.id_categoria}`,{activo:true},admin.token))
  assert.equal((await readProduct(p.id_producto)).activo,true)
})
test('carrito: cantidad absoluta, totales exactos, aislamiento por sesión y no reserva', async () => {
  const p = await product()
  await api('DELETE','/carrito',undefined,customer.token)
  const cart = await putCart(customer,p.id_producto,2)
  assert.equal(cart.subtotal,'2500.30')
  assert.equal(cart.costo_envio,'1000.00')
  assert.equal(cart.total,'3500.30')
  await putCart(customer,p.id_producto,2)
  assert.equal(ok(await api('GET','/carrito',undefined,customer.token)).items[0].cantidad,2)
  const session = ok(await api('POST','/auth/login',{email:customer.email,password}))
  assert.equal(ok(await api('GET','/carrito',undefined,session.token)).items.length,0)
  assert.equal((await readProduct(p.id_producto)).stock_reservado,0)
  assert.equal((await api('PUT',`/carrito/items/${p.id_producto}`,{cantidad:11},customer.token)).status,409)
  assert.equal((await api('PUT',`/carrito/items/${p.id_producto}`,{cantidad:'2'},customer.token)).status,400)
  ok(await api('DELETE',`/carrito/items/${p.id_producto}`,undefined,customer.token))
  assert.equal(ok(await api('GET','/carrito',undefined,customer.token)).total,'0.00')
})
test('checkout: reserva 30 minutos, congela precios y envío, vacía carrito y respeta idempotencia', async () => {
  const p = await product()
  const key = randomUUID()
  const pending = await order(customer,p.id_producto,purchase,2,key)
  assert.equal(pending.estado,'pendiente_pago')
  assert.equal(pending.total,'3500.30')
  assert.equal(pending.entrega.costo,'1000.00')
  assert.ok(pending.segundos_restantes>=1790 && pending.segundos_restantes<=1800)
  assert.equal(pending.aviso_vencimiento,false)
  assert.equal((await readProduct(p.id_producto)).stock_disponible,8)
  assert.equal((await readProduct(p.id_producto)).stock,10)
  assert.equal(ok(await api('GET','/carrito',undefined,customer.token)).items.length,0)
  const retry = ok(await api('POST','/pedidos',purchase,customer.token,{'Idempotency-Key':key}))
  assert.equal(retry.id_pedido,pending.id_pedido)
  assert.equal(retry.vence_en,pending.vence_en)
  ok(await api('PATCH',`/admin/productos/${p.id_producto}`,{precio:'9999.00',nombre:'Nombre nuevo'},admin.token))
  const saved = ok(await api('GET',`/pedidos/${pending.id_pedido}`,undefined,customer.token))
  assert.equal(saved.total,'3500.30')
  assert.equal(saved.items[0].producto_nombre,p.nombre)
  assert.equal((await api('PATCH',`/admin/productos/${p.id_producto}`,{stock:1},admin.token)).status,409)
  assert.equal((await api('GET',`/pedidos/${pending.id_pedido}`,undefined,other.token)).status,404)
  assert.equal((await api('POST',`/pedidos/${pending.id_pedido}/pago`,{resultado:'aprobado'},other.token)).status,404)
  assert.equal((await api('POST',`/pedidos/${pending.id_pedido}/cancelar`,undefined,other.token)).status,404)
})
test('checkout: rechaza totales enviados por cliente, carrito vacío, sin clave y cambios de stock', async () => {
  const p = await product()
  await api('DELETE','/carrito',undefined,other.token)
  assert.equal((await api('POST','/pedidos',purchase,other.token,{'Idempotency-Key':randomUUID()})).status,400)
  await putCart(other,p.id_producto)
  assert.equal((await api('POST','/pedidos',purchase,other.token)).status,400)
  assert.equal((await api('POST','/pedidos',{...purchase,total:1},other.token,{'Idempotency-Key':randomUUID()})).status,400)
  ok(await api('PATCH',`/admin/productos/${p.id_producto}`,{stock:0},admin.token))
  assert.equal((await api('POST','/pedidos',purchase,other.token,{'Idempotency-Key':randomUUID()})).status,409)
  assert.equal(ok(await api('GET','/carrito',undefined,other.token)).puede_comprar,false)
})
test('alcohol: menor y adulto sin confirmación rechazados; adulto confirmado y menor sin alcohol aceptados', async () => {
  const p = await product({contiene_alcohol:true,porcentaje_alcohol:'5.00'})
  for (const [user,body] of [[minor,{...purchase,confirma_mayoria_edad:true}],[customer,purchase]]) {
    await api('DELETE','/carrito',undefined,user.token)
    await putCart(user,p.id_producto)
    assert.equal((await api('POST','/pedidos',body,user.token,{'Idempotency-Key':randomUUID()})).status,403)
  }
  assert.equal((await order(customer,p.id_producto,{...purchase,confirma_mayoria_edad:true})).estado,'pendiente_pago')
  const juice = await product()
  assert.equal((await order(minor,juice.id_producto)).estado,'pendiente_pago')
})
test('entrega programada: guarda fecha y franja y rechaza fechas vencidas', async () => {
  const p = await product()
  const tomorrow = new Date(Date.now()+86400000).toISOString().slice(0,10)
  const o = await order(other,p.id_producto,{entrega:{...delivery,tipo:'programada',fecha_programada:tomorrow,franja_horaria:'13:00-17:00'}})
  assert.equal(o.entrega.fecha_programada,tomorrow)
  await putCart(other,p.id_producto)
  assert.equal((await api('POST','/pedidos',{entrega:{...delivery,tipo:'programada',fecha_programada:'2000-01-01',franja_horaria:'13:00-17:00'}},other.token,{'Idempotency-Key':randomUUID()})).status,400)
})
test('pago aprobado simultáneo: descuenta una sola vez y no admite cambiar el resultado', async () => {
  const p = await product()
  const o = await order(customer,p.id_producto,purchase,2)
  const results = await Promise.all([1,2,3].map(()=>api('POST',`/pedidos/${o.id_pedido}/pago`,{resultado:'aprobado'},customer.token)))
  for (const r of results) assert.equal(ok(r).estado,'confirmado')
  assert.equal((await readProduct(p.id_producto)).stock,8)
  assert.equal((await readProduct(p.id_producto)).stock_reservado,0)
  assert.equal((await pool.query('SELECT * FROM pagos WHERE id_pedido=$1',[o.id_pedido])).rowCount,1)
  assert.equal((await api('POST',`/pedidos/${o.id_pedido}/pago`,{resultado:'rechazado'},customer.token)).status,409)
  assert.equal((await api('POST',`/pedidos/${o.id_pedido}/cancelar`,undefined,customer.token)).status,409)
})
test('pago rechazado y cancelación liberan reservas sin descontar stock', async () => {
  const p = await product()
  const o = await order(other,p.id_producto,purchase,3)
  const rejected = ok(await api('POST',`/pedidos/${o.id_pedido}/pago`,{resultado:'rechazado'},other.token))
  assert.equal(rejected.estado,'cancelado')
  assert.equal(rejected.entrega.estado,'cancelada')
  assert.equal((await readProduct(p.id_producto)).stock_disponible,10)
  ok(await api('POST',`/pedidos/${o.id_pedido}/pago`,{resultado:'rechazado'},other.token))
  const o2 = await order(other,p.id_producto)
  ok(await api('POST',`/pedidos/${o2.id_pedido}/cancelar`,undefined,other.token))
  ok(await api('POST',`/pedidos/${o2.id_pedido}/cancelar`,undefined,other.token))
  assert.equal((await readProduct(p.id_producto)).stock,10)
  assert.equal((await readProduct(p.id_producto)).stock_reservado,0)
})
test('vencimiento: aviso, plazo inmutable, libera stock y rechaza pago tardío con 410', async () => {
  const p = await product()
  const o = await order(customer,p.id_producto)
  await pool.query("UPDATE pedidos SET vence_en=clock_timestamp()+INTERVAL '4 minutes' WHERE id_pedido=$1",[o.id_pedido])
  assert.equal(ok(await api('GET',`/pedidos/${o.id_pedido}`,undefined,customer.token)).aviso_vencimiento,true)
  await expire(o.id_pedido)
  assert.equal((await api('POST',`/pedidos/${o.id_pedido}/pago`,{resultado:'aprobado'},customer.token)).status,410)
  const expired = ok(await api('GET',`/pedidos/${o.id_pedido}`,undefined,customer.token))
  assert.equal(expired.estado,'vencido')
  assert.equal(expired.segundos_restantes,0)
  assert.equal(expired.entrega.estado,'cancelada')
  assert.equal((await readProduct(p.id_producto)).stock_disponible,10)
  assert.equal((await pool.query('SELECT estado FROM reservas_stock WHERE id_pedido=$1',[o.id_pedido])).rows[0].estado,'vencida')
})
test('dos compradores de la última unidad: uno reserva y otro obtiene 409', async () => {
  const p = await product({stock:1})
  for (const user of [customer,other]) { await api('DELETE','/carrito',undefined,user.token); await putCart(user,p.id_producto) }
  const results = await Promise.all([customer,other].map(user=>api('POST','/pedidos',purchase,user.token,{'Idempotency-Key':randomUUID()})))
  assert.deepEqual(results.map(r=>r.status).sort(),[201,409])
  assert.equal((await readProduct(p.id_producto)).stock_disponible,0)
  assert.equal((await readProduct(p.id_producto)).stock,1)
})
test('checkout simultáneo con la misma clave crea un solo pedido', async () => {
  const p = await product()
  await api('DELETE','/carrito',undefined,customer.token)
  await putCart(customer,p.id_producto)
  const key = randomUUID()
  const results = await Promise.all([1,2].map(()=>api('POST','/pedidos',purchase,customer.token,{'Idempotency-Key':key})))
  assert.deepEqual(results.map(r=>r.status).sort(),[200,201])
  assert.equal(results[0].body.data.id_pedido,results[1].body.data.id_pedido)
  assert.equal((await readProduct(p.id_producto)).stock_reservado,1)
})
test('administración: estados en orden y entrega sincronizada; clientes no tienen acceso', async () => {
  const p = await product()
  const o = await order(customer,p.id_producto)
  assert.equal((await api('PATCH',`/admin/pedidos/${o.id_pedido}/estado`,{estado:'en_preparacion'},admin.token)).status,409)
  ok(await api('POST',`/pedidos/${o.id_pedido}/pago`,{resultado:'aprobado'},customer.token))
  assert.equal((await api('PATCH',`/admin/pedidos/${o.id_pedido}/estado`,{estado:'entregado'},admin.token)).status,409)
  assert.equal((await api('PATCH',`/admin/pedidos/${o.id_pedido}/estado`,{estado:'en_preparacion'},customer.token)).status,403)
  for (const [state,deliveryState] of [['en_preparacion','en_preparacion'],['enviado','en_camino'],['entregado','entregada']]) {
    const next = ok(await api('PATCH',`/admin/pedidos/${o.id_pedido}/estado`,{estado:state},admin.token))
    assert.equal(next.estado,state)
    assert.equal(next.entrega.estado,deliveryState)
  }
  assert.equal((await api('PATCH',`/admin/pedidos/${o.id_pedido}/estado`,{estado:'enviado'},admin.token)).status,409)
  assert.ok(ok(await api('GET','/pedidos',undefined,customer.token)).every(row=>row.id_usuario===customer.id_usuario))
  assert.ok(ok(await api('GET','/admin/pedidos',undefined,admin.token)).length>0)
  const users = ok(await api('GET','/admin/usuarios',undefined,admin.token))
  assert.ok(users.every(row=>row.password_hash===undefined))
})
test('API: JSON inválido, cuerpo grande, rutas inexistentes y configuración', async () => {
  const malformed = await fetch(`${base}/auth/registro`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{"nombre":'})
  assert.equal(malformed.status,400)
  assert.equal((await api('POST','/auth/registro',{nombre:'a'.repeat(40000)})).status,413)
  assert.equal((await api('GET','/ruta-que-no-existe')).status,404)
  assert.equal(ok(await api('GET','/configuracion')).costo_envio,'1000.00')
})

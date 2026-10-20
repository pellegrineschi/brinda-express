import { randomUUID } from 'node:crypto'
import { transaction } from '../../db/transaction.js'
import { env } from '../../config/env.js'
import { ensure } from '../../utils/errors.js'
import { isAdult } from '../../utils/dates.js'
import { cents, money } from '../../utils/validation.js'
import { cartSummary } from '../carrito/carrito.service.js'
import { expireOrders } from '../inventario/inventario.service.js'
import { readOrder } from './pedidos.repository.js'
import { validateCheckout, validateIdempotencyKey } from './pedidos.validation.js'

export async function checkout(user, snapshot, body, key) {
  validateIdempotencyKey(key)
  return transaction(async client => {
    await expireOrders(client)
    const existing = await client.query('SELECT id_pedido FROM pedidos WHERE id_usuario = $1 AND idempotency_key = $2', [user.id_usuario, key])
    if (existing.rowCount) return { order: await readOrder(existing.rows[0].id_pedido, user, client), reused: true }
    const { delivery, confirms } = validateCheckout(body)
    const cart = await cartSummary(snapshot, client)
    ensure(cart.items.length > 0, 400, 'El carrito está vacío')
    ensure(cart.puede_comprar, 409, 'Uno o más productos ya no tienen stock suficiente o están inactivos')
    if (cart.items.some(item => item.contiene_alcohol)) {
      ensure(isAdult(user.fecha_nacimiento) && confirms, 403, 'Para comprar alcohol debés ser mayor de 18 años y confirmarlo')
    }
    const { rows } = await client.query(`INSERT INTO pedidos(id_usuario, subtotal, total, vence_en, idempotency_key, confirma_mayoria_edad)
      VALUES ($1,$2,$3,clock_timestamp() + $4 * INTERVAL '1 minute',$5,$6) RETURNING id_pedido, vence_en`,
    [user.id_usuario, cart.subtotal, cart.total, env.reservationMinutes, key, confirms])
    const orderId = rows[0].id_pedido
    for (const item of cart.items) {
      await client.query(`INSERT INTO detalles_pedido(id_pedido,id_producto,cantidad,precio_unitario,producto_nombre,presentacion_ml)
        VALUES ($1,$2,$3,$4,$5,$6)`, [orderId,item.id_producto,item.cantidad,item.precio_unitario,item.nombre,item.presentacion_ml])
      await client.query('INSERT INTO reservas_stock(id_pedido,id_producto,cantidad,vence_en) VALUES ($1,$2,$3,$4)',
        [orderId,item.id_producto,item.cantidad,rows[0].vence_en])
    }
    await client.query(`INSERT INTO entregas(id_pedido,tipo,calle,numero,piso_departamento,ciudad,codigo_postal,referencias,costo,fecha_programada,franja_horaria)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [orderId,delivery.tipo,delivery.calle,delivery.numero,delivery.piso_departamento,delivery.ciudad,delivery.codigo_postal,delivery.referencias,
      money(env.deliveryCostCents),delivery.fecha_programada,delivery.franja_horaria])
    return { order: await readOrder(orderId, user, client), reused: false }
  }, { inventory: true })
}

export async function payOrder(orderId, user, outcome) {
  ensure(['aprobado', 'rechazado'].includes(outcome), 400, 'El resultado debe ser aprobado o rechazado')
  const result = await transaction(async client => {
    await expireOrders(client)
    const order = await readOrder(orderId, user, client)
    if (order.pago) {
      ensure(order.pago.estado === outcome, 409, 'Este pedido ya tiene un pago con otro resultado')
      return order
    }
    // Se devuelve el estado para confirmar la limpieza antes de informar el error HTTP.
    if (order.estado === 'vencido') return null
    ensure(order.estado === 'pendiente_pago', 409, 'El pedido no admite pagos')
    // El instante de aceptación del pago lo decide PostgreSQL, después de tomar el candado.
    const accepted = await client.query(`UPDATE pedidos SET estado = estado
      WHERE id_pedido = $1 AND vence_en > clock_timestamp() RETURNING id_pedido`, [orderId])
    if (!accepted.rowCount) { await expireOrders(client); return null }
    if (outcome === 'aprobado') {
      const reserved = await client.query("SELECT * FROM reservas_stock WHERE id_pedido = $1 AND estado = 'activa'", [orderId])
      ensure(reserved.rows.length === order.items.length && order.items.length > 0, 409, 'El pedido no tiene una reserva válida')
      for (const item of reserved.rows) {
        const updated = await client.query('UPDATE productos SET stock = stock - $1, actualizado_en = clock_timestamp() WHERE id_producto = $2 AND stock >= $1',
          [item.cantidad, item.id_producto])
        ensure(updated.rowCount, 409, 'No hay stock para confirmar el pago')
      }
    }
    await client.query('INSERT INTO pagos(id_pedido,estado,monto,referencia_simulada) VALUES ($1,$2,$3,$4)',
      [orderId,outcome,money(cents(order.total)),randomUUID()])
    await client.query('UPDATE pedidos SET estado = $1 WHERE id_pedido = $2', [outcome === 'aprobado' ? 'confirmado' : 'cancelado',orderId])
    await client.query("UPDATE reservas_stock SET estado = $1 WHERE id_pedido = $2 AND estado = 'activa'", [outcome === 'aprobado' ? 'confirmada' : 'liberada',orderId])
    if (outcome === 'rechazado') await client.query("UPDATE entregas SET estado = 'cancelada' WHERE id_pedido = $1", [orderId])
    return readOrder(orderId, user, client)
  }, { inventory: true })
  ensure(result, 410, 'La reserva venció; armá un nuevo pedido')
  return result
}

export async function cancelOrder(orderId, user) {
  return transaction(async client => {
    await expireOrders(client)
    const order = await readOrder(orderId, user, client)
    if (order.estado === 'cancelado') return order
    ensure(order.estado === 'pendiente_pago', 409, 'Solo se puede cancelar un pedido pendiente de pago')
    await client.query("UPDATE pedidos SET estado = 'cancelado' WHERE id_pedido = $1", [orderId])
    await client.query("UPDATE reservas_stock SET estado = 'liberada' WHERE id_pedido = $1 AND estado = 'activa'", [orderId])
    await client.query("UPDATE entregas SET estado = 'cancelada' WHERE id_pedido = $1", [orderId])
    return readOrder(orderId, user, client)
  }, { inventory: true })
}

const transitions = { confirmado: 'en_preparacion', en_preparacion: 'enviado', enviado: 'entregado' }
const deliveryStates = { en_preparacion: 'en_preparacion', enviado: 'en_camino', entregado: 'entregada' }
export async function advanceOrder(orderId, user, state) {
  ensure(typeof state === 'string' && Object.hasOwn(deliveryStates, state), 400, 'Estado de preparación o entrega no válido')
  return transaction(async client => {
    const order = await readOrder(orderId, user, client)
    if (order.estado === state) return order
    ensure(transitions[order.estado] === state, 409, 'El pedido no puede pasar a ese estado todavía')
    await client.query('UPDATE pedidos SET estado=$1 WHERE id_pedido=$2', [state,orderId])
    await client.query('UPDATE entregas SET estado=$1 WHERE id_pedido=$2', [deliveryStates[state],orderId])
    return readOrder(orderId, user, client)
  }, { inventory: true })
}

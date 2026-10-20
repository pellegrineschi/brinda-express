import { pool } from '../../db/pool.js'
import { ensure } from '../../utils/errors.js'

export async function readOrder(orderId, user, client = pool) {
  const { rows } = await client.query(`SELECT *,
    CASE WHEN estado = 'pendiente_pago' THEN GREATEST(0, CEIL(EXTRACT(EPOCH FROM (vence_en - clock_timestamp()))))::int ELSE 0 END AS segundos_restantes
    FROM pedidos WHERE id_pedido = $1 AND ($2::boolean OR id_usuario = $3)`, [orderId, user.rol === 'administrador', user.id_usuario])
  ensure(rows[0], 404, 'Pedido no encontrado')
  const order = rows[0]
  const details = await client.query('SELECT * FROM detalles_pedido WHERE id_pedido = $1 ORDER BY id_detalle', [orderId])
  const delivery = await client.query('SELECT *, fecha_programada::text FROM entregas WHERE id_pedido = $1', [orderId])
  const payment = await client.query('SELECT * FROM pagos WHERE id_pedido = $1', [orderId])
  return { ...order, aviso_vencimiento: order.estado === 'pendiente_pago' && order.segundos_restantes <= 300,
    items: details.rows, entrega: delivery.rows[0] ?? null, pago: payment.rows[0] ?? null }
}

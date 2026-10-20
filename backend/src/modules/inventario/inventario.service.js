import { transaction } from '../../db/transaction.js'

// Se llama dentro de una transacción que tomó el candado de inventario.
export async function expireOrders(client) {
  const { rows } = await client.query(`UPDATE pedidos SET estado = 'vencido'
    WHERE estado = 'pendiente_pago' AND vence_en <= clock_timestamp() RETURNING id_pedido`)
  const ids = rows.map(row => row.id_pedido)
  if (!ids.length) return
  await client.query("UPDATE reservas_stock SET estado = 'vencida' WHERE id_pedido = ANY($1::int[]) AND estado = 'activa'", [ids])
  await client.query("UPDATE entregas SET estado = 'cancelada' WHERE id_pedido = ANY($1::int[])", [ids])
}
export function releaseExpiredOrders() {
  return transaction(expireOrders, { inventory: true })
}
export const productSelect = `SELECT p.*, c.nombre AS categoria, c.activo AS categoria_activa,
  COALESCE(r.reservado, 0)::integer AS stock_reservado,
  (p.stock - COALESCE(r.reservado, 0))::integer AS stock_disponible
  FROM productos p JOIN categorias c ON c.id_categoria = p.id_categoria
  LEFT JOIN (SELECT id_producto, SUM(cantidad) AS reservado FROM reservas_stock
    WHERE estado = 'activa' AND vence_en > clock_timestamp() GROUP BY id_producto) r
  ON r.id_producto = p.id_producto`

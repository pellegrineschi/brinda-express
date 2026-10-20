import { pool } from '../../db/pool.js'
import { env } from '../../config/env.js'
import { productSelect } from '../inventario/inventario.service.js'
import { cents, money } from '../../utils/validation.js'

export async function cartSummary(snapshot, client = pool) {
  const ids = [...snapshot.keys()]
  const { rows } = await client.query(`${productSelect} WHERE p.id_producto = ANY($1::int[]) ORDER BY p.id_producto`, [ids])
  let subtotal = 0
  const items = ids.map(id => {
    const product = rows.find(row => row.id_producto === id)
    const quantity = snapshot.get(id)
    const available = Boolean(product?.activo && product.categoria_activa && product.stock_disponible >= quantity)
    const amount = product ? cents(product.precio) * quantity : 0
    subtotal += amount
    return { id_producto: id, nombre: product?.nombre ?? 'Producto no disponible', cantidad: quantity,
      precio_unitario: product?.precio ?? null, subtotal: money(amount), disponible: available,
      stock_disponible: product?.stock_disponible ?? 0, contiene_alcohol: product?.contiene_alcohol ?? false,
      presentacion_ml: product?.presentacion_ml ?? null }
  })
  const delivery = items.length ? env.deliveryCostCents : 0
  return { items, subtotal: money(subtotal), costo_envio: money(delivery), total: money(subtotal + delivery),
    puede_comprar: items.length > 0 && items.every(item => item.disponible) }
}

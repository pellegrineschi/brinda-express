import { Router } from 'express'
import { pool } from '../../db/pool.js'
import { transaction } from '../../db/transaction.js'
import { authenticate, requireRole } from '../../middleware/auth.js'
import { id, object, pagination } from '../../utils/validation.js'
import { expireOrders } from '../inventario/inventario.service.js'
import { readOrder } from './pedidos.repository.js'
import { checkout, payOrder, cancelOrder, advanceOrder } from './pedidos.service.js'

export const ordersRouter = Router()
ordersRouter.use(authenticate, requireRole('cliente'))
ordersRouter.post('/', async (req, res) => {
  const carts = req.app.locals.carts
  const snapshot = carts.get(req.session)
  const { order, reused } = await checkout(req.user, snapshot, req.body, req.get('Idempotency-Key'))
  if (!reused) carts.removeSnapshot(req.session, snapshot)
  res.status(reused ? 200 : 201).json({ data: order })
})
async function listOrders(req, res) {
  const { limit, offset } = pagination(req.query)
  const data = await transaction(async client => {
    await expireOrders(client)
    return (await client.query(`SELECT * FROM pedidos WHERE ($1::boolean OR id_usuario=$2)
      ORDER BY fecha DESC, id_pedido DESC LIMIT $3 OFFSET $4`, [req.user.rol === 'administrador',req.user.id_usuario,limit,offset])).rows
  }, { inventory: true })
  res.json({ data })
}
async function detail(req, res) {
  const orderId = id(req.params.id)
  const data = await transaction(async client => {
    await expireOrders(client)
    return readOrder(orderId, req.user, client)
  }, { inventory: true })
  res.json({ data })
}
async function cancel(req, res) {
  res.json({ data: await cancelOrder(id(req.params.id), req.user) })
}
ordersRouter.get('/', listOrders)
ordersRouter.get('/:id', detail)
ordersRouter.post('/:id/pago', async (req, res) => {
  const { resultado } = object(req.body, ['resultado'])
  res.json({ data: await payOrder(id(req.params.id), req.user, resultado) })
})
ordersRouter.post('/:id/cancelar', cancel)

export const adminOrdersRouter = Router()
adminOrdersRouter.use(authenticate, requireRole('administrador'))
adminOrdersRouter.get('/pedidos', listOrders)
adminOrdersRouter.get('/pedidos/:id', detail)
adminOrdersRouter.post('/pedidos/:id/cancelar', cancel)
adminOrdersRouter.patch('/pedidos/:id/estado', async (req, res) => {
  const { estado } = object(req.body, ['estado'])
  res.json({ data: await advanceOrder(id(req.params.id), req.user, estado) })
})
adminOrdersRouter.get('/usuarios', async (req, res) => {
  const { limit, offset } = pagination(req.query)
  res.json({ data: (await pool.query(`SELECT u.id_usuario, u.nombre, u.apellido, u.email, u.activo, r.nombre AS rol
    FROM usuarios u JOIN roles r USING(id_rol) ORDER BY u.id_usuario LIMIT $1 OFFSET $2`, [limit,offset])).rows })
})

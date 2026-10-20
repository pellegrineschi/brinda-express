import { Router } from 'express'
import { authenticate, requireRole } from '../../middleware/auth.js'
import { id, object, integer } from '../../utils/validation.js'
import { ensure } from '../../utils/errors.js'
import { findActiveProductById } from '../productos/productos.repository.js'
import { cartSummary } from './carrito.service.js'

export const cartRouter = Router()
cartRouter.use(authenticate, requireRole('cliente'))
cartRouter.get('/', async (req, res) => {
  res.json({ data: await cartSummary(req.app.locals.carts.get(req.session)) })
})
// PUT fija una cantidad absoluta: repetir la petición no agrega unidades por accidente.
cartRouter.put('/items/:id', async (req, res) => {
  const productId = id(req.params.id)
  const { cantidad } = object(req.body, ['cantidad'])
  integer(cantidad, 'La cantidad', 1, 999)
  const product = await findActiveProductById(productId)
  ensure(product, 404, 'Producto no encontrado')
  ensure(product.stock_disponible >= cantidad, 409, 'No hay suficiente stock disponible')
  const carts = req.app.locals.carts
  // Validar totales antes de modificar el carrito evita dejar uno que no se pueda leer.
  const snapshot = carts.get(req.session)
  snapshot.set(productId, cantidad)
  const summary = await cartSummary(snapshot)
  ensure(carts.set(req.session, productId, cantidad), 409, 'El carrito alcanzó su límite de capacidad')
  res.json({ data: summary })
})
cartRouter.delete('/items/:id', async (req, res) => {
  req.app.locals.carts.set(req.session, id(req.params.id), 0)
  res.json({ data: await cartSummary(req.app.locals.carts.get(req.session)) })
})
cartRouter.delete('/', (req, res) => {
  req.app.locals.carts.clear(req.session)
  res.status(204).end()
})

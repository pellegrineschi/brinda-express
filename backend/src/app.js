import express from 'express'
import { productsRouter } from './modules/productos/productos.routes.js'
import { categoriesRouter } from './modules/categorias/categorias.routes.js'
import { authRouter } from './modules/auth/auth.routes.js'
import { cartRouter } from './modules/carrito/carrito.routes.js'
import { CartStore } from './modules/carrito/carrito.store.js'
import { ordersRouter, adminOrdersRouter } from './modules/pedidos/pedidos.routes.js'
import { adminCatalogRouter } from './modules/admin/catalogo.routes.js'
import { errorHandler } from './utils/errors.js'
import { env } from './config/env.js'
import { money } from './utils/validation.js'

export function createApp() {
  const app = express()
  app.locals.carts = new CartStore()
  app.disable('x-powered-by')
  app.use((_req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' })
    next()
  })
  app.use(express.json({ limit: '32kb' }))
  app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'brinda-express-api' }))
  app.get('/api/configuracion', (_req, res) => res.json({ data: {
    moneda: 'ARS', costo_envio: money(env.deliveryCostCents), franjas_horarias: env.deliverySlots,
    zona_horaria: 'America/Argentina/Buenos_Aires', reserva_minutos: env.reservationMinutes,
  } }))
  app.use('/api/auth', authRouter())
  app.use('/api/productos', productsRouter)
  app.use('/api/categorias', categoriesRouter)
  app.use('/api/carrito', cartRouter)
  app.use('/api/pedidos', ordersRouter)
  app.use('/api/admin', adminCatalogRouter, adminOrdersRouter)
  app.use((req, res) => res.status(404).json({ error: `No existe la ruta ${req.method} ${req.originalUrl}` }))
  app.use(errorHandler)
  return app
}

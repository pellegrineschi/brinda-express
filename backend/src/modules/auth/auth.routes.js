import { Router } from 'express'
import { env } from '../../config/env.js'
import { authenticate } from '../../middleware/auth.js'
import { rateLimit } from '../../middleware/rate-limit.js'
import { registerClient, login, logout } from './auth.controller.js'

export function authRouter() {
  const router = Router()
  const limit = rateLimit({ limit: env.authRateLimit })
  router.post('/registro', limit, registerClient)
  router.post('/login', limit, login)
  router.get('/me', authenticate, (request, response) => response.json({ data: request.user }))
  router.post('/logout', authenticate, logout)
  return router
}

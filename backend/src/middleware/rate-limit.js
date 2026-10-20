import { HttpError } from '../utils/errors.js'

// Límite por IP para esta instancia local. En despliegues con varias instancias se comparte el contador.
export function rateLimit({ limit = 30, windowMs = 15 * 60 * 1000 } = {}) {
  const attempts = new Map()
  return (request, response, next) => {
    const now = Date.now()
    for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key)
    const key = request.ip
    if (!attempts.has(key)) {
      if (attempts.size >= 10000) return next(new HttpError(503, 'Intentá nuevamente más tarde'))
      attempts.set(key, { count: 0, until: now + windowMs })
    }
    const entry = attempts.get(key)
    entry.count += 1
    if (entry.count > limit) {
      response.set('Retry-After', String(Math.ceil((entry.until - now) / 1000)))
      return next(new HttpError(429, 'Demasiados intentos. Esperá antes de volver a intentar'))
    }
    next()
  }
}

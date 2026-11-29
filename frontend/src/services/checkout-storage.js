import { deliveryFields } from '../utils/checkout.js'

export const CHECKOUT_KEY = 'brinda-express.checkout'
export const checkoutStorageKey = (userId) => `${CHECKOUT_KEY}:${userId}`

function validAttempt(attempt) {
  if (typeof attempt?.key !== 'string' || !/^[a-zA-Z0-9_-]{8,128}$/.test(attempt.key)) return false
  const body = attempt.body
  const delivery = body?.entrega
  if (
    !delivery ||
    !['inmediata', 'programada'].includes(delivery.tipo) ||
    typeof body.confirma_mayoria_edad !== 'boolean'
  )
    return false
  for (const [name, , max, optional] of deliveryFields) {
    const value = delivery[name]
    if (optional && (value === null || value === undefined)) continue
    if (typeof value !== 'string' || (!optional && !value.trim()) || Array.from(value).length > max)
      return false
  }
  if (delivery.tipo === 'programada') {
    const date = delivery.fecha_programada
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
    const parsed = new Date(`${date}T00:00:00.000Z`)
    if (
      !Number.isFinite(parsed.getTime()) ||
      parsed.getUTCFullYear() < 1 ||
      parsed.toISOString().slice(0, 10) !== date
    )
      return false
    if (
      typeof delivery.franja_horaria !== 'string' ||
      !/^\d{2}:\d{2}-\d{2}:\d{2}$/.test(delivery.franja_horaria)
    )
      return false
  }
  return true
}

export function readCheckout(userId) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(checkoutStorageKey(userId)))
    if (saved?.userId !== userId) return null
    if (Number.isSafeInteger(saved.orderId) && saved.orderId > 0) return { orderId: saved.orderId }
    if (validAttempt(saved.attempt))
      return { attempt: { key: saved.attempt.key, body: saved.attempt.body } }
  } catch {
    /* Almacenamiento ausente, bloqueado o corrupto. */
  }
  return null
}

export function saveCheckout(userId, value) {
  try {
    const key = checkoutStorageKey(userId)
    if (value) sessionStorage.setItem(key, JSON.stringify({ userId, ...value }))
    else sessionStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}

import { ensure } from './errors.js'

export function object(value, allowed) {
  ensure(value !== null && typeof value === 'object' && !Array.isArray(value), 400, 'Se requiere un objeto JSON')
  if (allowed) ensure(Object.keys(value).every(key => allowed.includes(key)), 400, 'La petición contiene campos no admitidos')
  return value
}

export function text(value, label, max, { optional = false } = {}) {
  if (optional && (value === undefined || value === null || value === '')) return null
  ensure(typeof value === 'string' && value.trim().length > 0 && Array.from(value.trim()).length <= max,
    400, `${label} debe ser texto de entre 1 y ${max} caracteres`)
  return value.trim()
}

export function integer(value, label, min = 1, max = 2147483647) {
  ensure(typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max,
    400, `${label} debe ser un entero entre ${min} y ${max}`)
  return value
}

export function id(value) {
  ensure(typeof value === 'string' && /^[1-9][0-9]*$/.test(value), 400, 'El ID no es válido')
  return integer(Number(value), 'El ID')
}

export function boolean(value, label) {
  ensure(typeof value === 'boolean', 400, `${label} debe ser true o false`)
  return value
}

// Trabajamos con centavos enteros; no multiplicamos precios usando coma flotante.
export function cents(value, label = 'El importe', { zero = false } = {}) {
  ensure((typeof value === 'string' || typeof value === 'number') && /^\d{1,10}(\.\d{1,2})?$/.test(String(value)),
    400, `${label} debe tener como máximo dos decimales`)
  const [whole, fraction = ''] = String(value).split('.')
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  ensure(Number.isSafeInteger(amount) && amount >= (zero ? 0 : 1) && amount <= 999999999999,
    400, `${label} está fuera del rango permitido`)
  return amount
}

export function money(amount) {
  ensure(Number.isSafeInteger(amount) && amount >= 0 && amount <= 999999999999, 400, 'El total supera el límite permitido')
  return `${Math.floor(amount / 100)}.${String(amount % 100).padStart(2, '0')}`
}

export function pagination(query) {
  const limit = query.limit === undefined ? 50 : id(query.limit)
  const offset = query.offset === undefined ? 0 : Number(query.offset)
  ensure(limit <= 100 && (query.offset === undefined || (typeof query.offset === 'string' && /^\d+$/.test(query.offset))), 400, 'Paginación no válida')
  integer(offset, 'offset', 0, 1000000)
  return { limit, offset }
}

function readPort(name, fallback) {
  const value = Number(process.env[name] ?? fallback)

  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`${name} debe ser un número entero entre 1 y 65535`)
  }

  return value
}

function readInteger(name, fallback, min, max) {
  const value = Number(process.env[name] ?? fallback)
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`${name} no es válido`)
  return value
}

const schema = process.env.PGSCHEMA ?? 'public'
if (!/^[a-z][a-z0-9_]*$/.test(schema)) throw new Error('PGSCHEMA no es válido')
const deliverySlots = (process.env.DELIVERY_SLOTS ?? '09:00-13:00,13:00-17:00,17:00-21:00').split(',')
if (!deliverySlots.every(slot => /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(slot) && slot.slice(0, 5) < slot.slice(6))) throw new Error('DELIVERY_SLOTS no es válido')

const databaseUser = process.env.PGUSER ?? process.env.USER

if (!databaseUser) {
  throw new Error('Falta configurar PGUSER')
}

export const env = Object.freeze({
  port: readPort('PORT', 3000),
  host: process.env.HOST ?? '127.0.0.1',
  sessionHours: readInteger('SESSION_HOURS', 8, 1, 168),
  authRateLimit: readInteger('AUTH_RATE_LIMIT', 30, 1, 10000),
  deliveryCostCents: readInteger('DELIVERY_COST_CENTS', 100000, 0, 100000000),
  deliverySlots: Object.freeze(deliverySlots),
  reservationMinutes: 30,
  database: Object.freeze({
    schema,
    host: process.env.PGHOST ?? '/var/run/postgresql',
    port: readPort('PGPORT', 5432),
    name: process.env.PGDATABASE ?? 'brinda_express',
    user: databaseUser,
    password: process.env.PGPASSWORD,
  }),
})

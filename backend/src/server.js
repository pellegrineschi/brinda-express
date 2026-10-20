import { createApp } from './app.js'
import { env } from './config/env.js'
import { pool } from './db/pool.js'
import { releaseExpiredOrders } from './modules/inventario/inventario.service.js'

// Fallar antes de escuchar si faltan las migraciones o la base no está disponible.
await pool.query('SELECT token_hash FROM sesiones LIMIT 0')
await releaseExpiredOrders()
const app = createApp()
const server = app.listen(env.port, env.host, () => {
  console.log(`Brinda Express API: http://${env.host}:${env.port}/api`)
})
let cleaning = false
const timer = setInterval(async () => {
  if (cleaning) return
  cleaning = true
  try {
    await releaseExpiredOrders()
    await pool.query('DELETE FROM sesiones WHERE vence_en <= clock_timestamp()')
  } catch (error) { console.error('No se pudo completar la limpieza periódica:', error.code ?? error.name) }
  finally { cleaning = false }
}, 60000)
timer.unref()
let closing = false
function shutdown() {
  if (closing) return
  closing = true
  clearInterval(timer)
  server.close(async () => { await pool.end() })
  setTimeout(() => process.exit(1), 10000).unref()
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
server.on('error', async error => {
  console.error('No se pudo iniciar el servidor:', error.code ?? error.name)
  clearInterval(timer)
  await pool.end()
  process.exitCode = 1
})

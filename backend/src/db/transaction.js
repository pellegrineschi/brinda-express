import { pool } from './pool.js'

export async function transaction(work, { inventory = false } = {}) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // Un único orden de bloqueo para checkout, pagos, vencimientos y cambios de stock.
    // Es deliberadamente simple para este backend de una sola tienda.
    if (inventory) await client.query('SELECT pg_advisory_xact_lock(26083001)')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

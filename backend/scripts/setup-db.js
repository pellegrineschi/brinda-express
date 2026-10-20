import { setupDatabase } from '../src/db/migrate.js'
import { pool } from '../src/db/pool.js'
try {
  await setupDatabase()
  console.log('Esquema y migraciones al día.')
} catch (error) {
  console.error('No se pudo preparar la base:', error.message)
  process.exitCode = 1
} finally { await pool.end() }

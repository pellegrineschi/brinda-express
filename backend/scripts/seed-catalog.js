import { readFile } from 'node:fs/promises'
import { pool } from '../src/db/pool.js'
try {
  await pool.query(await readFile(new URL('../../database/seed-pruebas.sql', import.meta.url), 'utf8'))
  console.log('Catálogo de prueba preparado.')
} finally { await pool.end() }

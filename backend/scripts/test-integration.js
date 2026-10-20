import pg from 'pg'
import { randomUUID } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { spawn } from 'node:child_process'

const database = process.env.TEST_DATABASE ?? 'brinda_express_test'
if (!/^[a-z][a-z0-9_]*_test$/.test(database) || database === process.env.PGDATABASE) {
  throw new Error('TEST_DATABASE debe terminar en _test y ser distinta de PGDATABASE')
}
const schema = `test_${randomUUID().replaceAll('-', '')}`
const admin = new pg.Pool({ database, host: process.env.PGHOST ?? '/var/run/postgresql',
  user: process.env.PGUSER ?? process.env.USER, password: process.env.PGPASSWORD,
  port: Number(process.env.PGPORT ?? 5432), connectionTimeoutMillis: 5000 })
let pool
let created = false
try {
  await admin.query(`CREATE SCHEMA "${schema}"`)
  created = true
  process.env.PGDATABASE = database
  process.env.PGSCHEMA = schema
  process.env.AUTH_RATE_LIMIT = '10000'
  process.env.DELIVERY_COST_CENTS = '100000'
  process.env.DELIVERY_SLOTS = '09:00-13:00,13:00-17:00,17:00-21:00'
  ;({ pool } = await import('../src/db/pool.js'))
  const { setupDatabase } = await import('../src/db/migrate.js')
  await setupDatabase()
  await setupDatabase() // Las migraciones deben poder ejecutarse nuevamente sin duplicar cambios.
  await pool.query(await readFile(new URL('../../database/seed-pruebas.sql', import.meta.url), 'utf8'))
  const tests = process.argv.includes('--postman') ? ['postman.test.js'] : (await readdir(new URL('../test/', import.meta.url))).filter(name => name.endsWith('.integration.test.js'))
  console.log(`Pruebas aisladas: ${database}, esquema temporal ${schema}`)
  const child = spawn(process.execPath, ['--test', ...tests.map(name => `test/${name}`)], {
    stdio: 'inherit', env: process.env, cwd: new URL('../', import.meta.url), timeout: 180000,
  })
  process.exitCode = await new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('exit', code => resolve(code ?? 1))
  })
} finally {
  if (pool) await pool.end()
  // El nombre lo generó este proceso, en una base _test; nunca se borra public.
  if (created) await admin.query(`DROP SCHEMA "${schema}" CASCADE`)
  await admin.end()
}

import { readFile, readdir } from 'node:fs/promises'
import { pool } from './pool.js'
import { transaction } from './transaction.js'

const migrationDirectory = new URL('../../../database/migrations/', import.meta.url)

export async function migrate() {
  await transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(26083002)')
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP)`)
    const names = (await readdir(migrationDirectory)).filter(name => name.endsWith('.sql')).sort()
    for (const name of names) {
      const exists = await client.query('SELECT 1 FROM schema_migrations WHERE name = $1', [name])
      if (exists.rowCount) continue
      await client.query(await readFile(new URL(name, migrationDirectory), 'utf8'))
      await client.query('INSERT INTO schema_migrations(name) VALUES ($1)', [name])
    }
  })
}

export async function setupDatabase() {
  const { rows } = await pool.query("SELECT to_regclass('roles') AS roles")
  if (!rows[0].roles) {
    await transaction(async client => {
      await client.query(await readFile(new URL('../../../database/schema.sql', import.meta.url), 'utf8'))
    })
  }
  await pool.query("INSERT INTO roles(nombre) VALUES ('cliente'), ('administrador') ON CONFLICT (nombre) DO NOTHING")
  await migrate()
}

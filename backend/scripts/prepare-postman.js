import { mkdir, writeFile, chmod } from 'node:fs/promises'
import { pool } from '../src/db/pool.js'
import { createPostmanEnvironment } from './lib/postman-fixtures.js'

try {
  const environment = await createPostmanEnvironment()
  const directory = new URL('../../postman/', import.meta.url)
  await mkdir(directory, { recursive: true })
  const file = new URL('Brinda-Express.local.json', directory)
  await writeFile(file, JSON.stringify(environment, null, 2) + '\n', { mode: 0o600 })
  await chmod(file, 0o600)
  console.log('Cuentas de práctica creadas. Importá postman/Brinda-Express.local.json. Contiene contraseñas; Git lo ignora.')
} catch (error) { console.error(error.message); process.exitCode = 1 }
finally { await pool.end() }

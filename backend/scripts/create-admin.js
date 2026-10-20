import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { pool } from '../src/db/pool.js'
import { hashPassword } from '../src/utils/password.js'
import { validateRegistracion } from '../src/modules/auth/auth.validation.js'

let muted = false
const output = new Writable({ write(chunk, encoding, done) {
  if (!muted) process.stdout.write(chunk, encoding)
  done()
} })
const prompt = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) })
try {
  if (!process.stdin.isTTY) throw new Error('Ejecutá este comando desde una terminal interactiva')
  const nombre = await prompt.question('Nombre: ')
  const apellido = await prompt.question('Apellido: ')
  const email = (await prompt.question('Correo: ')).trim().toLowerCase()
  const fechaNacimiento = await prompt.question('Nacimiento (AAAA-MM-DD): ')
  const telefono = await prompt.question('Teléfono: ')
  process.stdout.write('Contraseña (15 a 128 caracteres, no se muestra): ')
  muted = true
  const password = await prompt.question('')
  muted = false
  process.stdout.write('\n')
  const error = validateRegistracion({ nombre, apellido, email, fechaNacimiento, telefono, password })
  if (error) throw new Error(error)
  const hash = await hashPassword(password)
  await pool.query(`INSERT INTO usuarios(id_rol,nombre,apellido,email,password_hash,fecha_nacimiento,telefono)
    VALUES ((SELECT id_rol FROM roles WHERE nombre='administrador'),$1,$2,$3,$4,$5,$6)`,
  [nombre.trim(),apellido.trim(),email,hash,fechaNacimiento,telefono.trim()])
  console.log('Administrador creado. Ya puede iniciar sesión en /api/auth/login.')
} catch (error) {
  console.error(error.code === '23505' ? 'Ese correo ya existe; no se modificó la cuenta.' : error.message)
  process.exitCode = 1
} finally { muted = false; prompt.close(); await pool.end() }

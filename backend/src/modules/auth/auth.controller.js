import { randomBytes } from 'node:crypto'
import { pool } from '../../db/pool.js'
import { env } from '../../config/env.js'
import { transaction } from '../../db/transaction.js'
import { validateRegistracion } from './auth.validation.js'
import { hashPassword, verifyPassword } from '../../utils/password.js'
import { createCliente } from '../usuarios/usuarios.repository.js'
import { ensure, HttpError } from '../../utils/errors.js'
import { object, text } from '../../utils/validation.js'
import { tokenHash } from '../../middleware/auth.js'

const registrationFields = ['nombre', 'apellido', 'email', 'password', 'fechaNacimiento', 'telefono']

export async function registerClient(request, response) {
  const data = object(request.body, registrationFields)
  const error = validateRegistracion(data)
  ensure(error === null, 400, error)
  const passwordHash = await hashPassword(data.password)
  try {
    const client = await createCliente({
      nombre: data.nombre.trim(), apellido: data.apellido.trim(), email: data.email.trim().toLowerCase(),
      passwordHash, fechaNacimiento: data.fechaNacimiento, telefono: data.telefono.trim(),
    })
    response.status(201).json({ data: client })
  } catch (error) {
    if (error.code === '23505') throw new HttpError(409, 'Ya existe una cuenta con ese correo')
    throw error
  }
}

export async function login(request, response) {
  const data = object(request.body, ['email', 'password'])
  const email = text(data.email, 'El correo', 254).toLowerCase()
  ensure(typeof data.password === 'string' && Array.from(data.password).length >= 1 && Array.from(data.password).length <= 128,
    400, 'La contraseña debe ser texto de hasta 128 caracteres')
  const { rows } = await pool.query(`SELECT u.*, r.nombre AS rol FROM usuarios u
    JOIN roles r ON r.id_rol = u.id_rol WHERE LOWER(BTRIM(u.email)) = $1`, [email])
  const user = rows[0]
  // También se calcula un hash cuando no existe el usuario, evitando una salida instantánea.
  const matches = user ? await verifyPassword(user.password_hash, data.password) : (await hashPassword(data.password), false)
  ensure(user?.activo && matches, 401, 'Correo o contraseña incorrectos')
  const token = randomBytes(32).toString('hex')
  const session = await transaction(async client => {
    const current = await client.query('SELECT activo FROM usuarios WHERE id_usuario = $1 FOR UPDATE', [user.id_usuario])
    ensure(current.rows[0]?.activo, 401, 'Correo o contraseña incorrectos')
    await client.query('DELETE FROM sesiones WHERE vence_en <= clock_timestamp()')
    const result = await client.query(`INSERT INTO sesiones(token_hash, id_usuario, vence_en)
      VALUES ($1, $2, clock_timestamp() + $3 * INTERVAL '1 hour') RETURNING vence_en`,
    [tokenHash(token), user.id_usuario, env.sessionHours])
    return result.rows[0]
  })
  response.set('Cache-Control', 'no-store')
  response.json({ data: { token, token_type: 'Bearer', vence_en: session.vence_en,
    usuario: { id_usuario: user.id_usuario, nombre: user.nombre, apellido: user.apellido, email: user.email, rol: user.rol } } })
}

export async function logout(request, response) {
  await pool.query('DELETE FROM sesiones WHERE token_hash = $1', [request.session.hash])
  request.app.locals.carts.clear(request.session)
  response.status(204).end()
}

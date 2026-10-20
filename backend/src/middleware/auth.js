import { createHash } from 'node:crypto'
import { pool } from '../db/pool.js'
import { ensure } from '../utils/errors.js'

export const tokenHash = token => createHash('sha256').update(token).digest('hex')

export async function authenticate(request, _response, next) {
  const header = request.get('Authorization')
  ensure(typeof header === 'string' && /^Bearer [a-f0-9]{64}$/.test(header), 401, 'Necesitás iniciar sesión')
  const hash = tokenHash(header.slice(7))
  const { rows } = await pool.query(`
    SELECT u.id_usuario, u.nombre, u.apellido, u.email, u.telefono,
           u.fecha_nacimiento::text, r.nombre AS rol, s.vence_en
    FROM sesiones s JOIN usuarios u ON u.id_usuario = s.id_usuario
    JOIN roles r ON r.id_rol = u.id_rol
    WHERE s.token_hash = $1 AND s.vence_en > clock_timestamp() AND u.activo = TRUE`, [hash])
  ensure(rows.length === 1, 401, 'La sesión no es válida o venció')
  const { vence_en, ...user } = rows[0]
  request.user = user
  request.session = { hash, expiresAt: new Date(vence_en).getTime() }
  next()
}

export const requireRole = role => (request, _response, next) => {
  ensure(request.user?.rol === role, 403, 'No tenés permisos para esta operación')
  next()
}

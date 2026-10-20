import argon2 from 'argon2'

export async function hashPassword(password) {
  return argon2.hash(password, { type: argon2.argon2id })
}

export async function verifyPassword(hash, password) {
  // Las cuentas demo antiguas tienen un marcador en lugar de un hash.
  if (!hash.startsWith('$argon2')) return false
  try { return await argon2.verify(hash, password) } catch { return false }
}

export const SESSION_KEY = 'brinda-express.session'

export function readSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY))
    if (!saved || !/^[a-f0-9]{64}$/.test(saved.token) || !Number.isFinite(saved.expiresAt))
      return null
    // El usuario y su rol se consultan al servidor, nunca se toman del almacenamiento.
    return { token: saved.token, expiresAt: saved.expiresAt }
  } catch {
    return null
  }
}

export function saveSession(session) {
  try {
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ token: session.token, expiresAt: session.expiresAt }),
    )
    return true
  } catch {
    return false
  }
}

export function removeSession(token) {
  try {
    if (readSession()?.token === token) sessionStorage.removeItem(SESSION_KEY)
  } catch {
    /* Si el navegador bloquea el almacenamiento, la sesión vive solo en memoria. */
  }
}

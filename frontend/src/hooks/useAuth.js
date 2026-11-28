import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { requestData } from '../services/api.js'
import { readSession, saveSession, removeSession } from '../services/session.js'
import { authReducer, initialAuthState } from '../utils/auth-state.js'

export function useAuth() {
  const [auth, dispatch] = useReducer(authReducer, null, () => initialAuthState(readSession()))
  const [revision, setRevision] = useState(0)
  const logoutLock = useRef(false)
  const session = auth.session

  const expire = useCallback((token) => {
    removeSession(token)
    dispatch({ type: 'clear', token, reason: 'expired' })
  }, [])

  const recheck = useCallback(() => {
    dispatch({ type: 'checking' })
    setRevision((value) => value + 1)
  }, [])

  useEffect(() => {
    if (!session) return
    const controller = new AbortController()
    async function verify() {
      try {
        const user = await requestData('/auth/me', {
          token: session.token,
          signal: controller.signal,
        })
        if (!controller.signal.aborted) dispatch({ type: 'verified', token: session.token, user })
      } catch (error) {
        if (controller.signal.aborted) return
        if (error.status === 401) expire(session.token)
        else dispatch({ type: 'unavailable', token: session.token })
      }
    }
    verify()
    return () => controller.abort()
  }, [session, revision, expire])

  useEffect(() => {
    if (!session) return
    const timer = setTimeout(
      () => expire(session.token),
      Math.max(0, Math.min(session.expiresAt - Date.now(), 2147483647)),
    )
    function onFocus() {
      if (Date.now() >= session.expiresAt) expire(session.token)
      else recheck()
    }
    window.addEventListener('focus', onFocus)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', onFocus)
    }
  }, [session, expire, recheck])

  async function login(credentials) {
    const data = await requestData('/auth/login', { method: 'POST', body: credentials })
    const nextSession = { token: data.token, expiresAt: new Date(data.vence_en).getTime() }
    const persisted = saveSession(nextSession)
    dispatch({
      type: 'login',
      session: nextSession,
      user: data.usuario,
      notice: persisted
        ? null
        : {
            type: 'info',
            message: 'Ingresaste. Si recargás esta página, tendrás que volver a ingresar.',
          },
    })
  }

  async function logout() {
    if (!session || logoutLock.current) return
    logoutLock.current = true
    dispatch({ type: 'loggingOut', token: session.token })
    try {
      try {
        await requestData('/auth/logout', { method: 'POST', token: session.token })
      } catch (error) {
        if (error.status !== 401) throw error
      }
      removeSession(session.token)
      dispatch({ type: 'clear', token: session.token, reason: 'logout' })
    } catch {
      dispatch({ type: 'logoutFailed', token: session.token })
    } finally {
      logoutLock.current = false
    }
  }

  return {
    ...auth,
    login,
    logout,
    recheck,
    invalidateSession: expire,
    dismissNotice: () => dispatch({ type: 'dismiss' }),
  }
}

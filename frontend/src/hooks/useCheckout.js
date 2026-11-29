import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { createCheckoutClient } from '../services/checkout-client.js'

export function useCheckout(auth) {
  const token = auth.user?.rol === 'cliente' ? auth.session?.token : null
  const userId = token ? auth.user.id_usuario : null
  const { invalidateSession, recheck } = auth
  const client = useMemo(
    () =>
      createCheckoutClient(token, userId, {
        onUnauthorized: invalidateSession,
        onForbidden: recheck,
      }),
    [token, userId, invalidateSession, recheck],
  )
  const state = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot)

  useEffect(() => {
    client.activate()
    client.refresh()
    const onFocus = () => client.refresh()
    const timer = setInterval(() => {
      if (client.getSnapshot().order?.estado === 'pendiente_pago') client.refresh()
    }, 30000)
    window.addEventListener('focus', onFocus)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      client.dispose()
    }
  }, [client])

  const authenticated = auth.status === 'authenticated'
  return {
    ...state,
    busy: ['loading', 'saving'].includes(state.phase),
    hasPurchase: Boolean(state.attempt || state.orderId),
    blocksCart: Boolean(
      state.attempt || (state.orderId && (!state.order || state.order.estado === 'pendiente_pago')),
    ),
    refresh: client.refresh,
    start: (body) => (authenticated ? client.start(body) : Promise.resolve(false)),
    retry: () => (authenticated ? client.retry() : Promise.resolve(false)),
    pay: (result) => (authenticated ? client.pay(result) : Promise.resolve(false)),
    cancel: () => (authenticated ? client.cancel() : Promise.resolve(false)),
    reset: client.reset,
  }
}

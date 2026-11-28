import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { createCartClient } from '../services/cart-client.js'
import { cartUnits } from '../utils/cart.js'

export function useCart(auth) {
  const token = auth.user?.rol === 'cliente' ? (auth.session?.token ?? null) : null
  const { invalidateSession, recheck } = auth
  const client = useMemo(
    () => createCartClient(token, { onUnauthorized: invalidateSession, onForbidden: recheck }),
    [token, invalidateSession, recheck],
  )
  const state = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot)

  useEffect(() => {
    client.activate()
    client.load()
    window.addEventListener('focus', client.load)
    return () => {
      window.removeEventListener('focus', client.load)
      client.dispose()
    }
  }, [client])

  const ready = auth.status === 'authenticated' && state.phase === 'ready'
  return {
    ...state,
    ready,
    busy: ['loading', 'saving'].includes(state.phase),
    count: cartUnits(state.data),
    refresh: client.load,
    dismissNotice: client.dismissNotice,
    add: (product) => (ready ? client.add(product) : Promise.resolve(false)),
    setQuantity: (id, quantity) =>
      ready ? client.setQuantity(id, quantity) : Promise.resolve(false),
    remove: (id) => (ready ? client.remove(id) : Promise.resolve(false)),
    clear: () => (ready ? client.clear() : Promise.resolve(false)),
  }
}

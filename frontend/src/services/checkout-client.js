import { requestData } from './api.js'
import { readCheckout, saveCheckout } from './checkout-storage.js'

// Una compra conserva su clave hasta saber si el servidor creó el pedido.
export function createCheckoutClient(
  token,
  userId,
  {
    request = requestData,
    read = readCheckout,
    save = saveCheckout,
    newKey = () => crypto.randomUUID(),
    now = () => performance.now(),
    onUnauthorized,
    onForbidden,
  } = {},
) {
  const saved = token && userId ? read(userId) : null
  let state = {
    phase: saved?.attempt ? 'uncertain' : saved?.orderId ? 'loading' : 'idle',
    attempt: saved?.attempt ?? null,
    orderId: saved?.orderId ?? null,
    order: null,
    draft: saved?.attempt?.body ?? null,
    notice: null,
    persisted: true,
    receivedAt: 0,
    changes: 0,
  }
  const listeners = new Set()
  let disposed = false,
    locked = false,
    revision = 0,
    controller
  const publish = (changes) => {
    state = { ...state, ...changes }
    for (const listener of listeners) listener()
  }
  const store = (value) => save(userId, value)
  const alive = (id) => !disposed && revision === id

  function adopt(order) {
    const changed =
      state.order?.id_pedido !== order.id_pedido || state.order?.estado !== order.estado
    publish({
      phase: 'ready',
      order,
      orderId: order.id_pedido,
      attempt: null,
      draft: null,
      notice: null,
      persisted: store({ orderId: order.id_pedido }),
      receivedAt: now(),
      changes: state.changes + (changed ? 1 : 0),
    })
  }

  async function run(kind, operation) {
    if (!token || !userId || disposed || locked) return false
    locked = true
    const id = ++revision
    controller = new AbortController()
    publish({ phase: kind === 'read' ? 'loading' : 'saving', notice: null })
    try {
      const order = await operation(controller.signal)
      if (!alive(id)) return false
      adopt(order)
      return true
    } catch (error) {
      if (!alive(id)) return false
      if (error.status === 401) {
        publish({
          order: null,
          phase: 'error',
          notice: 'Tu sesión dejó de ser válida. Volvé a ingresar para recuperar la compra.',
        })
        onUnauthorized?.(token)
        return false
      }
      if (error.status === 403) onForbidden?.()
      if (kind === 'create' && [400, 403, 409].includes(error.status)) {
        publish({
          phase: 'idle',
          attempt: null,
          notice: error.message,
          persisted: store(null),
          changes: state.changes + 1,
        })
      } else if (kind === 'read' && error.status === 404) {
        publish({
          phase: 'missing',
          order: null,
          notice: 'Este pedido no está disponible para tu cuenta.',
        })
      } else {
        publish({
          phase: kind === 'create' ? 'uncertain' : 'error',
          notice:
            kind === 'create'
              ? 'No pudimos confirmar si se creó el pedido. Reintentá la misma compra para recuperarlo sin duplicarlo.'
              : kind === 'read'
                ? 'No pudimos consultar el pedido. Actualizá su estado antes de continuar.'
                : 'No pudimos confirmar el resultado. Actualizá el estado del pedido antes de volver a operar.',
        })
      }
      return false
    } finally {
      if (alive(id)) locked = false
    }
  }

  const refresh = () =>
    state.orderId
      ? run('read', (signal) => request(`/pedidos/${state.orderId}`, { token, signal }))
      : Promise.resolve(false)
  const retry = () => {
    if (!state.attempt || locked || disposed) return Promise.resolve(false)
    const attempt = state.attempt
    return run('create', (signal) =>
      request('/pedidos', {
        method: 'POST',
        token,
        signal,
        body: attempt.body,
        idempotencyKey: attempt.key,
      }),
    )
  }
  function mutate(action, body) {
    if (state.phase !== 'ready' || state.order?.estado !== 'pendiente_pago')
      return Promise.resolve(false)
    const id = state.orderId
    return run(action, (signal) =>
      request(`/pedidos/${id}/${action}`, { method: 'POST', token, signal, body }),
    )
  }

  return {
    getSnapshot: () => state,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    activate: () => {
      disposed = false
    },
    dispose: () => {
      disposed = true
      revision++
      controller?.abort()
      locked = false
    },
    refresh,
    retry,
    start: (body) => {
      if (!token || disposed || locked || state.phase !== 'idle' || state.attempt || state.orderId)
        return Promise.resolve(false)
      const attempt = { key: newKey(), body: structuredClone(body) }
      publish({ attempt, draft: attempt.body, persisted: store({ attempt }) })
      return retry()
    },
    pay: (resultado) =>
      ['aprobado', 'rechazado'].includes(resultado)
        ? mutate('pago', { resultado })
        : Promise.resolve(false),
    cancel: () => mutate('cancelar'),
    reset: () => {
      if (
        locked ||
        state.attempt ||
        (state.orderId &&
          state.phase !== 'missing' &&
          (state.phase !== 'ready' || state.order?.estado === 'pendiente_pago'))
      )
        return false
      publish({
        phase: 'idle',
        order: null,
        orderId: null,
        attempt: null,
        draft: null,
        notice: null,
        persisted: store(null),
      })
      return true
    },
  }
}

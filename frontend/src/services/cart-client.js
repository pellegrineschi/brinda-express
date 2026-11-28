import { ApiError, requestData } from './api.js'

// Una instancia pertenece a una sola credencial. No guarda el carrito en el navegador.
export function createCartClient(
  token,
  { onUnauthorized, onForbidden, request = requestData } = {},
) {
  let snapshot = { data: null, phase: token ? 'loading' : 'idle', notice: null, pendingId: null }
  const listeners = new Set()
  let controller,
    revision = 0,
    disposed = false,
    locked = false

  function publish(changes) {
    snapshot = { ...snapshot, ...changes }
    for (const listener of listeners) listener()
  }
  const current = (id) => !disposed && id === revision
  const get = (signal) => request('/carrito', { token, signal })

  function rejectAccess(error) {
    if (error.status !== 401 && error.status !== 403) return false
    publish({ data: null, phase: 'error', pendingId: null, notice: null })
    if (error.status === 401) onUnauthorized?.(token)
    else onForbidden?.()
    return true
  }

  async function run(operation, { message, pendingId = null, mutation = false } = {}) {
    if (!token || disposed || locked || (mutation && snapshot.phase !== 'ready')) return false
    // Se procesa un cambio por vez, incluso si llegan dos clics antes de redibujar.
    locked = true
    const id = ++revision
    controller?.abort()
    controller = new AbortController()
    const signal = controller.signal
    publish({ phase: mutation ? 'saving' : 'loading', notice: null, pendingId })
    try {
      const data = await operation(signal, () => current(id))
      if (!current(id)) return false
      publish({
        data,
        phase: 'ready',
        pendingId: null,
        notice: message ? { type: 'success', message } : null,
      })
      return true
    } catch (error) {
      if (!current(id)) return false
      if (rejectAccess(error)) return false
      if (mutation && [400, 404, 409].includes(error.status)) {
        // El cambio fue rechazado: volvemos a leer stock, precios y cantidades reales.
        try {
          const data = await get(signal)
          if (!current(id)) return false
          publish({
            data,
            phase: 'ready',
            pendingId: null,
            notice: { type: 'error', message: error.message },
          })
          return false
        } catch (refreshError) {
          if (!current(id)) return false
          if (rejectAccess(refreshError)) return false
        }
      }
      publish({
        data: null,
        phase: 'error',
        pendingId: null,
        notice: {
          type: 'error',
          message: mutation
            ? 'No pudimos confirmar el cambio. Actualizá el carrito y revisá las cantidades antes de volver a intentar.'
            : 'No pudimos cargar tu carrito. Revisá la conexión e intentá nuevamente.',
        },
      })
      return false
    } finally {
      if (current(id)) locked = false
    }
  }

  return {
    getSnapshot: () => snapshot,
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
    dismissNotice: () => publish({ notice: null }),
    load: () => run(get),
    add: (product) =>
      run(
        async (signal, isCurrent) => {
          // El PUT recibe una cantidad absoluta. Leemos antes para sumar a lo que ya existe.
          const fresh = await get(signal)
          if (!isCurrent()) return null
          const quantity =
            (fresh.items.find((item) => item.id_producto === product.id_producto)?.cantidad ?? 0) +
            1
          if (quantity > 999) throw new ApiError(400, 'Cada producto admite hasta 999 unidades.')
          return request(`/carrito/items/${product.id_producto}`, {
            method: 'PUT',
            token,
            signal,
            body: { cantidad: quantity },
          })
        },
        {
          mutation: true,
          pendingId: product.id_producto,
          message: `Agregaste ${product.nombre} al carrito.`,
        },
      ),
    setQuantity: (id, quantity) =>
      run(
        (signal) => {
          if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999)
            throw new ApiError(400, 'Ingresá una cantidad entera entre 1 y 999.')
          return request(`/carrito/items/${id}`, {
            method: 'PUT',
            token,
            signal,
            body: { cantidad: quantity },
          })
        },
        { mutation: true, pendingId: id, message: 'Cantidad actualizada.' },
      ),
    remove: (id) =>
      run((signal) => request(`/carrito/items/${id}`, { method: 'DELETE', token, signal }), {
        mutation: true,
        pendingId: id,
        message: 'Quitaste el producto del carrito.',
      }),
    clear: () =>
      run(
        async (signal, isCurrent) => {
          await request('/carrito', { method: 'DELETE', token, signal })
          if (!isCurrent()) return null
          return get(signal)
        },
        { mutation: true, message: 'Vaciaste el carrito.' },
      ),
  }
}

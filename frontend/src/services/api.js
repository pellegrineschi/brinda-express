export class ApiError extends Error {
  constructor(status, message = 'No se pudo completar la consulta') {
    super(message)
    this.status = status
  }
}

export async function requestData(
  path,
  { method = 'GET', body, token, signal, idempotencyKey, timeout = 15000 } = {},
) {
  const deadline = AbortSignal.timeout(timeout)
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    const message =
      response.status < 500 && typeof error.error === 'string' ? error.error : undefined
    throw new ApiError(response.status, message)
  }
  // Logout responde 204: no hay un JSON para leer.
  if (response.status === 204) return null
  return (await response.json()).data
}

export const getData = (path, signal) => requestData(path, { signal })
export const PAGE_SIZE = 12

export function productsPath({ buscar, categoria, alcohol, pagina }) {
  // Pedimos uno extra para saber si hay otra página, sin inventar un total.
  const params = new URLSearchParams({
    limit: String(PAGE_SIZE + 1),
    offset: String(pagina * PAGE_SIZE),
  })
  if (buscar) params.set('buscar', buscar)
  if (categoria) params.set('categoria', categoria)
  if (alcohol) params.set('alcohol', alcohol)
  return `/productos?${params}`
}

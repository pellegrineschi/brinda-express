export class ApiError extends Error {
  constructor(status) {
    super('No se pudo completar la consulta')
    this.status = status
  }
}

export async function getData(path, signal) {
  const response = await fetch(`/api${path}`, {
    signal,
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) throw new ApiError(response.status)
  const body = await response.json()
  return body.data
}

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

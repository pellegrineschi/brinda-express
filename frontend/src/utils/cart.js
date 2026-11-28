export function parseCartQuantity(value, available = 999) {
  const text = String(value).trim()
  const quantity = Number(text)
  if (!/^\d+$/.test(text) || !Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
    return { error: 'Ingresá una cantidad entera entre 1 y 999.' }
  }
  if (quantity > available)
    return {
      error: `Hay ${available} ${available === 1 ? 'unidad disponible' : 'unidades disponibles'}.`,
    }
  return { quantity }
}

export const cartUnits = (data) =>
  data?.items.reduce((total, item) => total + item.cantidad, 0) ?? 0

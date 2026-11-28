const currency = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' })
const number = new Intl.NumberFormat('es-AR')

export const formatPrice = (value) => currency.format(Number(value))
export const formatVolume = (value) => `${number.format(value)} ml`
export const formatAlcohol = (value) => `${number.format(Number(value))}% vol.`

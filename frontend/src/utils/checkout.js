export const deliveryFields = [
  ['calle', 'Calle', 150],
  ['numero', 'Número', 20],
  ['piso_departamento', 'Piso / departamento (opcional)', 30, true],
  ['ciudad', 'Ciudad', 100],
  ['codigo_postal', 'Código postal', 20],
  ['referencias', 'Referencias (opcional)', 2000, true],
]

export function deliveryClock(now = new Date(), timeZone = 'America/Argentina/Buenos_Aires') {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('es-AR', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  )
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  }
}

export function futureSlot(date, slot, clock) {
  return date > clock.date || (date === clock.date && slot.slice(0, 5) > clock.time)
}

export function validateDelivery(values, config, alcohol, now = new Date()) {
  const errors = {}
  for (const [name, , max, optional] of deliveryFields) {
    const value = values[name]?.trim() ?? ''
    if (!value && !optional) errors[name] = 'Completá este campo.'
    else if (Array.from(value).length > max) errors[name] = `Usá hasta ${max} caracteres.`
  }
  if (!['inmediata', 'programada'].includes(values.tipo))
    errors.tipo = 'Elegí cómo recibir tu pedido.'
  if (values.tipo === 'programada') {
    const date = values.fecha_programada
    const parsed = new Date(`${date}T00:00:00.000Z`)
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(parsed.getTime()) ||
      parsed.getUTCFullYear() < 1 ||
      parsed.toISOString().slice(0, 10) !== date
    ) {
      errors.fecha_programada = 'Ingresá una fecha real.'
    } else if (date < deliveryClock(now, config.zona_horaria).date) {
      errors.fecha_programada = 'Elegí hoy o una fecha futura.'
    }
    if (!config.franjas_horarias.includes(values.franja_horaria)) {
      errors.franja_horaria = 'Elegí una franja horaria.'
    } else if (
      !errors.fecha_programada &&
      !futureSlot(date, values.franja_horaria, deliveryClock(now, config.zona_horaria))
    ) {
      errors.franja_horaria = 'La franja debe comenzar en el futuro.'
    }
  }
  if (alcohol && !values.confirma_mayoria_edad)
    errors.confirma_mayoria_edad = 'Confirmá que sos mayor de 18 años.'
  return errors
}

export function checkoutPayload(values) {
  const entrega = { tipo: values.tipo }
  for (const [name] of deliveryFields) entrega[name] = values[name]?.trim() || null
  if (values.tipo === 'programada') {
    entrega.fecha_programada = values.fecha_programada
    entrega.franja_horaria = values.franja_horaria
  }
  return { entrega, confirma_mayoria_edad: values.confirma_mayoria_edad === true }
}

export function remainingSeconds(order, receivedAt, now) {
  if (order?.estado !== 'pendiente_pago') return 0
  return Math.max(0, Math.ceil(order.segundos_restantes - Math.max(0, now - receivedAt) / 1000))
}

export function formatRemaining(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export const orderLabels = {
  pendiente_pago: 'Pendiente de pago',
  confirmado: 'Pedido confirmado',
  cancelado: 'Pedido cancelado',
  vencido: 'Reserva vencida',
  en_preparacion: 'En preparación',
  enviado: 'En camino',
  entregado: 'Entregado',
}

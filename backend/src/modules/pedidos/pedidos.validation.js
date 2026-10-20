import { env } from '../../config/env.js'
import { object, text, boolean } from '../../utils/validation.js'
import { ensure } from '../../utils/errors.js'
import { localClock, isDate } from '../../utils/dates.js'

export function validateCheckout(body, now = new Date()) {
  const data = object(body, ['entrega', 'confirma_mayoria_edad'])
  const confirms = data.confirma_mayoria_edad === undefined ? false : boolean(data.confirma_mayoria_edad, 'confirma_mayoria_edad')
  const delivery = object(data.entrega, ['tipo', 'calle', 'numero', 'piso_departamento', 'ciudad', 'codigo_postal', 'referencias', 'fecha_programada', 'franja_horaria'])
  ensure(['inmediata', 'programada'].includes(delivery.tipo), 400, 'La entrega debe ser inmediata o programada')
  const result = { tipo: delivery.tipo, calle: text(delivery.calle, 'La calle', 150), numero: text(delivery.numero, 'El número', 20),
    piso_departamento: text(delivery.piso_departamento, 'El piso o departamento', 30, { optional: true }),
    ciudad: text(delivery.ciudad, 'La ciudad', 100), codigo_postal: text(delivery.codigo_postal, 'El código postal', 20),
    referencias: text(delivery.referencias, 'Las referencias', 2000, { optional: true }), fecha_programada: null, franja_horaria: null }
  if (delivery.tipo === 'programada') {
    const clock = localClock(now)
    ensure(isDate(delivery.fecha_programada), 400, 'La fecha programada debe ser una fecha real AAAA-MM-DD')
    ensure(env.deliverySlots.includes(delivery.franja_horaria), 400, 'La franja horaria no está habilitada')
    ensure(delivery.fecha_programada > clock.date || (delivery.fecha_programada === clock.date && delivery.franja_horaria.slice(0, 5) > clock.time),
      400, 'La entrega programada debe comenzar en el futuro')
    result.fecha_programada = delivery.fecha_programada
    result.franja_horaria = delivery.franja_horaria
  } else {
    ensure(delivery.fecha_programada == null && delivery.franja_horaria == null, 400, 'La entrega inmediata no lleva fecha ni franja programada')
  }
  return { delivery: result, confirms }
}
export function validateIdempotencyKey(key) {
  ensure(typeof key === 'string' && /^[a-zA-Z0-9_-]{8,128}$/.test(key), 400, 'Enviá un Idempotency-Key de 8 a 128 letras, números, guiones o guiones bajos')
  return key
}

import { useRef, useState } from 'react'
import {
  checkoutPayload,
  deliveryClock,
  deliveryFields,
  futureSlot,
  validateDelivery,
} from '../utils/checkout.js'
import { CheckoutSummary } from './CheckoutSummary.jsx'

const initial = {
  tipo: 'inmediata',
  calle: '',
  numero: '',
  piso_departamento: '',
  ciudad: '',
  codigo_postal: '',
  referencias: '',
  fecha_programada: '',
  franja_horaria: '',
  confirma_mayoria_edad: false,
}

export function CheckoutForm({ config, cart, checkout, enabled, onBack }) {
  const [values, setValues] = useState(() => {
    const saved = checkout.draft
    if (!saved) return initial
    return {
      ...initial,
      ...Object.fromEntries(
        Object.entries(saved.entrega).map(([name, value]) => [name, value ?? '']),
      ),
      confirma_mayoria_edad: saved.confirma_mayoria_edad,
    }
  })
  const [errors, setErrors] = useState({})
  const formRef = useRef(null)
  const clock = deliveryClock(new Date(), config.zona_horaria)
  const alcohol = cart.data.items.some((item) => item.contiene_alcohol)
  const disabled = !enabled || !cart.ready || checkout.busy

  function change(name, value) {
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
  }
  function submit(event) {
    event.preventDefault()
    if (disabled) return
    const next = validateDelivery(values, config, alcohol)
    setErrors(next)
    const first = Object.keys(next)[0]
    if (first) {
      formRef.current.elements.namedItem(first)?.focus()
      return
    }
    checkout.start(checkoutPayload(values))
  }
  const errorProps = (name) => ({
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `delivery-${name}-error` : undefined,
  })
  const errorText = (name) =>
    errors[name] && (
      <p className="field-error" id={`delivery-${name}-error`}>
        {errors[name]}
      </p>
    )

  return (
    <div className="checkout-layout">
      <form ref={formRef} onSubmit={submit} noValidate className="delivery-form">
        <h3>¿Dónde lo recibís?</h3>
        <p className="checkout-help">Completá la dirección y elegí cuándo recibir tus bebidas.</p>
        <fieldset disabled={disabled}>
          <legend>Modalidad de entrega</legend>
          <div className="delivery-options">
            {[
              ['inmediata', 'Lo antes posible'],
              ['programada', 'Elegir día y horario'],
            ].map(([value, label]) => (
              <label key={value} className={values.tipo === value ? 'is-selected' : ''}>
                <input
                  type="radio"
                  name="tipo"
                  value={value}
                  checked={values.tipo === value}
                  onChange={() => change('tipo', value)}
                />
                {label}
              </label>
            ))}
          </div>
          {values.tipo === 'programada' && (
            <div className="delivery-grid">
              <div className="delivery-field">
                <label htmlFor="delivery-date">Fecha de entrega</label>
                <input
                  id="delivery-date"
                  name="fecha_programada"
                  type="date"
                  required
                  min={clock.date}
                  value={values.fecha_programada}
                  onChange={(event) => change('fecha_programada', event.target.value)}
                  {...errorProps('fecha_programada')}
                />
                {errorText('fecha_programada')}
              </div>
              <div className="delivery-field">
                <label htmlFor="delivery-slot">Franja horaria</label>
                <select
                  id="delivery-slot"
                  name="franja_horaria"
                  required
                  value={values.franja_horaria}
                  onChange={(event) => change('franja_horaria', event.target.value)}
                  {...errorProps('franja_horaria')}
                >
                  <option value="">Elegí un horario</option>
                  {config.franjas_horarias.map((slot) => (
                    <option
                      key={slot}
                      value={slot}
                      disabled={!futureSlot(values.fecha_programada, slot, clock)}
                    >
                      {slot.replace('-', ' a ')}
                    </option>
                  ))}
                </select>
                {errorText('franja_horaria')}
              </div>
              <p className="checkout-help delivery-wide">Horarios de Argentina.</p>
            </div>
          )}
          <div className="delivery-grid">
            {deliveryFields.map(([name, label, max, optional]) => (
              <div
                className={`delivery-field ${['calle', 'referencias'].includes(name) ? 'delivery-wide' : ''}`}
                key={name}
              >
                <label htmlFor={`delivery-${name}`}>{label}</label>
                {name === 'referencias' ? (
                  <textarea
                    id={`delivery-${name}`}
                    name={name}
                    rows={3}
                    maxLength={max}
                    value={values[name]}
                    onChange={(event) => change(name, event.target.value)}
                    {...errorProps(name)}
                  />
                ) : (
                  <input
                    id={`delivery-${name}`}
                    name={name}
                    type="text"
                    required={!optional}
                    value={values[name]}
                    onChange={(event) => change(name, event.target.value)}
                    {...errorProps(name)}
                    autoComplete={
                      {
                        calle: 'address-line1',
                        piso_departamento: 'address-line2',
                        ciudad: 'address-level2',
                        codigo_postal: 'postal-code',
                      }[name]
                    }
                  />
                )}
                {errorText(name)}
              </div>
            ))}
          </div>
          {alcohol && (
            <div className="age-confirmation">
              <label>
                <input
                  type="checkbox"
                  name="confirma_mayoria_edad"
                  checked={values.confirma_mayoria_edad}
                  onChange={(event) => change('confirma_mayoria_edad', event.target.checked)}
                  {...errorProps('confirma_mayoria_edad')}
                />
                Confirmo que soy mayor de 18 años.
              </label>
              <p>
                Tu selección incluye alcohol. También se verificará la fecha de nacimiento de tu
                cuenta.
              </p>
              {errorText('confirma_mayoria_edad')}
            </div>
          )}
        </fieldset>
        {checkout.notice && (
          <p className="checkout-alert" role="alert">
            {checkout.notice}
          </p>
        )}
        {!cart.data.puede_comprar && (
          <p className="checkout-alert" role="alert">
            Cambió la disponibilidad. Volvé al carrito para revisar los productos.
          </p>
        )}
        <p className="checkout-help">
          Al continuar reservamos el stock durante {config.reserva_minutos} minutos. Podés revisar
          el total antes del pago de prueba.
        </p>
        <button
          className="button button--dark"
          disabled={disabled || !cart.data.puede_comprar}
          type="submit"
        >
          {checkout.busy ? 'Reservando tu pedido…' : 'Reservar y continuar al pago'}
        </button>
        <button
          className="text-button checkout-back"
          type="button"
          onClick={onBack}
          disabled={checkout.busy}
        >
          Volver al carrito
        </button>
      </form>
      <CheckoutSummary data={cart.data} />
    </div>
  )
}

import { formatPrice, formatVolume } from '../utils/format.js'

export function CheckoutSummary({ data, order = false }) {
  if (!data) return null
  return (
    <section className="checkout-summary" aria-label="Resumen de la compra">
      <h3>{order ? 'Tu pedido' : 'Tu selección'}</h3>
      <ul>
        {data.items.map((item) => (
          <li key={item.id_producto}>
            <div>
              <strong>{order ? item.producto_nombre : item.nombre}</strong>
              <span>
                {item.cantidad} × {formatPrice(item.precio_unitario)}
                {item.presentacion_ml != null && ` · ${formatVolume(item.presentacion_ml)}`}
              </span>
            </div>
            <span>{formatPrice(item.subtotal)}</span>
          </li>
        ))}
      </ul>
      <dl>
        <div>
          <dt>Productos</dt>
          <dd>{formatPrice(data.subtotal)}</dd>
        </div>
        <div>
          <dt>Envío</dt>
          <dd>{formatPrice(order ? data.entrega.costo : data.costo_envio)}</dd>
        </div>
        <div className="checkout-total">
          <dt>Total</dt>
          <dd>
            {formatPrice(data.total)} <small>ARS</small>
          </dd>
        </div>
      </dl>
    </section>
  )
}

export function DeliverySummary({ delivery }) {
  if (!delivery) return null
  return (
    <section className="delivery-summary" aria-label="Datos de entrega">
      <h3>Tu entrega</h3>
      <p>
        {delivery.calle} {delivery.numero}
        {delivery.piso_departamento && `, ${delivery.piso_departamento}`}
      </p>
      <p>
        {delivery.ciudad} · CP {delivery.codigo_postal}
      </p>
      <p>
        {delivery.tipo === 'programada'
          ? `Programada para ${delivery.fecha_programada.split('-').reverse().join('/')} · ${delivery.franja_horaria}`
          : 'Entrega inmediata: lo antes posible.'}
      </p>
      {delivery.referencias && <p className="delivery-reference">{delivery.referencias}</p>}
    </section>
  )
}

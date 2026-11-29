import { useEffect, useState } from 'react'
import { formatRemaining, orderLabels, remainingSeconds } from '../utils/checkout.js'
import { formatPrice } from '../utils/format.js'
import { CheckoutSummary, DeliverySummary } from './CheckoutSummary.jsx'

export function CheckoutOrder({ checkout, enabled, onNewCart }) {
  const [now, setNow] = useState(() => performance.now())
  const [confirmCancel, setConfirmCancel] = useState(false)
  const { order, receivedAt, phase, refresh } = checkout
  const pending = order.estado === 'pendiente_pago'
  const seconds = remainingSeconds(order, receivedAt, now)
  useEffect(() => {
    if (!pending) return
    const timer = setInterval(() => setNow(performance.now()), 1000)
    return () => clearInterval(timer)
  }, [pending])
  useEffect(() => {
    if (pending && seconds === 0 && phase === 'ready') refresh()
  }, [pending, seconds, phase, refresh])
  const active = enabled && phase === 'ready' && seconds > 0

  return (
    <>
      <div className={`order-result order-result--${order.estado}`} role="status">
        <p className="eyebrow">Pedido #{order.id_pedido}</p>
        <h3>{orderLabels[order.estado] ?? order.estado}</h3>
        {!pending && (
          <p>
            {order.pago?.estado === 'rechazado'
              ? 'El pago de prueba fue rechazado. Liberamos las unidades reservadas.'
              : order.estado === 'cancelado'
                ? 'Cancelaste la compra. Las unidades reservadas quedaron libres.'
                : order.estado === 'vencido'
                  ? 'Terminó el plazo para pagar. Armá un nuevo carrito para volver a comprar.'
                  : 'El pago de prueba fue aprobado y tu pedido quedó registrado.'}
          </p>
        )}
      </div>
      <div className="checkout-layout">
        <div>
          {pending && (
            <>
              <div
                className={`reservation-clock ${seconds <= 300 ? 'reservation-clock--warning' : ''}`}
              >
                <p>
                  {seconds > 0 ? 'Tiempo para completar el pago' : 'Comprobando el vencimiento…'}
                </p>
                <strong
                  aria-label={`Tiempo restante: ${Math.floor(seconds / 60)} minutos y ${seconds % 60} segundos`}
                >
                  {formatRemaining(seconds)}
                </strong>
                {seconds > 0 && seconds <= 300 && (
                  <p role="status">Quedan menos de 5 minutos. Al vencer se libera el stock.</p>
                )}
              </div>
              <section className="simulated-payment" aria-labelledby="payment-title">
                <h3 id="payment-title">Pago de prueba</h3>
                <p>
                  No se cobra dinero ni se solicitan datos de tarjeta. Elegí el resultado para
                  probar la compra.
                </p>
                <p className="payment-amount">
                  Total del pedido: <strong>{formatPrice(order.total)} ARS</strong>
                </p>
                <div className="payment-actions">
                  <button
                    className="button button--dark"
                    disabled={!active}
                    onClick={() => checkout.pay('aprobado')}
                  >
                    Simular pago aprobado
                  </button>
                  <button
                    className="button button--outline"
                    disabled={!active}
                    onClick={() => checkout.pay('rechazado')}
                  >
                    Simular pago rechazado
                  </button>
                </div>
              </section>
              {confirmCancel ? (
                <div className="clear-confirmation">
                  <p>¿Querés cancelar el pedido y liberar la reserva?</p>
                  <div>
                    <button
                      className="text-button"
                      disabled={!active}
                      onClick={() => checkout.cancel()}
                    >
                      Sí, cancelar pedido
                    </button>
                    <button
                      className="text-button"
                      disabled={checkout.busy}
                      onClick={() => setConfirmCancel(false)}
                    >
                      Seguir con la compra
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  className="text-button cancel-purchase"
                  disabled={!active}
                  onClick={() => setConfirmCancel(true)}
                >
                  Cancelar pedido
                </button>
              )}
              <p className="checkout-help">
                Cerrar esta ventana no cancela la reserva ni reinicia el tiempo.
              </p>
            </>
          )}
          <DeliverySummary delivery={order.entrega} />
          {!pending && (
            <button
              className="button button--dark"
              disabled={checkout.busy || phase !== 'ready'}
              onClick={onNewCart}
            >
              Volver al catálogo
            </button>
          )}
        </div>
        <CheckoutSummary data={order} order />
      </div>
    </>
  )
}

import { useEffect, useRef } from 'react'
import { useApi } from '../hooks/useApi.js'
import { Icon } from './Icon.jsx'
import { CheckoutForm } from './CheckoutForm.jsx'
import { CheckoutOrder } from './CheckoutOrder.jsx'
import { DeliverySummary } from './CheckoutSummary.jsx'

function CheckoutContents({ auth, cart, checkout, onBack, onClose, onLogin }) {
  const config = useApi('/configuracion')
  if (auth.status === 'anonymous')
    return (
      <div className="checkout-empty">
        <p>Ingresá para continuar con tu compra.</p>
        <button className="button button--dark" onClick={onLogin}>
          Ingresar
        </button>
      </div>
    )
  if (!auth.user) return <p role="status">Verificando tu sesión…</p>
  if (auth.user.rol !== 'cliente') return <p>La compra está disponible para cuentas de cliente.</p>
  const enabled = auth.status === 'authenticated'
  let content
  if (checkout.order)
    content = (
      <CheckoutOrder
        checkout={checkout}
        enabled={enabled}
        onNewCart={() => {
          checkout.reset()
          onClose()
        }}
      />
    )
  else if (checkout.attempt)
    content = (
      <div className="checkout-recovery">
        <h3>{checkout.busy ? 'Preparando tu pedido…' : 'Retomemos tu compra'}</h3>
        <p>
          {checkout.busy
            ? 'Estamos comprobando la reserva.'
            : 'Vamos a recuperar el pedido si ya se creó, o completar la misma compra si aún no llegó a guardarse.'}
        </p>
        <DeliverySummary delivery={checkout.attempt.body.entrega} />
        <button
          className="button button--dark"
          disabled={checkout.busy || !enabled}
          onClick={checkout.retry}
        >
          Reintentar la misma compra
        </button>
      </div>
    )
  else if (checkout.orderId)
    content = (
      <div className="checkout-empty">
        <p>
          {checkout.phase === 'missing'
            ? 'Podés volver al carrito para iniciar otra compra.'
            : 'Consultando tu pedido…'}
        </p>
        {checkout.phase === 'missing' && (
          <button
            className="button button--dark"
            onClick={() => {
              checkout.reset()
              onBack()
            }}
          >
            Volver al carrito
          </button>
        )}
      </div>
    )
  else if (config.loading || !cart.data)
    content = (
      <div className="checkout-empty">
        <p role="status">
          {cart.phase === 'error' ? 'No pudimos consultar tu carrito.' : 'Preparando la entrega…'}
        </p>
        {cart.phase === 'error' && (
          <button className="button button--dark" onClick={cart.refresh}>
            Actualizar carrito
          </button>
        )}
      </div>
    )
  else if (config.error)
    content = (
      <div className="checkout-empty">
        <p role="alert">No pudimos cargar las opciones de entrega.</p>
        <button className="button button--dark" onClick={config.retry}>
          Reintentar entrega
        </button>
      </div>
    )
  else if (!cart.data.items.length)
    content = (
      <div className="checkout-empty">
        <p>Tu carrito está vacío. Elegí tus bebidas antes de continuar.</p>
        <button className="button button--dark" onClick={onBack}>
          Volver al carrito
        </button>
      </div>
    )
  else
    content = (
      <CheckoutForm
        config={config.data}
        cart={cart}
        checkout={checkout}
        enabled={enabled}
        onBack={onBack}
      />
    )

  return (
    <>
      {!enabled && (
        <div className="checkout-alert" role="status">
          <p>Estamos verificando tu sesión antes de continuar.</p>
          {auth.status === 'unavailable' && (
            <button className="text-button" onClick={auth.recheck}>
              Reintentar sesión
            </button>
          )}
        </div>
      )}
      {!checkout.persisted && (
        <p className="checkout-alert" role="status">
          El navegador no permite guardar la recuperación de compra. Mantené esta pestaña abierta
          hasta terminar. Si recargás, el pedido puede seguir reservado en el servidor.
        </p>
      )}
      {checkout.notice && checkout.phase !== 'idle' && (
        <p className="checkout-alert" role="alert">
          {checkout.notice}
        </p>
      )}
      {checkout.phase === 'error' && checkout.orderId && (
        <button className="button button--outline" onClick={checkout.refresh} disabled={!enabled}>
          Actualizar estado del pedido
        </button>
      )}
      {checkout.busy && checkout.order && (
        <p className="checkout-help" role="status">
          Actualizando el pedido…
        </p>
      )}
      {content}
    </>
  )
}

export function CheckoutDialog({ auth, cart, checkout, onClose, onBack, onLogin }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    const previous = document.activeElement
    const overflow = document.body.style.overflow
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = overflow
      if (previous?.isConnected) previous.focus()
      else
        (
          document.getElementById('resume-purchase') ?? document.getElementById('open-cart')
        )?.focus()
    }
  }, [])
  useEffect(() => {
    if (checkout.busy) return
    const dialog = ref.current
    // Si un paso reemplazó el control enfocado, llevamos el teclado al nuevo contenido.
    if (document.activeElement !== document.body && document.activeElement !== dialog) return
    const target = dialog?.querySelector(
      '[role="alert"], .order-result h3, .checkout-recovery h3, .delivery-form h3',
    )
    if (target) {
      target.tabIndex = -1
      target.focus()
    }
  }, [checkout.busy, checkout.phase, checkout.orderId, checkout.order?.estado])
  return (
    <dialog
      ref={ref}
      className="checkout-dialog"
      aria-labelledby="checkout-title"
      onCancel={(event) => {
        event.preventDefault()
        if (checkout.phase !== 'saving') onClose()
      }}
    >
      <header className="checkout-heading">
        <div>
          <p className="eyebrow">Tu próximo brindis</p>
          <h2 id="checkout-title">Tu compra</h2>
        </div>
        <button
          className="cart-close"
          autoFocus
          aria-label="Cerrar compra"
          disabled={checkout.phase === 'saving'}
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </header>
      <div className="checkout-body">
        <ol className="checkout-steps" aria-label="Pasos de la compra">
          {['Entrega', 'Pago de prueba', 'Confirmación'].map((step, index) => (
            <li
              key={step}
              aria-current={
                index ===
                (checkout.order ? (checkout.order.estado === 'pendiente_pago' ? 1 : 2) : 0)
                  ? 'step'
                  : undefined
              }
            >
              <span>{index + 1}</span>
              {step}
            </li>
          ))}
        </ol>
        <CheckoutContents
          auth={auth}
          cart={cart}
          checkout={checkout}
          onClose={onClose}
          onBack={onBack}
          onLogin={onLogin}
        />
      </div>
    </dialog>
  )
}

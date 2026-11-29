import { useEffect, useRef, useState } from 'react'
import { formatPrice } from '../utils/format.js'
import { Icon } from './Icon.jsx'
import { CartItem } from './CartItem.jsx'
import { CartFeedback } from './CartFeedback.jsx'

function CartContents({ auth, cart, onClose, onLogin, onRegister, onCheckout, purchasePending }) {
  const [confirmClear, setConfirmClear] = useState(false)

  if (auth.status === 'anonymous')
    return (
      <div className="cart-empty">
        <Icon name="bag" />
        <h3>Tu próximo brindis empieza acá.</h3>
        <p>Ingresá como cliente para armar tu carrito.</p>
        <button className="button button--dark" onClick={onLogin}>
          Ingresar
        </button>
        <button className="text-button" onClick={onRegister}>
          Crear una cuenta
        </button>
      </div>
    )
  if (auth.status === 'checking' || auth.status === 'loggingOut')
    return (
      <p className="cart-loading" role="status">
        Verificando tu sesión…
      </p>
    )
  if (auth.status === 'unavailable')
    return (
      <div className="cart-empty">
        <p role="alert">No pudimos verificar tu sesión.</p>
        <button className="button button--dark" onClick={auth.recheck}>
          Reintentar sesión
        </button>
      </div>
    )
  if (auth.user?.rol !== 'cliente')
    return (
      <div className="cart-empty">
        <Icon name="bag" />
        <p>Para comprar, ingresá con una cuenta de cliente.</p>
        <button className="button button--dark" onClick={onClose}>
          Seguir explorando
        </button>
      </div>
    )
  if (purchasePending)
    return (
      <div className="cart-empty">
        <Icon name="bag" />
        <h3>Tu compra ya está en curso.</h3>
        <p>Revisá el pedido pendiente antes de armar otro carrito.</p>
        <button className="button button--dark" onClick={onCheckout}>
          Continuar compra
        </button>
      </div>
    )
  if (cart.phase === 'loading')
    return (
      <p className="cart-loading" role="status">
        Cargando tu carrito…
      </p>
    )
  if (cart.phase === 'error')
    return (
      <div className="cart-empty">
        <Icon name="bag" />
        <h3>Revisemos tu carrito</h3>
        <p role="alert">{cart.notice?.message || 'No pudimos cargar tu carrito.'}</p>
        <button className="button button--dark" onClick={cart.refresh}>
          Actualizar carrito
        </button>
      </div>
    )
  if (!cart.data)
    return (
      <p className="cart-loading" role="status">
        Cargando tu carrito…
      </p>
    )
  if (cart.data.items.length === 0)
    return (
      <>
        <CartFeedback cart={cart} />
        <div className="cart-empty">
          <Icon name="bag" />
          <h3>Hay lugar para algo rico.</h3>
          <p>Todavía no agregaste productos. Explorá el catálogo y elegí tus favoritos.</p>
          <button className="button button--dark" onClick={onClose}>
            Explorar bebidas <Icon name="arrow" />
          </button>
        </div>
      </>
    )

  return (
    <>
      <CartFeedback cart={cart} />
      <div className="cart-tools">
        <p role="status">
          {cart.phase === 'saving'
            ? 'Actualizando carrito…'
            : `${cart.count} ${cart.count === 1 ? 'unidad' : 'unidades'} en tu carrito`}
        </p>
        <button className="text-button" onClick={cart.refresh} disabled={!cart.ready}>
          Actualizar carrito
        </button>
      </div>
      {!cart.data.puede_comprar && (
        <p className="cart-warning" role="alert">
          Revisá los productos marcados: cambiaron su disponibilidad.
        </p>
      )}
      <ul className="cart-items" aria-label="Productos del carrito">
        {cart.data.items.map((item) => (
          <CartItem key={item.id_producto} item={item} cart={cart} />
        ))}
      </ul>
      <div className="clear-cart">
        {confirmClear ? (
          <div className="clear-confirmation">
            <p>¿Querés quitar todos los productos?</p>
            <div>
              <button
                className="text-button"
                disabled={!cart.ready}
                onClick={() => {
                  setConfirmClear(false)
                  cart.clear()
                }}
              >
                Sí, vaciar carrito
              </button>
              <button className="text-button" onClick={() => setConfirmClear(false)}>
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button
            className="text-button"
            disabled={!cart.ready}
            onClick={() => setConfirmClear(true)}
          >
            <Icon name="trash" />
            Vaciar carrito
          </button>
        )}
      </div>
      <section className="cart-summary" aria-labelledby="cart-summary-title">
        <h3 id="cart-summary-title">Tu resumen</h3>
        <dl>
          <div>
            <dt>Productos</dt>
            <dd>{formatPrice(cart.data.subtotal)}</dd>
          </div>
          <div>
            <dt>Envío</dt>
            <dd>{formatPrice(cart.data.costo_envio)}</dd>
          </div>
          <div className="cart-grand-total">
            <dt>Total</dt>
            <dd>
              {formatPrice(cart.data.total)} <span>ARS</span>
            </dd>
          </div>
        </dl>
        <p>
          Agregar productos al carrito no reserva stock. La disponibilidad se confirma al iniciar la
          compra.
        </p>
        <button
          className="button button--dark"
          onClick={onCheckout}
          disabled={!cart.ready || !cart.data.puede_comprar}
        >
          Continuar con la compra <Icon name="arrow" />
        </button>
        <button className="text-button" onClick={onClose}>
          Seguir eligiendo
        </button>
      </section>
    </>
  )
}

export function CartDialog({
  auth,
  cart,
  onClose,
  onLogin,
  onRegister,
  onCheckout,
  purchasePending,
}) {
  const dialogRef = useRef(null)
  useEffect(() => {
    const dialog = dialogRef.current
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = previousOverflow
      if (previousFocus?.isConnected) previousFocus.focus()
      else document.getElementById('open-cart')?.focus()
    }
  }, [])

  function closeOutside(event) {
    if (event.target !== dialogRef.current) return
    const rect = dialogRef.current.getBoundingClientRect()
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className="cart-dialog"
      aria-labelledby="cart-title"
      onClick={closeOutside}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <header className="cart-dialog-heading">
        <div>
          <p className="eyebrow">Tu selección</p>
          <h2 id="cart-title">Mi carrito</h2>
        </div>
        <button className="cart-close" autoFocus onClick={onClose} aria-label="Cerrar carrito">
          <Icon name="close" />
        </button>
      </header>
      <div className="cart-dialog-body">
        <CartContents
          onCheckout={onCheckout}
          purchasePending={purchasePending}
          auth={auth}
          cart={cart}
          onClose={onClose}
          onLogin={onLogin}
          onRegister={onRegister}
        />
      </div>
    </dialog>
  )
}

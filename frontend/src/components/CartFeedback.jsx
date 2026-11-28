import { Icon } from './Icon.jsx'

export function CartFeedback({ cart, onOpen }) {
  if (!cart.notice) return null
  return (
    <div
      className={`cart-feedback cart-feedback--${cart.notice.type}`}
      role={cart.notice.type === 'error' ? 'alert' : 'status'}
    >
      <div>
        <p>{cart.notice.message}</p>
        {onOpen && (
          <button className="text-button" onClick={onOpen}>
            Ver carrito <Icon name="arrow" />
          </button>
        )}
      </div>
      <button
        className="cart-dismiss"
        onClick={cart.dismissNotice}
        aria-label="Cerrar aviso del carrito"
      >
        <Icon name="close" />
      </button>
    </div>
  )
}

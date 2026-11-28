import { Icon } from './Icon.jsx'

export function CartButton({ auth, cart, onOpen }) {
  if (auth.user?.rol === 'administrador') return null
  const waiting = auth.status === 'checking' || cart.phase === 'loading'
  const label = cart.phase === 'error' ? '!' : waiting ? '…' : cart.count
  return (
    <button
      id="open-cart"
      className="cart-header-button"
      onClick={onOpen}
      aria-label={`Abrir carrito${cart.data ? `, ${cart.count} ${cart.count === 1 ? 'unidad' : 'unidades'}` : ''}`}
    >
      <Icon name="bag" />
      <span>Carrito</span>
      <span className="cart-count" aria-hidden="true">
        {label}
      </span>
    </button>
  )
}

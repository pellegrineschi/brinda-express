import { Icon } from './Icon.jsx'

export function AddToCartButton({ product, auth, cart, onRequireLogin }) {
  if (auth.user?.rol === 'administrador') return null
  const available = product.stock_disponible > 0
  const guest = auth.status === 'anonymous'
  const inCart =
    cart.data?.items.find((item) => item.id_producto === product.id_producto)?.cantidad ?? 0
  const saving = cart.phase === 'saving' && cart.pendingId === product.id_producto
  const disabled = !available || (!guest && !cart.ready)

  return (
    <div className="add-product">
      <button
        className="button button--dark add-cart-button"
        disabled={disabled}
        onClick={guest ? onRequireLogin : () => cart.add(product)}
        aria-label={`${guest && available ? 'Ingresá para agregar' : 'Agregar al carrito'}: ${product.nombre}`}
      >
        <span>
          {!available
            ? 'Sin stock'
            : guest
              ? 'Ingresá para agregar'
              : saving
                ? 'Agregando…'
                : 'Agregar al carrito'}
        </span>
        <Icon name="bag" />
      </button>
      {inCart > 0 && (
        <p className="in-cart-note">
          {inCart} {inCart === 1 ? 'unidad en tu carrito' : 'unidades en tu carrito'}
        </p>
      )}
    </div>
  )
}

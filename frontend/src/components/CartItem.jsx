import { useEffect, useRef, useState } from 'react'
import { formatPrice, formatVolume } from '../utils/format.js'
import { parseCartQuantity } from '../utils/cart.js'
import { Icon } from './Icon.jsx'

export function CartItem({ item, cart }) {
  const [edit, setEdit] = useState({
    quantity: item.cantidad,
    value: String(item.cantidad),
    error: '',
  })
  if (edit.quantity !== item.cantidad) {
    setEdit({ quantity: item.cantidad, value: String(item.cantidad), error: '' })
  }
  const { value: draft, error } = edit
  const itemRef = useRef(null)
  const pendingFocus = useRef(null)
  const limit = Math.min(999, Math.max(0, item.stock_disponible))
  const canEdit = cart.ready && limit > 0
  const inputId = `cart-quantity-${item.id_producto}`

  useEffect(() => {
    if (!cart.ready || !pendingFocus.current) return
    const target = pendingFocus.current
    pendingFocus.current = null
    const active = document.activeElement
    // Al deshabilitar el botón durante el guardado, el navegador puede quitarle el foco.
    if (active !== document.body && active !== itemRef.current?.closest('dialog')) return
    if (target.isConnected && !target.disabled) target.focus()
    else itemRef.current?.querySelector('input:not(:disabled)')?.focus()
  }, [cart.ready])

  function changeQuantity(quantity) {
    if (!canEdit) return
    if (itemRef.current?.contains(document.activeElement)) {
      pendingFocus.current = document.activeElement
    }
    setEdit((current) => ({ ...current, error: '' }))
    cart.setQuantity(item.id_producto, quantity)
  }

  function submit(event) {
    event.preventDefault()
    const parsed = parseCartQuantity(draft, limit)
    if (parsed.error) {
      setEdit((current) => ({ ...current, error: parsed.error }))
      return
    }
    changeQuantity(parsed.quantity)
  }

  return (
    <li ref={itemRef} className={`cart-item ${item.disponible ? '' : 'cart-item--unavailable'}`}>
      <div className="cart-item-top">
        <span className="cart-item-symbol">
          <Icon name="bottle" />
        </span>
        <div>
          <h3>{item.nombre}</h3>
          <p>
            {item.presentacion_ml !== null && formatVolume(item.presentacion_ml)}
            {item.contiene_alcohol && ' · +18'}
          </p>
        </div>
        <button
          className="remove-item"
          onClick={() => cart.remove(item.id_producto)}
          disabled={!cart.ready}
          aria-label={`Quitar ${item.nombre}`}
        >
          <Icon name="trash" />
        </button>
      </div>
      {!item.disponible && (
        <p className="cart-availability">
          Esta cantidad o este producto ya no está disponible. Ajustá las unidades o quitalo del
          carrito.
        </p>
      )}
      <p className="cart-unit-price">
        {item.precio_unitario === null
          ? 'Precio no disponible'
          : `${formatPrice(item.precio_unitario)} por unidad`}
      </p>
      <div className="cart-item-bottom">
        <form className="quantity-form" onSubmit={submit} noValidate>
          <label className="sr-only" htmlFor={inputId}>
            Cantidad de {item.nombre}
          </label>
          <div className="quantity-control">
            <button
              type="button"
              onClick={() => changeQuantity(item.cantidad - 1)}
              disabled={!canEdit || item.cantidad <= 1}
              aria-label={`Disminuir cantidad de ${item.nombre}`}
            >
              <Icon name="minus" />
            </button>
            <input
              id={inputId}
              inputMode="numeric"
              maxLength={3}
              value={draft}
              onChange={(event) => {
                setEdit({ quantity: item.cantidad, value: event.target.value, error: '' })
              }}
              disabled={!canEdit}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${inputId}-error` : undefined}
            />
            <button
              type="button"
              onClick={() => changeQuantity(item.cantidad + 1)}
              disabled={!canEdit || item.cantidad >= limit}
              aria-label={`Aumentar cantidad de ${item.nombre}`}
            >
              <Icon name="plus" />
            </button>
          </div>
          {draft !== String(item.cantidad) && (
            <button className="text-button" type="submit" disabled={!canEdit}>
              Actualizar cantidad
            </button>
          )}
        </form>
        <p className="cart-line-total">{formatPrice(item.subtotal)}</p>
      </div>
      {error && (
        <p id={`${inputId}-error`} className="field-error" role="alert">
          {error}
        </p>
      )}
    </li>
  )
}

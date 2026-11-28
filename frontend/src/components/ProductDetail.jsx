import { useEffect, useRef } from 'react'
import { useApi } from '../hooks/useApi.js'
import { formatPrice, formatVolume, formatAlcohol } from '../utils/format.js'
import { Icon } from './Icon.jsx'
import { AddToCartButton } from './AddToCartButton.jsx'
import { CartFeedback } from './CartFeedback.jsx'
import { ProductImage } from './ProductImage.jsx'

export function ProductDetail({ id, onClose, auth, cart, onRequireLogin, onOpenCart }) {
  const dialogRef = useRef(null)
  const { data: product, loading, error, retry } = useApi(`/productos/${id}`)

  useEffect(() => {
    const dialog = dialogRef.current
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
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
      className="product-dialog"
      aria-labelledby="detail-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={closeOutside}
    >
      <button className="close-button" autoFocus onClick={onClose} aria-label="Cerrar detalle">
        <Icon name="close" />
      </button>
      {loading || error ? (
        <div className="detail-state">
          <h2 id="detail-title">Detalle del producto</h2>
          {loading ? (
            <p role="status">Cargando información…</p>
          ) : (
            <>
              <p role="alert">
                {error.status === 404
                  ? 'Este producto ya no está disponible en el catálogo.'
                  : 'No pudimos cargar el detalle. Intentá nuevamente.'}
              </p>
              {error.status !== 404 && (
                <button className="button button--dark" onClick={retry}>
                  Reintentar
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="detail-layout">
          <ProductImage product={product} />
          <div className="detail-content">
            <p className="eyebrow">{product.categoria}</p>
            <h2 id="detail-title">{product.nombre}</h2>
            {product.marca && <p className="detail-brand">{product.marca}</p>}
            <p className="detail-description">
              {product.descripcion || 'Este producto todavía no tiene una descripción.'}
            </p>
            <dl className="product-facts">
              <div>
                <dt>Presentación</dt>
                <dd>{formatVolume(product.presentacion_ml)}</dd>
              </div>
              <div>
                <dt>Alcohol</dt>
                <dd>
                  {product.contiene_alcohol
                    ? formatAlcohol(product.porcentaje_alcohol)
                    : 'Sin alcohol'}
                </dd>
              </div>
              <div>
                <dt>Disponibilidad</dt>
                <dd>
                  {product.stock_disponible > 0
                    ? `${product.stock_disponible} ${product.stock_disponible === 1 ? 'unidad disponible' : 'unidades disponibles'}`
                    : 'Sin stock por el momento'}
                </dd>
              </div>
            </dl>
            <p className="detail-price">
              {formatPrice(product.precio)} <span>ARS</span>
            </p>
            {product.contiene_alcohol && (
              <p className="age-note">Venta exclusiva para mayores de 18 años.</p>
            )}
            <AddToCartButton
              product={product}
              auth={auth}
              cart={cart}
              onRequireLogin={onRequireLogin}
            />
            <button className="button button--outline" onClick={onClose}>
              Seguir explorando <Icon name="arrow" />
            </button>
            <CartFeedback cart={cart} onOpen={onOpenCart} />
          </div>
        </div>
      )}
    </dialog>
  )
}

import { AddToCartButton } from './AddToCartButton.jsx'
import { Icon } from './Icon.jsx'
import { ProductImage } from './ProductImage.jsx'
import { formatPrice, formatVolume } from '../utils/format.js'

export function ProductCard({ product, onSelect, auth, cart, onRequireLogin }) {
  const available = product.stock_disponible > 0
  return (
    <article className="product-card">
      <div className="product-card-visual">
        <ProductImage product={product} />
        <span className={`stock-badge ${available ? '' : 'stock-badge--empty'}`}>
          <span />
          {available ? 'Disponible' : 'Sin stock'}
        </span>
      </div>
      <div className="product-card-body">
        <p className="product-category">{product.categoria}</p>
        <h3>{product.nombre}</h3>
        <p className="product-brand">{product.marca || 'Marca no informada'}</p>
        <div className="product-tags">
          <span>{formatVolume(product.presentacion_ml)}</span>
          <span>{product.contiene_alcohol ? '+18 · Con alcohol' : 'Sin alcohol'}</span>
        </div>
        <p className="product-price">
          {formatPrice(product.precio)} <span>ARS</span>
        </p>
        <button
          className="detail-button"
          onClick={() => onSelect(product.id_producto)}
          aria-label={`Ver detalle de ${product.nombre}`}
        >
          Ver detalle <Icon name="arrow" />
        </button>
        <AddToCartButton
          product={product}
          auth={auth}
          cart={cart}
          onRequireLogin={onRequireLogin}
        />
      </div>
    </article>
  )
}

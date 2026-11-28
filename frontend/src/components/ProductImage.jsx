import { useState } from 'react'
import { BeverageArt } from './BeverageArt.jsx'

export function ProductImage({ product }) {
  const [failedUrl, setFailedUrl] = useState(null)
  const hasImage = product.imagen_url && product.imagen_url !== failedUrl
  const category = product.categoria?.toLocaleLowerCase('es') ?? ''
  const family = /vino|espumante/.test(category)
    ? 'wine'
    : /cerveza|destilado/.test(category)
      ? 'amber'
      : /agua/.test(category)
        ? 'water'
        : 'fruit'

  return (
    <div className={`product-image product-image--${family}`}>
      {hasImage ? (
        <img
          src={product.imagen_url}
          alt={product.nombre}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(product.imagen_url)}
        />
      ) : (
        <>
          <div className="product-image-halo" />
          <BeverageArt />
          <span className="image-note">Imagen ilustrativa</span>
        </>
      )}
    </div>
  )
}

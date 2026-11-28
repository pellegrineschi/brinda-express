// Ilustración genérica: no representa una marca ni el envase real del producto.
export function BeverageArt({ variant = 'bottle', className = '' }) {
  return (
    <svg className={`beverage-art ${className}`} viewBox="0 0 120 240" aria-hidden="true">
      {variant === 'can' ? (
        <>
          <rect x="26" y="47" width="68" height="164" rx="14" fill="currentColor" />
          <ellipse cx="60" cy="48" rx="29" ry="6" fill="#e7e8d8" />
          <ellipse cx="60" cy="48" rx="8" ry="2" fill="#93a49a" />
          <path d="M33 64v129" stroke="white" opacity=".2" strokeWidth="5" />
          <path d="M26 100h68v72H26z" fill="#f7f5e9" />
          <path d="m60 110 6 18 18 6-18 6-6 18-6-18-18-6 18-6Z" fill="currentColor" />
          <path d="M39 194h42" stroke="#d2d6c5" strokeWidth="2" />
        </>
      ) : (
        <>
          <path
            d="M47 30h26v42c0 10 22 21 22 39v99c0 9-6 14-14 14H39c-8 0-14-5-14-14v-99c0-18 22-29 22-39Z"
            fill="currentColor"
          />
          <rect x="44" y="18" width="32" height="17" rx="4" fill="#163e31" />
          <path
            d="M53 43v30c0 17-20 25-20 43v86"
            stroke="white"
            strokeWidth="5"
            strokeLinecap="round"
            opacity=".24"
          />
          <path d="M25 123h70v61H25z" fill="#f7f5e9" />
          <path d="m60 132 5 15 15 5-15 5-5 15-5-15-15-5 15-5Z" fill="currentColor" />
          <path d="M40 207h40" stroke="white" strokeWidth="3" strokeLinecap="round" opacity=".18" />
        </>
      )}
    </svg>
  )
}

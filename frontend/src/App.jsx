import { useEffect, useState } from 'react'
import { BeverageArt } from './components/BeverageArt.jsx'
import { Icon } from './components/Icon.jsx'
import { ProductCard } from './components/ProductCard.jsx'
import { ProductDetail } from './components/ProductDetail.jsx'
import { useApi } from './hooks/useApi.js'
import { useAuth } from './hooks/useAuth.js'
import { useCart } from './hooks/useCart.js'
import { useCheckout } from './hooks/useCheckout.js'
import { CheckoutDialog } from './components/CheckoutDialog.jsx'
import { CartButton } from './components/CartButton.jsx'
import { CartDialog } from './components/CartDialog.jsx'
import { CartFeedback } from './components/CartFeedback.jsx'
import { AuthControls } from './components/AuthControls.jsx'
import { AuthDialog } from './components/AuthDialog.jsx'
import { PAGE_SIZE, productsPath } from './services/api.js'
import './App.css'
import './auth.css'
import './cart.css'
import './checkout.css'

const initialFilters = { buscar: '', categoria: '', alcohol: '', pagina: 0 }

function App() {
  const auth = useAuth()
  const baseCart = useCart(auth)
  const checkout = useCheckout(auth)
  const cart = { ...baseCart, ready: baseCart.ready && !checkout.blocksCart }
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [authMode, setAuthMode] = useState(null)
  const [filters, setFilters] = useState(initialFilters)
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const categories = useApi('/categorias')
  const products = useApi(productsPath(filters))
  const visibleProducts = products.data?.slice(0, PAGE_SIZE) ?? []
  const hasNextPage = (products.data?.length ?? 0) > PAGE_SIZE
  const hasFilters = Boolean(filters.buscar || filters.categoria || filters.alcohol)

  const { refresh: refreshCart } = baseCart
  const { retry: refreshProducts } = products
  useEffect(() => {
    if (checkout.changes > 0) {
      refreshCart()
      refreshProducts()
    }
  }, [checkout.changes, refreshCart, refreshProducts])

  function openCheckout() {
    setSelectedId(null)
    setAuthMode(null)
    setCartOpen(false)
    setCheckoutOpen(true)
    if (checkout.orderId) checkout.refresh()
    else if (!checkout.attempt) {
      checkout.reset()
      baseCart.refresh()
    }
  }

  function openAuth(mode) {
    setCheckoutOpen(false)
    setSelectedId(null)
    setCartOpen(false)
    setAuthMode(mode)
  }

  function openCart() {
    setCheckoutOpen(false)
    setSelectedId(null)
    setAuthMode(null)
    setCartOpen(true)
    if (auth.status === 'authenticated') cart.refresh()
  }

  function changeFilter(name, value) {
    setFilters((current) => ({ ...current, [name]: value, pagina: 0 }))
  }

  function searchProducts(event) {
    event.preventDefault()
    changeFilter('buscar', search.trim())
  }

  function clearFilters() {
    setSearch('')
    setFilters(initialFilters)
  }

  function changePage(direction) {
    setFilters((current) => ({ ...current, pagina: current.pagina + direction }))
    document.getElementById('catalog-title').focus({ preventScroll: true })
    document.getElementById('catalogo').scrollIntoView({ block: 'start' })
  }

  return (
    <>
      <a className="skip-link" href="#catalogo">
        Saltar al catálogo
      </a>
      <header className="site-header">
        <div className="container header-content">
          <a className="brand" href="#inicio" aria-label="Brinda Express, inicio">
            <span className="brand-mark">
              <Icon name="spark" />
            </span>
            <span>
              brinda<span className="brand-express">express</span>
            </span>
          </a>
          <div className="header-actions">
            <a className="header-link" href="#catalogo">
              Explorar catálogo <Icon name="arrow" />
            </a>
            <AuthControls auth={auth} onOpen={openAuth} />
          </div>
          <CartButton auth={auth} cart={cart} onOpen={openCart} />
        </div>
      </header>

      {auth.notice && (
        <div className="container">
          <div
            className={`session-notice session-notice--${auth.notice.type}`}
            role={auth.notice.type === 'error' ? 'alert' : 'status'}
          >
            <p>{auth.notice.message}</p>
            <button onClick={auth.dismissNotice} aria-label="Cerrar aviso">
              <Icon name="close" />
            </button>
          </div>
        </div>
      )}
      {checkout.hasPurchase && auth.user?.rol === 'cliente' && (
        <div className="container purchase-strip">
          <p>
            {checkout.blocksCart
              ? 'Tenés una compra en curso.'
              : 'Tu última compra está disponible.'}
          </p>
          <button id="resume-purchase" className="text-button" onClick={openCheckout}>
            {checkout.blocksCart ? 'Continuar compra' : 'Ver última compra'}
          </button>
        </div>
      )}
      <main id="inicio">
        <section className="hero container" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="tiny-spark">✳</span> Bebidas para compartir
            </p>
            <h1 id="hero-title">
              Cada plan merece
              <br />
              un buen <em>brindis.</em>
            </h1>
            <p className="hero-description">
              Para la juntada, la sobremesa o ese momento para vos. Encontrá la bebida que va con tu
              plan.
            </p>
            <a className="button button--dark hero-button" href="#catalogo">
              Encontrá tu favorita <Icon name="arrow" />
            </a>
            <p className="hero-note">
              <Icon name="check" /> Con alcohol y sin alcohol
            </p>
          </div>
          <div className="hero-art" aria-hidden="true">
            <span className="hero-orbit" />
            <span className="hero-art-star">✳</span>
            <span className="hero-caption">
              ALGO RICO.
              <br />
              UN BUEN MOMENTO.
            </span>
            <BeverageArt className="hero-bottle hero-bottle--one" />
            <BeverageArt className="hero-bottle hero-bottle--two" />
            <BeverageArt variant="can" className="hero-can" />
            <span className="hero-art-line" />
            <span className="hero-stamp">
              Salud! <Icon name="spark" />
            </span>
          </div>
        </section>

        <section
          className="catalog-section container"
          id="catalogo"
          aria-labelledby="catalog-title"
        >
          <div className="catalog-heading">
            <div>
              <p className="eyebrow">Elegí tu próximo brindis</p>
              <h2 id="catalog-title" tabIndex="-1">
                Nuestro catálogo
              </h2>
            </div>
            <p>Buenas bebidas. Grandes momentos.</p>
          </div>

          <div className="catalog-toolbar">
            <form className="search-form" role="search" onSubmit={searchProducts}>
              <label className="sr-only" htmlFor="product-search">
                Buscar por nombre o marca
              </label>
              <Icon name="search" />
              <input
                id="product-search"
                type="search"
                placeholder="Buscá por nombre o marca…"
                value={search}
                maxLength={150}
                onChange={(event) => setSearch(event.target.value)}
              />
              <button type="submit">Buscar</button>
            </form>
            <div className="alcohol-filter">
              <label htmlFor="alcohol-filter">Tipo de bebida</label>
              <select
                id="alcohol-filter"
                value={filters.alcohol}
                onChange={(event) => changeFilter('alcohol', event.target.value)}
              >
                <option value="">Todas las bebidas</option>
                <option value="false">Sin alcohol</option>
                <option value="true">Con alcohol</option>
              </select>
            </div>
          </div>

          <div className="category-filters" role="group" aria-label="Filtrar por categoría">
            <button
              className={filters.categoria === '' ? 'category-button is-active' : 'category-button'}
              aria-pressed={filters.categoria === ''}
              onClick={() => changeFilter('categoria', '')}
            >
              Todas
            </button>
            {categories.data?.map((category) => (
              <button
                key={category.id_categoria}
                className={
                  filters.categoria === String(category.id_categoria)
                    ? 'category-button is-active'
                    : 'category-button'
                }
                aria-pressed={filters.categoria === String(category.id_categoria)}
                onClick={() => changeFilter('categoria', String(category.id_categoria))}
              >
                {category.nombre}
              </button>
            ))}
            {categories.loading && (
              <span className="category-status" role="status">
                Cargando categorías…
              </span>
            )}
          </div>
          {categories.error && (
            <div className="category-error" role="alert">
              No pudimos cargar las categorías.{' '}
              <button className="text-button" onClick={categories.retry}>
                Reintentar categorías
              </button>
            </div>
          )}

          <div className="catalog-summary">
            <p role="status" aria-live="polite">
              {products.loading
                ? 'Buscando tus bebidas…'
                : products.error
                  ? 'Catálogo no disponible'
                  : `${visibleProducts.length} ${visibleProducts.length === 1 ? 'producto' : 'productos'} en esta página`}
              {!products.loading && filters.buscar && (
                <>
                  {' '}
                  para <strong>“{filters.buscar}”</strong>
                </>
              )}
            </p>
            {hasFilters && (
              <button className="text-button" onClick={clearFilters}>
                Limpiar filtros <Icon name="close" />
              </button>
            )}
          </div>

          {products.loading ? (
            <div className="product-grid" aria-hidden="true">
              {Array.from({ length: 8 }, (_, index) => (
                <div className="product-skeleton" key={index}>
                  <div />
                  <span />
                  <span />
                  <span />
                </div>
              ))}
            </div>
          ) : products.error ? (
            <div className="catalog-state">
              <Icon name="bottle" />
              <h3>No pudimos cargar las bebidas</h3>
              <p role="alert">Revisá tu conexión e intentá nuevamente.</p>
              <button className="button button--dark" onClick={products.retry}>
                Reintentar
              </button>
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="catalog-state">
              <Icon name="search" />
              <h3>
                {hasFilters ? 'No encontramos coincidencias' : 'El catálogo está vacío por ahora'}
              </h3>
              <p>
                {hasFilters
                  ? 'Probá con otro nombre o cambiá los filtros.'
                  : 'Volvé pronto para descubrir nuestras bebidas.'}
              </p>
              {hasFilters && (
                <button className="button button--dark" onClick={clearFilters}>
                  Ver todas las bebidas
                </button>
              )}
              {!hasFilters && filters.pagina > 0 && (
                <button className="button button--dark" onClick={clearFilters}>
                  Volver a la primera página
                </button>
              )}
            </div>
          ) : (
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id_producto}
                  product={product}
                  onSelect={setSelectedId}
                  auth={auth}
                  cart={cart}
                  onRequireLogin={() => openAuth('login')}
                />
              ))}
            </div>
          )}

          {!products.loading && !products.error && visibleProducts.length > 0 && (
            <nav className="pagination" aria-label="Páginas del catálogo">
              <p>Página {filters.pagina + 1}</p>
              <div>
                <button onClick={() => changePage(-1)} disabled={filters.pagina === 0}>
                  <Icon name="arrow" className="arrow-back" /> Anterior
                </button>
                <button onClick={() => changePage(1)} disabled={!hasNextPage}>
                  Siguiente <Icon name="arrow" />
                </button>
              </div>
            </nav>
          )}
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-content">
          <span className="footer-brand">
            brinda express<span>Un brindis para cada plan.</span>
          </span>
          <p>
            Disfrutá con responsabilidad.
            <br />
            Bebidas alcohólicas: venta exclusiva a mayores de 18 años.
          </p>
        </div>
      </footer>
      {!cartOpen && !checkoutOpen && selectedId === null && authMode === null && cart.notice && (
        <div className="cart-toast">
          <CartFeedback cart={cart} onOpen={openCart} />
        </div>
      )}
      {checkoutOpen && (
        <CheckoutDialog
          auth={auth}
          cart={cart}
          checkout={checkout}
          onClose={() => setCheckoutOpen(false)}
          onBack={openCart}
          onLogin={() => openAuth('login')}
        />
      )}
      {cartOpen && (
        <CartDialog
          purchasePending={checkout.blocksCart}
          onCheckout={() => {
            if (!checkout.blocksCart) checkout.reset()
            openCheckout()
          }}
          auth={auth}
          cart={cart}
          onClose={() => setCartOpen(false)}
          onLogin={() => openAuth('login')}
          onRegister={() => openAuth('register')}
        />
      )}
      {authMode !== null && (
        <AuthDialog initialMode={authMode} onLogin={auth.login} onClose={() => setAuthMode(null)} />
      )}
      {selectedId !== null && (
        <ProductDetail
          key={selectedId}
          id={selectedId}
          onClose={() => setSelectedId(null)}
          auth={auth}
          cart={cart}
          onRequireLogin={() => openAuth('login')}
          onOpenCart={openCart}
        />
      )}
    </>
  )
}

export default App

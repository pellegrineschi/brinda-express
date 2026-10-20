// El carrito vive únicamente en memoria, asociado al token de sesión; nunca en PostgreSQL.
export class CartStore {
  #carts = new Map()
  #prune() {
    for (const [key, cart] of this.#carts) if (cart.expiresAt <= Date.now()) this.#carts.delete(key)
  }
  get(session) {
    this.#prune()
    return new Map(this.#carts.get(session.hash)?.items ?? [])
  }
  set(session, productId, quantity) {
    this.#prune()
    const items = this.get(session)
    if (quantity === 0) items.delete(productId)
    else items.set(productId, quantity)
    if (items.size === 0) { this.clear(session); return true }
    if (items.size > 50) return false
    if (!this.#carts.has(session.hash) && this.#carts.size >= 1000) return false
    this.#carts.set(session.hash, { items, expiresAt: session.expiresAt })
    return true
  }
  clear(session) { this.#carts.delete(session.hash) }
  removeSnapshot(session, snapshot) {
    const current = this.get(session)
    for (const [id, quantity] of snapshot) if (current.get(id) === quantity) current.delete(id)
    if (current.size === 0) this.clear(session)
    else this.#carts.set(session.hash, { items: current, expiresAt: session.expiresAt })
  }
}

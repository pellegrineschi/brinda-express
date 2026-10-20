import { findActiveProducts, findActiveProductById } from './productos.repository.js'
import { id, text, pagination } from '../../utils/validation.js'
import { ensure } from '../../utils/errors.js'

export async function listProducts(request, response) {
  const query = request.query
  const categoryId = query.categoria === undefined ? null : id(query.categoria)
  const search = query.buscar === undefined ? null : text(query.buscar, 'La búsqueda', 150)
  ensure(query.alcohol === undefined || ['true', 'false'].includes(query.alcohol), 400, 'alcohol debe ser true o false')
  const alcohol = query.alcohol === undefined ? null : query.alcohol === 'true'
  response.json({ data: await findActiveProducts({ categoryId, search, alcohol, ...pagination(query) }) })
}
export async function getProductById(request, response) {
  const product = await findActiveProductById(id(request.params.id))
  ensure(product, 404, 'Producto no encontrado')
  response.json({ data: product })
}

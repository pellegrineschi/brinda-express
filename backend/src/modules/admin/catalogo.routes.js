import { Router } from 'express'
import { pool } from '../../db/pool.js'
import { transaction } from '../../db/transaction.js'
import { authenticate, requireRole } from '../../middleware/auth.js'
import { id, pagination } from '../../utils/validation.js'
import { ensure } from '../../utils/errors.js'
import { productSelect, expireOrders } from '../inventario/inventario.service.js'
import { productFields, validateProduct, validateCategory } from './catalogo.validation.js'

export const adminCatalogRouter = Router()
adminCatalogRouter.use(authenticate, requireRole('administrador'))
adminCatalogRouter.get('/productos', async (req, res) => {
  const { limit, offset } = pagination(req.query)
  res.json({ data: (await pool.query(`${productSelect} ORDER BY p.id_producto LIMIT $1 OFFSET $2`, [limit, offset])).rows })
})
adminCatalogRouter.get('/categorias', async (_req, res) => {
  res.json({ data: (await pool.query('SELECT * FROM categorias ORDER BY nombre')).rows })
})
async function saveProduct(req, res) {
  const productId = req.params.id === undefined ? null : id(req.params.id)
  const data = await transaction(async client => {
    await expireOrders(client)
    const current = productId ? (await client.query(`${productSelect} WHERE p.id_producto = $1`, [productId])).rows[0] : undefined
    if (productId) ensure(current, 404, 'Producto no encontrado')
    const product = validateProduct(req.method === 'DELETE' ? { activo: false } : req.body, current)
    ensure(product.stock >= (current?.stock_reservado ?? 0), 409, 'El stock no puede ser menor que las unidades reservadas')
    ensure((await client.query('SELECT 1 FROM categorias WHERE id_categoria = $1', [product.id_categoria])).rowCount, 400, 'La categoría no existe')
    const values = productFields.map(field => product[field])
    // Las columnas provienen de la lista fija del servidor, nunca de la petición.
    const sql = productId
      ? `UPDATE productos SET ${productFields.map((field, i) => `${field} = $${i + 1}`).join(', ')}, actualizado_en = clock_timestamp()
        WHERE id_producto = $${values.length + 1} RETURNING *`
      : `INSERT INTO productos (${productFields.join(', ')}) VALUES (${values.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`
    return (await client.query(sql, productId ? [...values, productId] : values)).rows[0]
  }, { inventory: true })
  res.status(productId ? 200 : 201).json({ data })
}
adminCatalogRouter.post('/productos', saveProduct)
adminCatalogRouter.patch('/productos/:id', saveProduct)
adminCatalogRouter.delete('/productos/:id', saveProduct)

async function saveCategory(req, res) {
  const categoryId = req.params.id === undefined ? null : id(req.params.id)
  const data = await transaction(async client => {
    const current = categoryId ? (await client.query('SELECT * FROM categorias WHERE id_categoria = $1 FOR UPDATE', [categoryId])).rows[0] : undefined
    if (categoryId) ensure(current, 404, 'Categoría no encontrada')
    const category = validateCategory(req.method === 'DELETE' ? { activo: false } : req.body, current)
    const values = [category.nombre, category.descripcion, category.activo]
    return (await client.query(categoryId
      ? 'UPDATE categorias SET nombre=$1, descripcion=$2, activo=$3 WHERE id_categoria=$4 RETURNING *'
      : 'INSERT INTO categorias(nombre, descripcion, activo) VALUES ($1,$2,$3) RETURNING *', categoryId ? [...values, categoryId] : values)).rows[0]
  }, { inventory: true })
  res.status(categoryId ? 200 : 201).json({ data })
}
adminCatalogRouter.post('/categorias', saveCategory)
adminCatalogRouter.patch('/categorias/:id', saveCategory)
adminCatalogRouter.delete('/categorias/:id', saveCategory)

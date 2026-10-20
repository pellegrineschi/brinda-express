import { pool } from '../../db/pool.js'
import { productSelect } from '../inventario/inventario.service.js'

export async function findActiveProducts({ categoryId = null, search = null, alcohol = null, limit = 50, offset = 0 } = {}) {
  const { rows } = await pool.query(`${productSelect}
    WHERE p.activo AND c.activo AND ($1::int IS NULL OR p.id_categoria = $1)
    AND ($2::text IS NULL OR POSITION(LOWER($2) IN LOWER(p.nombre || ' ' || COALESCE(p.marca, ''))) > 0)
    AND ($3::boolean IS NULL OR p.contiene_alcohol = $3)
    ORDER BY p.nombre, p.presentacion_ml, p.id_producto LIMIT $4 OFFSET $5`, [categoryId, search, alcohol, limit, offset])
  return rows
}
export async function findActiveProductById(id) {
  const { rows } = await pool.query(`${productSelect} WHERE p.id_producto = $1 AND p.activo AND c.activo`, [id])
  return rows[0] ?? null
}

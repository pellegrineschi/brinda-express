import { object, text, integer, boolean, cents, money } from '../../utils/validation.js'
import { ensure } from '../../utils/errors.js'

export const productFields = ['id_categoria', 'nombre', 'marca', 'presentacion_ml', 'descripcion',
  'precio', 'contiene_alcohol', 'porcentaje_alcohol', 'imagen_url', 'stock', 'activo']

export function validateProduct(input, previous = {}) {
  object(input, productFields)
  ensure(Object.keys(input).length > 0, 400, 'Faltan los datos del producto')
  const data = { marca: null, descripcion: null, contiene_alcohol: false, porcentaje_alcohol: '0.00',
    imagen_url: null, stock: 0, activo: true, ...previous, ...input }
  const alcohol = boolean(data.contiene_alcohol, 'contiene_alcohol')
  const percentage = cents(data.porcentaje_alcohol, 'El porcentaje', { zero: true })
  ensure(alcohol ? percentage > 0 && percentage <= 10000 : percentage === 0, 400, 'El porcentaje no coincide con contiene_alcohol')
  const url = text(data.imagen_url, 'La URL de imagen', 2000, { optional: true })
  if (url) {
    let parsed
    try { parsed = new URL(url) } catch { /* Se informa abajo. */ }
    ensure(parsed && ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password, 400, 'La imagen debe ser una URL http o https')
  }
  return {
    id_categoria: integer(data.id_categoria, 'La categoría'), nombre: text(data.nombre, 'El nombre', 150),
    marca: text(data.marca, 'La marca', 100, { optional: true }), presentacion_ml: integer(data.presentacion_ml, 'La presentación'),
    descripcion: text(data.descripcion, 'La descripción', 5000, { optional: true }), precio: money(cents(data.precio)),
    contiene_alcohol: alcohol, porcentaje_alcohol: money(percentage), imagen_url: url,
    stock: integer(data.stock, 'El stock', 0), activo: boolean(data.activo, 'activo'),
  }
}
export function validateCategory(input, previous = {}) {
  object(input, ['nombre', 'descripcion', 'activo'])
  ensure(Object.keys(input).length > 0, 400, 'Faltan los datos de la categoría')
  const data = { activo: true, ...previous, ...input }
  return { nombre: text(data.nombre, 'El nombre', 100), descripcion: text(data.descripcion, 'La descripción', 5000, { optional: true }),
    activo: boolean(data.activo, 'activo') }
}

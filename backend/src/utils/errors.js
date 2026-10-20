export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function ensure(condition, status, message) {
  if (!condition) throw new HttpError(status, message)
}

export function errorHandler(error, request, response, next) {
  if (response.headersSent) return next(error)
  let status = error instanceof HttpError ? error.status : 500
  let message = error instanceof HttpError ? error.message : 'Ocurrió un error interno'
  if (error.type === 'entity.parse.failed') {
    status = 400
    message = 'El cuerpo debe contener JSON válido'
  } else if (error.type === 'entity.too.large') {
    status = 413
    message = 'La petición es demasiado grande'
  } else if (error.code === '23505') {
    status = 409
    message = 'Ya existe un registro con esos datos únicos'
  } else if (error.code === '23503') {
    status = 409
    message = 'La operación entra en conflicto con un registro relacionado'
  }
  // No registrar cuerpos, contraseñas, tokens ni los detalles sensibles de SQL.
  if (status === 500) console.error('Error interno', request.method, request.path, error.code ?? error.name)
  return response.status(status).json({ error: message })
}

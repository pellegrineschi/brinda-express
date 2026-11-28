const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function todayInArgentina(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('es-AR', {
      timeZone: 'America/Argentina/Buenos_Aires',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function validateAuthForm(mode, values, now = new Date()) {
  const errors = {}
  const register = mode === 'register'
  const required = register
    ? ['nombre', 'apellido', 'email', 'telefono', 'fechaNacimiento', 'password', 'confirmPassword']
    : ['email', 'password']
  for (const field of required) {
    if (!values[field]?.trim()) errors[field] = 'Completá este campo.'
  }
  const email = values.email.trim()
  if (email && (email.length > 254 || !emailPattern.test(email)))
    errors.email = 'Ingresá un correo válido, por ejemplo nombre@correo.com.'
  const passwordLength = Array.from(values.password).length
  if (values.password && (passwordLength > 128 || (register && passwordLength < 15)))
    errors.password = register
      ? 'Usá entre 15 y 128 caracteres. Puede ser una frase.'
      : 'La contraseña no puede superar los 128 caracteres.'

  if (register) {
    for (const [field, max] of [
      ['nombre', 100],
      ['apellido', 100],
      ['telefono', 30],
    ]) {
      if (values[field].trim().length > max) errors[field] = `Usá hasta ${max} caracteres.`
    }
    const date = values.fechaNacimiento
    if (date) {
      const parsed = new Date(`${date}T00:00:00.000Z`)
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(parsed.getTime()) ||
        parsed.getUTCFullYear() < 1 ||
        parsed.toISOString().slice(0, 10) !== date
      )
        errors.fechaNacimiento = 'Ingresá una fecha válida.'
      else if (date > todayInArgentina(now))
        errors.fechaNacimiento = 'La fecha de nacimiento no puede ser futura.'
    }
    if (values.confirmPassword && values.password !== values.confirmPassword)
      errors.confirmPassword = 'Las contraseñas no coinciden.'
  }
  return errors
}

export function authPayload(mode, values) {
  const base = { email: values.email.trim().toLowerCase(), password: values.password }
  if (mode === 'login') return base
  return {
    ...base,
    nombre: values.nombre.trim(),
    apellido: values.apellido.trim(),
    telefono: values.telefono.trim(),
    fechaNacimiento: values.fechaNacimiento,
  }
}

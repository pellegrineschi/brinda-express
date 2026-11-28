import assert from 'node:assert/strict'
import { test } from 'node:test'
import { authPayload, todayInArgentina, validateAuthForm } from '../src/utils/auth-validation.js'
import { initialAuthState, authReducer } from '../src/utils/auth-state.js'
import { requestData, ApiError } from '../src/services/api.js'
import { readSession, saveSession, removeSession, SESSION_KEY } from '../src/services/session.js'

function mockStorage(t, storage) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: storage })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous)
    else delete globalThis.sessionStorage
  })
}

const now = new Date('2026-11-28T01:00:00Z')
const values = {
  nombre: 'Ana',
  apellido: 'Prueba',
  email: 'ana@example.test',
  telefono: '+54 11 1234 5678',
  fechaNacimiento: '2000-02-29',
  password: 'Una frase de ejemplo segura',
  confirmPassword: 'Una frase de ejemplo segura',
}

test('registro: datos válidos y contraseña de 15 caracteres Unicode', () => {
  assert.deepEqual(validateAuthForm('register', values, now), {})
  const password = '🔑'.repeat(15)
  assert.deepEqual(
    validateAuthForm('register', { ...values, password, confirmPassword: password }, now),
    {},
  )
})

for (const length of [14, 129]) {
  test(`registro: rechaza ${length} caracteres Unicode`, () => {
    const password = '🔑'.repeat(length)
    assert.ok(
      validateAuthForm('register', { ...values, password, confirmPassword: password }, now)
        .password,
    )
  })
}

test('registro: permite el máximo de 128 caracteres y comprueba repetición exacta', () => {
  const password = 'x'.repeat(128)
  assert.deepEqual(
    validateAuthForm('register', { ...values, password, confirmPassword: password }, now),
    {},
  )
  assert.ok(
    validateAuthForm('register', { ...values, confirmPassword: `${values.password} ` }, now)
      .confirmPassword,
  )
})

test('campos obligatorios y correo inválido se informan por campo', () => {
  const empty = Object.fromEntries(Object.keys(values).map((key) => [key, ' ']))
  for (const name of Object.keys(values)) assert.ok(validateAuthForm('register', empty, now)[name])
  assert.ok(validateAuthForm('login', { ...values, email: 'sin-arroba' }, now).email)
})

test('fecha: usa el día argentino aunque UTC ya haya cambiado', () => {
  assert.equal(todayInArgentina(now), '2026-11-27')
  assert.ok(
    validateAuthForm('register', { ...values, fechaNacimiento: '2026-11-28' }, now).fechaNacimiento,
  )
  assert.equal(
    validateAuthForm('register', { ...values, fechaNacimiento: '2026-11-27' }, now).fechaNacimiento,
    undefined,
  )
})

for (const fechaNacimiento of ['2001-02-29', '0000-01-01', '2026-13-01', 'mañana']) {
  test(`registro: rechaza fecha inexistente ${fechaNacimiento}`, () => {
    assert.ok(validateAuthForm('register', { ...values, fechaNacimiento }, now).fechaNacimiento)
  })
}

test('el registro permite menores: la restricción de alcohol pertenece a la compra', () => {
  assert.deepEqual(
    validateAuthForm('register', { ...values, fechaNacimiento: '2015-03-20' }, now),
    {},
  )
})

test('login: no impone el mínimo del registro a cuentas existentes', () => {
  assert.deepEqual(validateAuthForm('login', { ...values, password: 'corta' }, now), {})
  assert.ok(validateAuthForm('login', { ...values, password: 'x'.repeat(129) }, now).password)
})

test('payload: normaliza texto, conserva la contraseña y no envía confirmación ni rol', () => {
  const input = {
    ...values,
    nombre: ' Ana ',
    email: ' ANA@EXAMPLE.TEST ',
    password: '  una frase con espacios  ',
    rol: 'administrador',
  }
  const payload = authPayload('register', input)
  assert.equal(payload.nombre, 'Ana')
  assert.equal(payload.email, 'ana@example.test')
  assert.equal(payload.password, input.password)
  assert.equal(payload.rol, undefined)
  assert.equal(payload.confirmPassword, undefined)
  assert.deepEqual(Object.keys(authPayload('login', input)).sort(), ['email', 'password'])
})

const session = { token: 'a'.repeat(64), expiresAt: Date.now() + 3600000 }
const user = { nombre: 'Ana', rol: 'cliente' }
const loggedIn = () => authReducer(initialAuthState(null), { type: 'login', session, user })

test('restauración: una credencial almacenada empieza sin usuario confirmado', () => {
  const state = initialAuthState(session)
  assert.equal(state.status, 'checking')
  assert.equal(state.user, null)
})

test('una respuesta tardía no puede recuperar la sesión después del logout', () => {
  const closed = authReducer(loggedIn(), { type: 'clear', token: session.token, reason: 'logout' })
  assert.equal(closed.status, 'anonymous')
  assert.equal(authReducer(closed, { type: 'verified', token: session.token, user }), closed)
})

test('una verificación anterior no pisa el cierre de sesión en curso', () => {
  const closing = authReducer(loggedIn(), { type: 'loggingOut', token: session.token })
  assert.equal(authReducer(closing, { type: 'verified', token: session.token, user }), closing)
  assert.equal(authReducer(closing, { type: 'unavailable', token: session.token }), closing)
})

test('el fallo de logout conserva la sesión para poder reintentar', () => {
  const state = authReducer(loggedIn(), { type: 'logoutFailed', token: session.token })
  assert.equal(state.session, session)
  assert.equal(state.status, 'authenticated')
  assert.equal(state.notice.type, 'error')
})

test('una sesión distinta no se elimina por el vencimiento de la anterior', () => {
  const state = loggedIn()
  assert.equal(
    authReducer(state, { type: 'clear', token: 'b'.repeat(64), reason: 'expired' }),
    state,
  )
  const expired = authReducer(state, { type: 'clear', token: session.token, reason: 'expired' })
  assert.equal(expired.session, null)
  assert.match(expired.notice.message, /venció/)
})

test('almacenamiento: solo token y vencimiento, nunca usuario, rol ni contraseña', (t) => {
  const storage = new Map()
  mockStorage(t, {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  })
  assert.equal(saveSession({ ...session, user, password: 'no guardar' }), true)
  assert.deepEqual(Object.keys(JSON.parse(storage.get(SESSION_KEY))).sort(), ['expiresAt', 'token'])
  storage.set(SESSION_KEY, JSON.stringify({ ...session, user: { rol: 'administrador' } }))
  assert.deepEqual(readSession(), session)
  removeSession('b'.repeat(64))
  assert.deepEqual(readSession(), session)
  removeSession(session.token)
  assert.equal(readSession(), null)
  storage.set(SESSION_KEY, 'json roto')
  assert.equal(readSession(), null)
})

test('almacenamiento bloqueado: no rompe el login en memoria', (t) => {
  mockStorage(t, {
    getItem() {
      throw new Error('blocked')
    },
    setItem() {
      throw new Error('blocked')
    },
  })
  assert.equal(readSession(), null)
  assert.equal(saveSession(session), false)
  assert.doesNotThrow(() => removeSession(session.token))
})

test('API: el token viaja en Authorization, nunca en la URL; logout acepta 204', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/auth/logout')
    assert.equal(options.headers.Authorization, `Bearer ${session.token}`)
    assert.equal(options.body, undefined)
    assert.equal(options.cache, 'no-store')
    return new Response(null, { status: 204 })
  })
  assert.equal(await requestData('/auth/logout', { method: 'POST', token: session.token }), null)
})

test('API: transmite solo JSON explícito y devuelve data', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/auth/login')
    assert.equal(options.headers['Content-Type'], 'application/json')
    assert.equal(options.headers.Authorization, undefined)
    assert.deepEqual(JSON.parse(options.body), { email: values.email, password: values.password })
    return Response.json({ data: { ok: true } })
  })
  assert.deepEqual(
    await requestData('/auth/login', { method: 'POST', body: authPayload('login', values) }),
    { ok: true },
  )
})

for (const status of [401, 409, 429]) {
  test(`API: preserva el mensaje esperado del servidor para ${status}`, async (t) => {
    t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ error: 'Mensaje esperado' }, { status }),
    )
    await assert.rejects(
      requestData('/auth/login', { method: 'POST' }),
      (error) =>
        error instanceof ApiError &&
        error.status === status &&
        error.message === 'Mensaje esperado',
    )
  })
}

test('API: oculta mensajes internos de fallos 500', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: 'detalle interno' }, { status: 500 }),
  )
  await assert.rejects(
    requestData('/auth/me'),
    (error) => error.status === 500 && !error.message.includes('detalle interno'),
  )
})

test('API: limita la espera y permite recuperar un formulario ante una petición colgada', async (t) => {
  const keepAlive = setTimeout(() => {}, 1000)
  t.after(() => clearTimeout(keepAlive))
  t.mock.method(
    globalThis,
    'fetch',
    (_url, options) =>
      new Promise((_resolve, reject) => {
        options.signal.addEventListener('abort', () => reject(options.signal.reason), {
          once: true,
        })
      }),
  )
  await assert.rejects(requestData('/auth/login', { method: 'POST', timeout: 20 }), {
    name: 'TimeoutError',
  })
})

test('API: conserva la cancelación del llamador al combinarla con el plazo máximo', async (t) => {
  const controller = new AbortController()
  controller.abort()
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    assert.equal(options.signal.aborted, true)
    throw options.signal.reason
  })
  await assert.rejects(requestData('/productos', { signal: controller.signal }), {
    name: 'AbortError',
  })
})

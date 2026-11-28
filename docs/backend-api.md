# API de Brinda Express

Backend del alcance inicial, implementado para desarrollo local. Base: `http://127.0.0.1:3000/api`.

## Puesta en marcha

Requisitos: Node.js 24 o superior, PostgreSQL y un usuario PostgreSQL propietario de las tablas o con permisos para aplicar las migraciones. El frontend sigue siendo una demostración inicial; la compra completa se prueba por API.

En una instalación nueva, crear la base (una sola vez) con el usuario local correspondiente:

```bash
sudo -u postgres createdb --owner=matias brinda_express
```

Desde `backend`:

```bash
npm ci
cp -n .env.example .env
npm run db:setup
npm run db:seed
npm start
```

`db:setup` crea las tablas si la base está vacía y aplica los archivos de `database/migrations` una sola vez. En la base existente conserva los registros. Antes de migrar una base con datos, guardar un respaldo con `pg_dump`. Si hay correos existentes que solo difieren por mayúsculas o espacios, la migración se detiene; hay que resolver esa duplicación sin borrar cuentas a ciegas.

`db:seed` es opcional: agrega el catálogo ficticio que falta, sin restablecer productos ya editados. No ejecutar `database/schema.sql` directamente sobre una base existente. `npm run dev` reinicia al editar código y, por lo tanto, vacía los carritos en memoria.

Para crear un administrador propio:

```bash
npm run admin:create
```

El comando pide los datos y una contraseña que no muestra. Si el correo existe, informa el conflicto sin cambiar su rol ni su contraseña. El registro público siempre crea **clientes**.

## Configuración

| Variable | Valor inicial | Significado |
|---|---|---|
| `HOST` / `PORT` | `127.0.0.1` / `3000` | Servidor accesible desde esta computadora. |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Ver `.env.example` | Conexión con PostgreSQL; contraseña solo si corresponde. |
| `PGSCHEMA` | `public` | Esquema de la aplicación. |
| `DELIVERY_COST_CENTS` | `100000` | Envío de **$1000 ARS**, expresado en centavos. Para $1500 usar `150000`. |
| `DELIVERY_SLOTS` | `09:00-13:00,13:00-17:00,17:00-21:00` | Franjas de entrega programada. |
| `SESSION_HOURS` | `8` | Duración del token de acceso. |
| `AUTH_RATE_LIMIT` | `30` | Intentos de registro/login por IP cada 15 minutos, compartidos entre ambas rutas. |
| `TEST_DATABASE` | `brinda_express_test` | Base separada para pruebas automáticas. |

Después de modificar `.env`, reiniciar el backend. El nuevo envío se aplica a nuevos pedidos; los existentes conservan su costo. La reserva dura 30 minutos por regla de negocio. Fechas y franjas se validan usando `America/Argentina/Buenos_Aires`.

## Convenciones

- Éxito: `{ "data": ... }`, salvo `/health` y las respuestas 204 sin cuerpo.
- Error: `{ "error": "Mensaje para entender el problema" }`.
- Autenticación: encabezado `Authorization: Bearer <token>`; en Postman, Authorization → Bearer Token.
- El token aleatorio se entrega al ingresar; PostgreSQL guarda solo su hash SHA-256. No es un JWT. Cada petición consulta la sesión, la cuenta activa y su rol actual. Logout revoca ese token.
- Contraseñas protegidas con Argon2id, de 15 a 128 caracteres Unicode. No se les quitan espacios. Nombre y apellido: hasta 100 caracteres; correo: 254; teléfono obligatorio: 30. Nacimiento: fecha real, sin fechas futuras.
- IDs y cantidades del cuerpo JSON son números enteros. En las URLs son dígitos positivos. Los importes se devuelven como **texto decimal** (`"1250.15"`); los cálculos usan centavos enteros.
- Las rutas de escritura rechazan campos extra. No se aceptan precios, totales, rol, costo de envío ni plazos elegidos por el cliente de la compra.
- JSON máximo: 32 KB. No enviar contraseñas o tokens en la URL.
- Listados de productos, pedidos y usuarios: `limit` entre 1 y 100 (50 por defecto), `offset` entre 0 y 1000000 (0 por defecto). Las categorías se listan completas.

## Rutas

| Acceso | Método y ruta | Función |
|---|---|---|
| Público | `GET /health` | Indica que el proceso HTTP responde. |
| Público | `GET /configuracion` | Costo de envío, moneda, franjas, zona horaria y minutos de reserva. |
| Público | `POST /auth/registro` | Crear cliente; devuelve 201. |
| Público | `POST /auth/login` | Obtener token, vencimiento y usuario. |
| Sesión | `GET /auth/me` | Consultar la cuenta actual. |
| Sesión | `POST /auth/logout` | Revocar token y vaciar su carrito; 204. |
| Público | `GET /categorias` | Categorías activas. |
| Público | `GET /productos` | Productos y categorías activos; filtros `categoria`, `buscar`, `alcohol=true/false`. |
| Público | `GET /productos/:id` | Detalle de producto activo. |
| Cliente | `GET /carrito` | Carrito, disponibilidad y totales actuales. |
| Cliente | `PUT /carrito/items/:id` | Fijar cantidad absoluta con `{ "cantidad": 2 }`. |
| Cliente | `DELETE /carrito/items/:id` | Quitar producto. |
| Cliente | `DELETE /carrito` | Vaciar carrito; 204. |
| Cliente | `POST /pedidos` | Checkout: crear pedido y reservar stock; requiere `Idempotency-Key`. |
| Cliente | `GET /pedidos` | Pedidos propios. |
| Cliente | `GET /pedidos/:id` | Detalle propio, entrega, pago y tiempo restante. |
| Cliente | `POST /pedidos/:id/pago` | Pago simulado: `{ "resultado": "aprobado" }` o `"rechazado"`. |
| Cliente | `POST /pedidos/:id/cancelar` | Cancelar un pedido pendiente de pago. |
| Administrador | `GET /admin/categorias` | Categorías activas e inactivas. |
| Administrador | `POST /admin/categorias` | Crear categoría. |
| Administrador | `PATCH /admin/categorias/:id` | Editar campos enviados. |
| Administrador | `DELETE /admin/categorias/:id` | Baja lógica: `activo=false`. |
| Administrador | `GET /admin/productos` | Productos activos e inactivos, stock físico y reservado. |
| Administrador | `POST /admin/productos` | Crear producto. |
| Administrador | `PATCH /admin/productos/:id` | Editar producto, precio, stock o estado activo. |
| Administrador | `DELETE /admin/productos/:id` | Baja lógica. |
| Administrador | `GET /admin/pedidos` | Todos los pedidos. |
| Administrador | `GET /admin/pedidos/:id` | Detalle de cualquier pedido. |
| Administrador | `POST /admin/pedidos/:id/cancelar` | Cancelar antes del pago. |
| Administrador | `PATCH /admin/pedidos/:id/estado` | Avanzar preparación y entrega. |
| Administrador | `GET /admin/usuarios` | Listado básico, sin contraseñas ni tokens. |

Los administradores gestionan pedidos por `/admin`; las rutas de carrito y compras corresponden al rol cliente. Para practicar ambos roles se usan cuentas separadas.

## Cuerpos de ejemplo

Registro:

```json
{
  "nombre": "Matías",
  "apellido": "Prueba",
  "email": "cliente@example.test",
  "password": "Una frase de prueba extensa",
  "fechaNacimiento": "1995-04-12",
  "telefono": "1100000000"
}
```

Login utiliza solo `email` y `password`. Su respuesta contiene `data.token`, `data.token_type`, `data.vence_en` y `data.usuario`.

Producto nuevo (administrador):

```json
{
  "id_categoria": 1,
  "nombre": "Agua de prueba",
  "marca": "Demo",
  "presentacion_ml": 500,
  "precio": "1250.15",
  "stock": 10,
  "contiene_alcohol": false,
  "porcentaje_alcohol": "0.00"
}
```

Obligatorios: `id_categoria`, `nombre`, `presentacion_ml`, `precio`. Por defecto: `stock=0`, `activo=true`, sin alcohol, porcentaje cero. Opcionales: marca (100 caracteres), descripción (5000) e imagen URL http/https (2000). Nombre hasta 150, presentación positiva, stock no negativo, precio positivo con hasta dos decimales. Con alcohol el porcentaje debe ser mayor que 0 y menor o igual a 100; sin alcohol debe ser 0. Para editar, enviar solo los campos que cambian, manteniendo consistente la pareja alcohol/porcentaje.

Categoría: `{ "nombre": "Aguas", "descripcion": "Opcional", "activo": true }`. Nombre obligatorio hasta 100 caracteres, descripción hasta 5000; activa por defecto. Una categoría inactiva oculta sus productos del catálogo público.

Checkout inmediato:

```json
{
  "confirma_mayoria_edad": true,
  "entrega": {
    "tipo": "inmediata",
    "calle": "Calle de prueba",
    "numero": "123",
    "piso_departamento": "2 B",
    "ciudad": "CABA",
    "codigo_postal": "1000",
    "referencias": "Timbre de prueba"
  }
}
```

Enviar además `Idempotency-Key: compra-prueba-001`. Debe contener de 8 a 128 letras, números, guiones o guiones bajos. **Una clave por compra**: reutilizarla devuelve el pedido original de ese usuario, incluso con el carrito vacío; no lo modifica, no crea otro ni reinicia el plazo. Una nueva compra necesita otra clave.

Para entrega programada, usar `"tipo": "programada"` y agregar dentro de `entrega` una `fecha_programada` real en formato `AAAA-MM-DD` y `franja_horaria`, por ejemplo `"13:00-17:00"`. El inicio de la franja debe estar en el futuro. La dirección es obligatoria; piso/departamento y referencias son opcionales. Número y código postal se envían como texto para conservar letras o ceros iniciales.

## Stock, pagos y estados

`stock` es la cantidad física. `stock_reservado` suma las reservas activas que todavía no vencieron. `stock_disponible = stock - stock_reservado`.

El carrito no reserva ni guarda datos en PostgreSQL: vive en memoria y pertenece al token de sesión, con hasta 50 productos y cantidades de 1 a 999. Al cerrar sesión, vencer la sesión o reiniciar el servidor, se pierde. Un segundo login tiene un carrito distinto. El checkout revalida precios, productos activos, stock y edad, guarda una copia de nombre/presentación/precio/dirección/costo y vacía los ítems comprados del carrito.

Si hay alcohol, se exige edad de al menos 18 años calculada desde el nacimiento registrado **y** confirmación explícita. Un menor puede registrarse y comprar bebidas sin alcohol.

| Acción | Pedido | Reserva | Stock físico | Entrega |
|---|---|---|---|---|
| Checkout | `pendiente_pago` | `activa` | Sin cambio | `pendiente` |
| Pago aprobado | `confirmado` | `confirmada` | Descuenta una vez | `pendiente` |
| Pago rechazado | `cancelado` | `liberada` | Sin cambio | `cancelada` |
| Cancelar pendiente | `cancelado` | `liberada` | Sin cambio | `cancelada` |
| Pasan 30 minutos | `vencido` | `vencida` | Sin cambio | `cancelada` |

`vence_en` es una fecha absoluta fijada por el servidor. Consultar o recargar no suma tiempo. El detalle incluye `segundos_restantes` y `aviso_vencimiento` cuando quedan hasta 5 minutos. La limpieza corre al iniciar, cada minuto y al operar con pedidos. Incluso antes de esa limpieza, una reserva pasada de hora deja de restar disponibilidad. El pago tardío devuelve 410.

Un pedido admite un solo resultado de pago. Repetir el mismo resultado devuelve el existente; intentar cambiarlo devuelve 409. Los pagos son simulados: no ingresar tarjetas. La baja de un producto oculta nuevas compras; un pedido ya reservado conserva sus condiciones y puede pagarse antes de vencer.

Administración avanza en este orden, sin saltar ni retroceder:

```text
Pedido:  confirmado → en_preparacion → enviado  → entregado
Entrega: pendiente  → en_preparacion → en_camino → entregada
```

`PATCH /admin/pedidos/:id/estado` recibe `{ "estado": "en_preparacion" }`, después `enviado` y finalmente `entregado`. La entrega se actualiza en la misma transacción. No hay devolución/cancelación después del pago en este alcance.

Las operaciones que cambian inventario toman un candado transaccional de PostgreSQL y se ejecutan de a una. Así dos checkouts no reservan la misma última unidad y dos pagos no descuentan dos veces. Para este proyecto pequeño simplifica la consistencia; limita la concurrencia y puede evolucionar a bloqueos por producto. Las ediciones directas en SQL no pasan por estas reglas: usar la API para administrar stock. No se permite bajar el stock físico por debajo de lo reservado.

## Errores esperables

| Código | Significado |
|---|---|
| 400 | JSON, campos, cantidades, IDs, fecha, franja o clave inválidos. |
| 401 | Falta sesión, token inválido/vencido, cuenta inactiva o credenciales incorrectas. |
| 403 | Rol sin permiso o compra de alcohol no habilitada. |
| 404 | Ruta/recurso ausente; también pedido ajeno para no revelar datos. |
| 409 | Correo repetido, stock insuficiente, carrito lleno o transición/pago en conflicto. |
| 410 | Reserva vencida al intentar pagar. |
| 413 | Cuerpo JSON demasiado grande. |
| 429 | Demasiados intentos de registro/login; respetar `Retry-After`. |
| 500 | Error interno, sin detalles de SQL ni secretos en la respuesta. |
| 503 | Capacidad temporal del limitador de autenticación agotada. |

## Verificación y límites del alcance

```bash
# Crear una sola vez, si todavía no existe:
sudo -u postgres createdb --owner=matias brinda_express_test

# Desde backend:
npm test
npm run test:integration
npm run test:postman
```

`test:integration` crea un esquema temporal aleatorio dentro de una base cuyo nombre termina en `_test`, aplica esquema/migraciones/semillas, prueba y elimina únicamente ese esquema. Rechaza usar la misma base que `PGDATABASE`. No resta stock del catálogo de trabajo.

`test:postman` hace lo mismo y ejecuta la colección mediante **Newman** (disponible en esta computadora; en otra instalación, instalar su CLI antes de usar este comando). El entorno y el informe temporal contienen credenciales/tokens: se crean dentro de un directorio privado y se eliminan al finalizar.

Validación realizada: 7 pruebas unitarias, 212 de integración y la colección de 55 peticiones con 70 aserciones. Incluye concurrencia por última unidad, checkout y pagos repetidos, vencimiento, roles, propiedad de pedidos, mayoría de edad, precios históricos y estados de entrega. `npm run lint` se ejecuta desde la raíz.

### Cobertura ampliada del catálogo y PostgreSQL — 28/11/2026

Las 212 pruebas de integración se componen de las 17 anteriores, **23 casos nuevos de catálogo** y **172 casos SQL**. Las pruebas nuevas están en `backend/test/catalogo.integration.test.js` y `backend/test/restricciones.integration.test.js`. Se ejecutan con el mismo `npm run test:integration`; no requieren dependencias adicionales.

Catálogo: categorías activas/inactivas/vacías; filtro válido, vacío, repetido o inválido; búsquedas sin coincidencias; detalle inexistente o con ID inválido; productos ocultos y bebidas agotadas que deben seguir visibles con disponibilidad cero. Se comprueban códigos HTTP y el contenido de las respuestas.

La matriz SQL inserta datos válidos y luego intenta romper una regla por vez, verificando el código de error y, cuando corresponde, la columna o restricción responsable:

| Protección | Casos comprobados |
|---|---|
| Claves primarias | Rechazo de duplicados en las once tablas del esquema completo. |
| IDs automáticos | Las nueve tablas con IDENTITY no admiten reasignar el ID mediante UPDATE. |
| Campos obligatorios | 68 columnas NOT NULL, incluidas las incorporadas por migración. |
| Relaciones | Diez claves foráneas simples y la relación compuesta reserva → detalle; no se aceptan referencias inexistentes ni una reserva ajena al detalle. |
| Valores únicos | Roles/categorías, correo exacto y normalizado, producto por pedido, un pago/entrega por pedido, referencia de pago e idempotencia por cliente. Distintos clientes sí pueden usar la misma clave de checkout. |
| Productos e importes | Presentación y precios positivos, stock no negativo, coherencia alcohol/porcentaje, subtotal no negativo y total no inferior al subtotal. |
| Detalles y reservas | Cantidades/precios positivos y vencimiento posterior a creación. Subtotal generado: cálculo exacto y rechazo de edición manual. |
| Pagos y entregas | Método simulado, estados permitidos, monto positivo, costo no negativo y fecha/franja coherentes con la modalidad. |
| Límites válidos | Stock/costo cero, mínimos positivos, porcentaje 100, total igual al subtotal, todos los estados admitidos y datos opcionales nulos. |
| Conservación del historial | Rechazo del borrado de roles, usuarios, categorías, productos, pedidos y detalles con referencias. Borrar una cuenta sin compras elimina sus sesiones por cascada sin afectar otras. |
| Atomicidad | Un rollback deshace la modificación previa de stock cuando falla una operación relacionada. |

El esquema vacío, la repetición de migraciones y la semilla se verifican en el ejecutor. Los casos SQL usan una transacción y un SAVEPOINT por prueba: se vuelve al estado inicial tanto después de una aceptación como de un rechazo. Al terminar, se deshace la transacción y el ejecutor elimina únicamente su esquema temporal. No se modifica `brinda_express`.

**Alcance de las reglas:** PostgreSQL controla integridad y valores admitidos; la API controla además edad, confirmación para alcohol, teléfono obligatorio al registrarse, fechas futuras de entrega, franjas configuradas, cantidades disponibles y transiciones entre estados. Que SQL admita un estado no permite saltarse el orden de entrega a través de la API. La nulabilidad histórica de teléfono y claves/plazos de pedidos se conserva. Esta ampliación no requirió modificar el esquema ni las reglas de negocio.

Para probar por separado las claves de las columnas IDENTITY se usa INSERT con `OVERRIDING SYSTEM VALUE` solamente en los datos temporales de prueba; un UPDATE de ID fallaría antes por ser un valor generado. Referencia: [columnas de identidad de PostgreSQL](https://www.postgresql.org/docs/current/ddl-identity-columns.html).

Quedan fuera de esta entrega: interfaz completa de cliente/administrador, pagos reales, email de recuperación/verificación, GPS, reembolsos y despliegue público. Esta versión usa una sola instancia, carrito y limitador en memoria; para varias instancias hay que compartir ese estado. El cierre manual de una ventana de Postman no envía logout: el token vence o se revoca por la API.

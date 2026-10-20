# Recorrido del backend, en criollo

La idea para repasarlo juntos es seguir **una compra**, sin intentar aprender todos los archivos de golpe.

## 1. Abrir el negocio: configuración y conexión

`src/config/env.js` lee los ajustes: puerto, base de datos, envío y horarios. Es la ficha que dice **con qué datos se pone en marcha el negocio**. También revisa que esos valores tengan sentido.

`src/db/pool.js` usa esos ajustes para crear un grupo de conexiones con PostgreSQL. Pensalo como varias líneas de atención ya preparadas: cuando una consulta necesita hablar con la base, pide una línea, la usa y la devuelve. No es la base de datos ni una tabla; es quien administra las conexiones.

`src/server.js` comprueba que la base esté preparada, libera reservas vencidas, empieza a escuchar peticiones y programa la limpieza periódica. `src/app.js` arma la aplicación y conecta las rutas.

Primera práctica: `GET /api/health` y `GET /api/configuracion`. Después, cambiar el envío en `.env`, reiniciar y observar la respuesta.

## 2. La puerta de entrada: rutas y validaciones

Una **ruta** combina un método y una dirección: `GET /api/productos` pide información; `POST /api/pedidos` crea una compra.

El **controlador** recibe el pedido de Postman, llama a la parte que hace el trabajo y prepara el JSON de respuesta. La **validación** revisa que los datos tengan sentido antes de guardarlos. Por ejemplo, una cantidad de `-3` se frena acá.

Los archivos están agrupados por tema dentro de `src/modules`. En módulos chicos, el controlador está junto a la ruta; en los que tienen más trabajo, como pedidos, la lógica está separada en un servicio y las consultas de lectura en un repositorio.

Segunda práctica: consultar un producto válido y después pedir `/api/productos/abc`. Comparar 200 y 400.

## 3. Saber quién sos: registro, login y permisos

`modules/auth/auth.validation.js` contiene las validaciones que veníamos aprendiendo. `auth.controller.js` completa el trabajo: registra clientes, comprueba contraseñas y entrega sesiones.

La contraseña no se guarda tal cual: `utils/password.js` usa Argon2id para convertirla en un hash. Al ingresar, comprueba la contraseña contra ese hash.

El **token** es como una credencial temporal. Postman la manda en cada petición protegida. `middleware/auth.js` hace de portero: revisa si existe, si venció, si la cuenta está activa y qué rol tiene. Después deja seguir o devuelve 401/403.

El público se registra como cliente. Un administrador se crea por un comando local controlado; nadie puede hacerse administrador agregando `"rol": "administrador"` al registro.

Tercera práctica: login, `/auth/me`, intentar una ruta de administrador con el token de cliente y cerrar sesión.

## 4. Elegir productos: el carrito

`modules/carrito/carrito.store.js` guarda en memoria qué producto y cuántas unidades quiere cada sesión. No tiene SQL porque acordamos que el carrito no se guarda en PostgreSQL.

`carrito.service.js` consulta los productos para mostrar precios actuales y calcular subtotal, envío y total. Poner algo en el carrito todavía **no aparta mercadería**. Si otra persona compra antes, al confirmar podemos encontrarnos sin stock.

`PUT /carrito/items/5` con `cantidad: 2` significa «dejá dos unidades del producto 5». Repetirlo sigue dejando dos; no suma otras dos.

Cuarta práctica: agregar dos bebidas y mirar el subtotal y el stock. Reiniciar el servidor permite comprobar por qué decimos que el carrito vive en memoria.

## 5. Apartar mercadería: checkout y transacciones

`modules/pedidos/pedidos.service.js` lleva adelante la compra. Revisa el carrito otra vez, calcula los importes, valida la entrega y la edad, y crea pedido, detalles, entrega y reservas.

Una **transacción** significa «sale todo junto o no sale nada». Si se guarda el pedido pero falla la reserva, PostgreSQL deshace esa operación. No queremos medio pedido armado. `db/transaction.js` reúne `BEGIN`, `COMMIT`, `ROLLBACK` y la devolución de la conexión al pool.

Además usamos un **candado de inventario**: para decidir sobre el stock, las compras pasan de a una. Si queda una sola cerveza y dos personas intentan comprarla al mismo tiempo, la primera la reserva y la segunda recibe un conflicto de stock.

La reserva tiene una hora de vencimiento guardada por el servidor. Volver a abrir el pedido no reinicia esos 30 minutos. Cuando faltan cinco, la API avisa para que el futuro frontend pueda mostrar la advertencia.

La clave `Idempotency-Key` funciona como el número del trámite: si la respuesta se pierde y repetís el mismo trámite, el servidor encuentra el pedido que ya creó. Para una compra nueva, se usa otra clave.

Quinta práctica: checkout, repetirlo con la misma clave y observar que el ID y el plazo siguen iguales.

## 6. Cobrar y entregar

El pago es una simulación: le indicamos «aprobado» o «rechazado».

- Aprobado: se descuenta el stock físico y el pedido queda confirmado.
- Rechazado: se libera la reserva; la mercadería sigue disponible.
- Vencido: también se libera, y ya no se puede pagar ese pedido.

Repetir un pago aprobado no vuelve a descontar. Lo comprobamos con peticiones simultáneas en las pruebas.

Después el administrador pasa el pedido a preparación, enviado y entregado. El estado de la entrega acompaña al pedido. No puede marcarlo entregado antes de prepararlo.

Sexta práctica: recorrer las carpetas 04 y 05 de Postman y mirar cómo cambian pedido, reserva y stock.

## 7. Leer errores y entender las pruebas

`utils/errors.js` convierte los problemas en respuestas claras. Un 400 suele indicar datos mal enviados; 401, falta de sesión; 403, permisos; 409, un conflicto como stock insuficiente; 410, reserva vencida.

Las pruebas unitarias verifican piezas chicas, como una fecha o un cálculo. Las de integración hacen pedidos HTTP reales y consultan PostgreSQL. Se ejecutan en `brinda_express_test`, dentro de un esquema temporal, para poder crear y borrar los datos de esa corrida sin tocar el catálogo de trabajo.

Para el repaso conviene empezar por los puntos 1 a 3 y avanzar de a uno. La [guía de API](backend-api.md) queda como referencia de rutas y reglas; la [colección de Postman](../postman/README.md) pone esas reglas en práctica.

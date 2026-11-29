# Frontend de Brinda Express

## Qué está listo

El catálogo público consulta los productos reales del backend. Permite buscar por nombre o marca, combinar categorías con el filtro de alcohol, avanzar por páginas y abrir el detalle actualizado de un producto. Se adapta a computadora y celular.

Las tarjetas muestran nombre, marca, presentación, precio en pesos argentinos y disponibilidad. Esta última usa `stock_disponible`, que ya descuenta las reservas vigentes; no usa el stock físico como si todo estuviera libre.

También están disponibles el registro, ingreso y cierre de sesión, y el carrito para clientes: agregar, cambiar cantidades, quitar productos y vaciarlo. El resumen usa los importes calculados por el backend. También está conectado el recorrido de compra: dirección, entrega inmediata o programada, reserva de stock, pago simulado, cancelación y recuperación al recargar.

Los productos sin stock siguen visibles. Cuando no hay foto o no se puede cargar, aparece una ilustración genérica con la leyenda **Imagen ilustrativa**, sin atribuirle un envase real al producto.

## Cómo abrirlo

Se necesitan dos terminales. Desde la raíz del proyecto:

```bash
# Terminal 1: API
npm --prefix backend start
```

```bash
# Terminal 2: interfaz
npm run dev
```

Abrir la dirección que muestra Vite, habitualmente `http://localhost:5173`. Si es una instalación nueva, instalar primero las dependencias con `npm ci` en la raíz y `npm ci` dentro de `backend`, y seguir la configuración de base de datos de [la guía del backend](backend-api.md).

Otros comandos desde la raíz:

```bash
npm run lint
npm run build
npm run preview
```

`build` genera `frontend/dist`; `preview` permite revisar esa compilación localmente. No publica el sitio en Internet.

## Dónde está cada parte, en criollo

| Archivo dentro de `frontend/src` | Para qué sirve |
| --- | --- |
| `App.jsx` | Arma la página y recuerda qué búsqueda, filtros, página y producto elegiste. |
| `components/ProductCard.jsx` | Dibuja una tarjeta. Recibe los datos de un producto y avisa cuando pedís ver su detalle. |
| `components/ProductDetail.jsx` | Abre la ficha y pide al backend los datos actuales. Se puede cerrar con el botón, Escape o tocando fuera. |
| `components/ProductImage.jsx` | Muestra la foto; si falta o falla, usa la ilustración. |
| `components/BeverageArt.jsx` | Dibuja las ilustraciones genéricas de bebidas. |
| `components/Icon.jsx` | Reúne los íconos pequeños que usamos en botones y controles. |
| `hooks/useApi.js` | Se ocupa de pedir datos, informar carga/error y permitir un reintento. Un hook es una función de React que reutiliza este comportamiento. |
| `services/api.js` | Hace las consultas y arma las direcciones con búsqueda, filtros y página. |
| `utils/format.js` | Presenta precios, tamaños y graduación con el formato de Argentina. |
| `App.css` | Define el diseño de la página y su adaptación al ancho de pantalla. |
| `index.css` | Define los estilos generales, colores y foco visible del teclado. |

El recorrido es: elegís un filtro → `App` cambia esa selección → `useApi` consulta la dirección que armó `api.js` → el backend devuelve datos → las tarjetas se vuelven a dibujar.

Si cambiás de filtro antes de que termine una consulta, se cancela la anterior. Así una respuesta lenta no pisa la selección más reciente.

## Cómo funciona la búsqueda y la paginación

- Escribí un nombre o marca y presioná **Buscar** o Enter. No se envía una consulta por cada letra.
- Las categorías y el selector de alcohol se aplican al elegirlos; se combinan con la búsqueda ya enviada.
- Cambiar la búsqueda o un filtro vuelve a la primera página. **Limpiar filtros** restablece todo.
- Se muestran 12 productos por página. Se pide un producto extra para saber si existe una página siguiente, porque la API no devuelve un total.
- La pantalla informa cuántos productos hay **en esa página**, sin presentarlo como el total del catálogo.
- Si falla la consulta, aparece **Reintentar**. Un fallo de categorías no impide ver los productos.

## Verificación realizada — 28/11/2026

Compilación y ESLint correctos. Se ejecutaron 17 escenarios de navegador en Chrome con una herramienta temporal de pruebas, sin agregar dependencias al proyecto:

1. Catálogo real: 24 productos accesibles en dos páginas y categorías reales.
2. Avance y retroceso sin duplicaciones ni omisiones.
3. Filtro combinado por categoría y ausencia de alcohol, con reinicio de página.
4. Búsqueda por marca y eliminación de espacios al principio/final.
5. Búsqueda sin coincidencias, caracteres especiales y limpieza de filtros.
6. Producto agotado, detalle real, navegación de teclado, Escape y restitución del foco.
7. Precio con centavos y aviso para productos con alcohol.
8. Producto retirado: respuesta 404 y cierre de la ficha.
9. Fallo del detalle, reintento y cierre al tocar fuera.
10. Fallo del catálogo y recuperación sin recargar toda la página.
11. Fallo y reintento de categorías, manteniendo el listado disponible.
12. Catálogo vacío sin error ni falsa página siguiente.
13. Imagen válida, ausente y rota.
14. Respuesta anterior lenta al cambiar de categoría.
15. Catálogo simulado de 77 productos, accesible completo por páginas.
16. Anchos de 320, 390, 768 y 1440 píxeles sin desborde horizontal; filtros y detalle desde celular.
17. Ausencia de errores JavaScript en el navegador.

Las consultas reales fueron GET. Los fallos, imágenes de prueba y el catálogo ampliado se simularon interceptando respuestas en el navegador; no se modificó la base. También se inspeccionaron capturas de escritorio, celular y detalle. Estas comprobaciones no agregan una suite permanente al repositorio.

Para practicar manualmente: buscar `Bodega Demo`, combinar **Cervezas** con **Sin alcohol**, probar una búsqueda inexistente, limpiar filtros, pasar de página y abrir un producto agotado. Probar luego la misma navegación con la ventana angosta y con el teclado.

## Registro, ingreso y sesión — 28/11/2026

La cabecera ahora ofrece **Ingresar** y **Crear cuenta**. Los formularios usan las rutas existentes del backend; no se modificaron su esquema, sus permisos ni sus reglas.

### Recorrido del usuario

1. **Crear cuenta** pide nombre, apellido, correo, teléfono, fecha de nacimiento, contraseña y repetición de la contraseña.
2. La contraseña requiere entre 15 y 128 caracteres, como ya exige el backend. Puede ser una frase; los espacios de la contraseña se conservan.
3. El formulario marca los campos incorrectos y enfoca el primero. La repetición se verifica en la pantalla, pero no se envía al servidor.
4. Al completar el registro, aparece la confirmación y se abre **Ingresar**, con el correo completado y la contraseña vacía. El registro no inicia sesión automáticamente.
5. Después de ingresar, la cabecera muestra el nombre, el rol y **Cerrar sesión**.

El registro público siempre crea clientes. Los administradores existentes entran por el mismo formulario; su creación sigue siendo por el comando local del backend. No hay un selector para darse permisos de administrador. La fecha de nacimiento se usa para las reglas de compra de alcohol; el registro no prohíbe crear cuentas a menores.

Los errores de correo duplicado, credenciales incorrectas y exceso de intentos aparecen dentro del formulario. Mientras se envía una solicitud, no se puede enviarla otra vez ni cerrar/cambiar el formulario. Las solicitudes tienen un límite de espera de 15 segundos y el formulario vuelve a habilitarse si fallan. Si se pierde la respuesta de un registro, se avisa que puede probarse el ingreso porque la cuenta podría haberse creado.

### La sesión, en criollo

El backend entrega una credencial temporal: un **token**. Es lo que la web presenta para demostrar que ya ingresaste. La contraseña solo se usa para enviar el formulario; la aplicación no la guarda en el almacenamiento del navegador.

- Para la sesión se guardan únicamente el token y su vencimiento en `sessionStorage`, con la clave `brinda-express.session`. Este almacenamiento permite conservarlos al recargar la pestaña. No se usa `localStorage`. [Referencia de sessionStorage en MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage).
- Al volver a abrir la página en esa pestaña, se consulta `GET /api/auth/me`. El nombre y el rol se toman del servidor, nunca de un perfil guardado en el navegador.
- Al recuperar el foco de la ventana se vuelve a verificar la sesión. También hay un temporizador para avisar cuando llega el vencimiento informado por el backend.
- Si el servidor responde que la sesión no sirve o venció, se elimina la credencial local y se pide ingresar de nuevo. El catálogo sigue disponible.
- Si falla la conexión al comprobar la sesión, se conserva la credencial y se ofrece **Reintentar sesión**; no se presenta ese fallo como un cierre confirmado.
- **Cerrar sesión** llama al backend para revocar la credencial y vaciar el carrito de esa sesión. Si la llamada falla, la web avisa y permite reintentar. Una respuesta 401 al cerrar se trata como una sesión que ya estaba cerrada.
- Si el navegador bloquea el almacenamiento, el acceso funciona en memoria y la pantalla avisa que se perderá al recargar.

El token viaja en la cabecera `Authorization`, no en la URL. `sessionStorage` es accesible al JavaScript de la página: no equivale a una cookie HttpOnly ni es una protección frente a scripts maliciosos. Cerrar una pestaña o borrar el almacenamiento tampoco revoca por sí solo el token en el servidor; la revocación ocurre con logout o por el vencimiento del servidor. Las validaciones del frontend ayudan a completar el formulario; la autorización sigue estando en el backend.

### Archivos nuevos para el repaso

| Archivo dentro de `frontend/src` | Responsabilidad |
| --- | --- |
| `components/AuthControls.jsx` | Muestra botones de acceso, usuario/rol o recuperación de sesión en la cabecera. |
| `components/AuthDialog.jsx` | Abre/cierra la ventana y alterna entre ingreso y registro. |
| `components/AuthForm.jsx` | Maneja los valores, valida y envía el formulario. |
| `components/AuthField.jsx` | Reutiliza el dibujo de un campo, su ayuda y sus errores; permite mostrar/ocultar contraseñas. |
| `hooks/useAuth.js` | Coordina ingreso, comprobación, vencimiento y cierre de sesión. |
| `utils/auth-state.js` | Define cómo cambia el estado y evita que respuestas viejas recuperen una sesión cerrada. |
| `services/session.js` | Lee/guarda/borra la credencial por pestaña. |
| `utils/auth-validation.js` | Comprueba campos y arma el cuerpo que se envía, sin rol ni confirmación de contraseña. |
| `auth.css` | Estilos de formularios, cabecera de usuario y avisos. |

`services/api.js` se amplió para aceptar POST, JSON, token, respuestas vacías de logout, cancelación y límite de espera. El catálogo conserva su función `getData`. El plazo y la cancelación se combinan con las APIs estándar del navegador. [Referencia de AbortSignal.timeout en MDN](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static).

### Pruebas de esta etapa

Se agregó una suite permanente, sin dependencias nuevas:

```bash
# Desde la raíz, no requiere PostgreSQL:
npm run test:frontend
```

Las **28 pruebas** de `frontend/test/auth.test.js` cubren límites de contraseña Unicode, confirmación, campos, fechas reales y día argentino, payload sin rol, restauración, respuestas tardías, logout fallido, almacenamiento, errores HTTP, respuestas 204, plazo máximo y cancelación.

También se ejecutaron **17 escenarios en Chrome** con una herramienta temporal fuera del repositorio: registro real, login de cliente y administrador, duplicados, validación de campos, doble envío, recarga, perfil alterado en almacenamiento, cierre con revocación real, fallo y reintento de conexión, sesión vencida, límite de intentos, almacenamiento corrupto o bloqueado, teclado y registro/login/logout completos en celular. Las cuentas y sesiones de estos recorridos se crearon en un esquema propio de `brinda_express_test`, eliminado al finalizar; no en la base de trabajo.

Además pasaron nuevamente los **17 escenarios del catálogo**, junto con la compilación y ESLint. Se inspeccionaron capturas de registro, ingreso y celular. Los escenarios de navegador son una verificación ejecutada en esta etapa; el comando permanente incluye estas 28 pruebas unitarias, no esos recorridos de Chrome. Las etapas siguientes agregan casos al mismo comando.

### Práctica manual sugerida

Con el backend y Vite encendidos, abrir **Crear cuenta**, completar el formulario y luego ingresar con ese correo. Comprobar el nombre en la cabecera, recargar y cerrar sesión. Probar también contraseña incorrecta y correo duplicado. Este recorrido manual crea una cuenta real en la base local de desarrollo; las cuentas ficticias usadas en las pruebas automáticas ya fueron eliminadas.

## Carrito de la sesión — 28/11/2026

### Qué puede hacer el cliente

- Agregar una unidad desde una tarjeta o desde el detalle del producto.
- Abrir **Carrito** en la cabecera o desde el aviso de agregado. El contador suma unidades: dos botellas y una lata cuentan como tres.
- Cambiar cantidades con **− / +** o escribirlas y confirmar con **Actualizar cantidad** o Enter.
- Quitar un producto o vaciar todo el carrito, con confirmación y posibilidad de cancelar.
- Ver precio por unidad, importe de cada renglón, subtotal, envío y total en pesos argentinos.
- Actualizar el carrito para consultar nuevamente cantidades, disponibilidad y precios.

El invitado ve **Ingresá para agregar**, que abre el formulario de ingreso. Después de entrar debe pulsar **Agregar al carrito**; no se agrega nada automáticamente. Los administradores no ven acciones de compra. Las restricciones de acceso siguen verificándose en el backend.

### Cómo funciona, en criollo

El carrito es una lista que el servidor guarda mientras dura esa sesión. La pantalla le pide la lista y la dibuja. Cuando tocás **+**, envía la cantidad nueva; por ejemplo, manda `cantidad: 3`, no la instrucción «sumá uno». Para agregar desde el catálogo primero consulta la cantidad actual y después envía una unidad más.

Se procesa un cambio por vez para que dos clics rápidos no se pisen. Mientras se guarda, los controles quedan deshabilitados y los importes anteriores no se presentan como un cambio confirmado. Al llegar la respuesta, se muestran las cantidades y los importes que calculó el servidor. El frontend no vuelve a sumar los precios ni tiene el envío de $1000 escrito como un valor fijo.

Si el servidor rechaza una cantidad por stock o por capacidad, se muestra el motivo y se vuelve a leer el carrito. Si se corta la conexión después de enviar un cambio, este podría haberse guardado: se pide **Actualizar carrito** para comprobarlo antes de permitir otra modificación. No se repite automáticamente el agregado.

Reglas que ya tenía el backend y que respeta la interfaz:

- Hasta 50 productos diferentes, con cantidades enteras de 1 a 999, sin superar el stock disponible. Para dejar cero unidades se usa **Quitar**.
- Agregar no descuenta ni reserva stock. La reserva se realiza al iniciar el checkout, explicado más abajo.
- Los precios y la disponibilidad pueden cambiar mientras armás la compra. Se consultan al abrir, actualizar o volver a la ventana; los cambios también reciben un resumen del servidor.
- Un carrito vacío tiene subtotal, envío y total cero.
- El carrito pertenece al token de la sesión. Recargar la misma pestaña lo recupera si esa sesión y el servidor siguen activos. Un nuevo ingreso obtiene otro carrito; no es un historial persistente de la cuenta.
- El carrito vive en memoria del backend: no se guarda en PostgreSQL, `localStorage` ni `sessionStorage`. Reiniciar el servidor lo pierde.
- Cerrar o vencer la sesión retira el carrito visible. Las respuestas que lleguen tarde de otra sesión no reemplazan el carrito del nuevo usuario. Un cambio de rol obliga a verificar nuevamente el perfil.

### Archivos para repasar

| Archivo dentro de `frontend/src` | Responsabilidad |
| --- | --- |
| `components/AddToCartButton.jsx` | Ofrece ingresar o agregar; indica stock y unidades que ya están en el carrito. |
| `components/CartButton.jsx` | Muestra el acceso y el contador de unidades en la cabecera. |
| `components/CartDialog.jsx` | Organiza el panel lateral: vacío, carga, error, productos, vaciado y resumen. |
| `components/CartItem.jsx` | Dibuja un producto y permite editar o quitar su cantidad, cuidando el foco del teclado. |
| `components/CartFeedback.jsx` | Muestra confirmaciones, errores y el acceso para ver el carrito. |
| `hooks/useCart.js` | Conecta el carrito con la sesión y con React; actualiza al recuperar el foco. |
| `services/cart-client.js` | Hace las solicitudes, procesa un cambio por vez e ignora respuestas de sesiones anteriores. |
| `utils/cart.js` | Valida cantidades y cuenta unidades. No calcula importes. |
| `cart.css` | Define botones y panel lateral, adaptados a escritorio y celular. |

`App.jsx` coordina el catálogo, la sesión y el carrito para abrir un solo diálogo a la vez. Las tarjetas y el detalle incorporan el botón de agregado. `useAuth.js` permite invalidar la credencial cuando el carrito recibe un 401 del servidor. Las rutas y reglas del backend no cambiaron.

### Verificación realizada

La etapa de carrito llevó la suite permanente a **51 pruebas**: las 28 de autenticación y 23 de carrito. Las nuevas están en `frontend/test/cart.test.js`: cantidades, contador, solicitudes con credencial, lectura antes del agregado, doble clic, respuestas perdidas, cambios de stock, quitar/vaciar, errores de permisos y respuestas tardías después de cambiar de sesión.

Además se ejecutaron **17 escenarios del carrito en Chrome**, con una herramienta temporal fuera del repositorio:

1. Invitado: ingreso desde carrito o tarjeta, sin superponer diálogos.
2. Carrito vacío y agregado real, sin descontar ni reservar stock.
3. Agregado desde detalle, contador de unidades y totales exactos con centavos y envío.
4. Cantidades con botones/teclado, validación y conservación del foco.
5. Quitar, cancelar el vaciado y confirmar el vaciado con total cero.
6. Stock agotado o modificado, precio actualizado y producto retirado.
7. Límite de 999 unidades desde el panel y desde el catálogo.
8. Respuesta lenta y doble clic sin duplicar el agregado.
9. Respuesta perdida después de guardar: recuperación sin repetir el cambio.
10. Recarga, nueva sesión de la misma cuenta, logout y cambio de usuario.
11. Fallo de conexión del carrito, manteniendo el catálogo disponible, y reintento.
12. Respuesta tardía de la sesión anterior sin mezclar carritos.
13. Sesión vencida en el servidor: 401 y retiro de los datos privados.
14. Administrador sin compra y cambio de rol detectado con 403.
15. Capacidad de 50 productos: rechazo del producto 51 sin perder los anteriores.
16. Agregar, editar y quitar a 320/390/768/1440 píxeles; Escape, foco y ausencia de desbordes.
17. Ausencia de errores JavaScript durante el recorrido.

También volvieron a pasar los **17 escenarios de autenticación** y los **17 del catálogo**. Compilación y ESLint correctos; capturas del carrito en escritorio y celular inspeccionadas. Todas las escrituras de estas pruebas se hicieron en esquemas propios de `brinda_express_test`, eliminados al finalizar. El catálogo real se consultó sin modificar la base de trabajo.

Los recorridos de Chrome son comprobaciones ejecutadas en esta etapa; no están incluidos en `npm run test:frontend`. No se agregaron dependencias al proyecto.

### Práctica manual sugerida

1. Con API y Vite encendidos, ingresá con una cuenta de cliente.
2. Agregá dos unidades de un producto desde el catálogo y otro desde su detalle.
3. Abrí **Carrito** y compará el contador, los importes por producto, el envío y el total.
4. Probá los botones de cantidad, escribir una cantidad y confirmar, y escribir cero para ver la validación.
5. Quitá un producto. Probá **Vaciar carrito**, primero cancelando y después confirmando.
6. Volvé a agregar algo y recargá: debería conservarse en esa sesión. Cerrá sesión y volvé a ingresar: comienza un carrito nuevo.

## Compra, entrega y pago simulado — 28/11/2026

### Recorrido del cliente

1. En el carrito, **Continuar con la compra** abre el formulario de entrega. Solo se habilita con productos disponibles y una cuenta de cliente verificada.
2. Completá calle, número, ciudad y código postal. Piso/departamento y referencias son opcionales. Número y código postal se mantienen como texto para conservar letras y ceros.
3. Elegí **Lo antes posible** o **Elegir día y horario**. La entrega programada usa las franjas que devuelve `/configuracion`; la fecha debe ser real y el inicio de la franja debe estar en el futuro, con horario argentino. El backend vuelve a validarlo.
4. Si hay alcohol, se pide confirmación explícita de mayoría de edad. El servidor también comprueba la fecha de nacimiento de la cuenta; marcar el casillero no habilita a un menor.
5. **Reservar y continuar al pago** crea el pedido, reserva las unidades durante 30 minutos y retira los productos comprados del carrito. Todavía no descuenta el stock físico.
6. La pantalla muestra número de pedido, dirección, productos, importes del servidor y tiempo restante. Al quedar hasta cinco minutos aparece un aviso.
7. **Simular pago aprobado** confirma y descuenta el stock una sola vez. **Simular pago rechazado** cancela y libera la reserva. **Cancelar pedido** pide confirmación y libera las unidades sin registrar un pago.

El pago es de prueba: no cobra dinero ni pide tarjetas. El importe aparece junto a los botones de pago, también en celular. Los pedidos conservan los precios y condiciones con los que se crearon. El envío inicial sigue siendo $1000 ARS; la pantalla consulta al backend y no fija ese valor en el código.

Cerrar la ventana de compra no cancela el pedido. El acceso **Continuar compra** permite retomarlo. No se habilita armar otra compra mientras hay una reserva pendiente o una creación cuyo resultado todavía debe comprobarse. Al completar o terminar el pedido, se puede volver al catálogo para empezar otro.

### Cómo evita duplicados, en criollo

Cada intento de compra recibe un identificador único, como el número de un trámite. Se manda en la cabecera `Idempotency-Key`. Si el servidor guardó el pedido pero se cortó la conexión antes de responder, la pantalla conserva ese mismo identificador. **Reintentar la misma compra** recupera el pedido existente o completa ese mismo intento, sin pedirle al servidor que cree otro diferente.

No se repite una creación automáticamente al recargar. Si el número de pedido ya se conoce, se recupera mediante una consulta GET. Después de perder la respuesta de un pago o cancelación, la pantalla pide **Actualizar estado del pedido** y bloquea otras operaciones hasta conocer el resultado. Un rechazo conocido de la reserva permite corregir el formulario, conservando la dirección escrita.

Se procesa una operación por vez y se descartan respuestas de sesiones anteriores. Los 401 piden ingresar de nuevo; los 403 vuelven a comprobar el rol. El rechazo por edad se muestra como tal, sin confundirlo con un pago rechazado.

### Recuperación y vencimiento

- La referencia de compra se guarda en `sessionStorage`, separada por cuenta, con la clave `brinda-express.checkout:<id_usuario>`. No se duplica el token ni se guardan datos bancarios.
- Antes de enviar la reserva se guardan temporalmente su clave y los datos de entrega necesarios para repetir el mismo intento. Al confirmar que existe el pedido, se reemplazan por su número: ya no se conserva la dirección en ese registro del navegador.
- Los datos y el estado del pedido siempre se consultan al servidor, que verifica que pertenezca a la cuenta. Un ID modificado en el almacenamiento no da acceso a pedidos ajenos.
- Cerrar o vencer la sesión oculta los datos de la compra. Volver a ingresar con la misma cuenta en esa pestaña puede recuperar su referencia. Otra cuenta tiene una referencia independiente y no ve la anterior.
- Si el navegador bloquea el almacenamiento, se puede continuar en memoria y aparece el aviso de mantener la pestaña abierta. Sin la referencia guardada no se garantiza recuperación tras recargar.
- El reloj parte de los segundos que devuelve el servidor, descontando el tiempo transcurrido. Se consulta nuevamente al recuperar el foco, cada 30 segundos si el pedido está pendiente y al llegar a cero. Recargar no cambia `vence_en` ni reinicia los 30 minutos. El servidor decide si un pago llegó a tiempo.
- Un pedido vencido o cancelado no devuelve automáticamente los productos al carrito: hay que armar una nueva selección con el stock y precios actuales.
- Esta recuperación cubre la compra en curso por cuenta y pestaña. El historial completo y el acceso desde otra pestaña o dispositivo corresponden a la siguiente etapa. Los pedidos ya creados siguen en PostgreSQL aunque se borre el almacenamiento local.

### Archivos para repasar

| Archivo dentro de `frontend/src` | Responsabilidad |
| --- | --- |
| `components/CheckoutDialog.jsx` | Abre la compra, muestra el paso actual y maneja carga, recuperación y errores. |
| `components/CheckoutForm.jsx` | Recoge dirección, modalidad, fecha/franja y confirmación de edad; enfoca los campos incorrectos. |
| `components/CheckoutOrder.jsx` | Muestra el estado, el reloj y los controles de pago simulado y cancelación. |
| `components/CheckoutSummary.jsx` | Presenta productos, importes y dirección del carrito o del pedido. |
| `hooks/useCheckout.js` | Conecta la compra con React y la cuenta; consulta el estado al volver a la ventana y durante la reserva. |
| `services/checkout-client.js` | Conserva la clave de la compra, ordena las operaciones y evita usar respuestas antiguas. |
| `services/checkout-storage.js` | Guarda y valida la referencia mínima de recuperación por cuenta y pestaña. |
| `utils/checkout.js` | Valida dirección, fechas, franjas y confirmación; prepara el envío y formatea el tiempo restante. |
| `checkout.css` | Define el formulario, resumen, pago y adaptación a celular. |

`services/api.js` acepta la cabecera de idempotencia. `App.jsx` coordina las ventanas y actualiza catálogo/carrito cuando cambia el pedido. `useApi.js` mantiene estable la función de reintento para reutilizarla en esa actualización. El backend, sus rutas y las dependencias no cambiaron.

### Verificación realizada

`npm run test:frontend` ejecuta ahora **81 casos** en tres archivos: 28 de sesión, 23 de carrito y 30 nuevos de compra. Según la presentación del ejecutor de Node, la salida puede agruparlos en tres archivos. La suite de compra está en `frontend/test/checkout.test.js` y también puede verse en detalle con `node frontend/test/checkout.test.js`.

Los casos nuevos comprueban datos de entrega, caracteres Unicode, fechas reales, horario argentino, franjas futuras, confirmación de alcohol, cabecera de idempotencia, doble envío, recuperación tras respuestas perdidas, permisos, vencimiento, cancelación, respuestas antiguas y almacenamiento corrupto/bloqueado o de otra cuenta.

Se ejecutaron además **15 escenarios nuevos de Chrome**:

1. Campos de dirección, límites y foco del primer error.
2. Reserva real, un solo envío ante doble clic, totales exactos y carrito vaciado sin descontar stock físico.
3. Recarga y reapertura sin cambiar el plazo; pago aprobado y descuento único.
4. Entrega programada con franjas configuradas y pago rechazado que libera stock.
5. Cancelación con confirmación y posibilidad de seguir con la compra.
6. Aviso de últimos minutos y vencimiento real, acelerado solamente en el esquema de pruebas.
7. Respuesta de creación perdida y recuperación después de recargar con la misma clave, sin duplicar pedidos.
8. Respuesta del pago perdida y recuperación por consulta, sin repetir el cobro simulado.
9. Cambio de stock antes de reservar, sin crear pedido y conservando los datos de entrega.
10. Alcohol: falta de confirmación, rechazo del menor y aceptación del adulto confirmado.
11. Separación entre cuentas, compra de otro usuario sin borrar la referencia anterior y recuperación tras logout/vencimiento de sesión.
12. Fallo de configuración de entrega y reintento.
13. Fallo al consultar un pedido, bloqueo de pagos y recuperación.
14. Flujo a 320/390/768/1440 píxeles, pago desde celular, Escape, devolución del foco y ausencia de desbordes.
15. Ausencia de errores JavaScript durante el recorrido.

Volvieron a pasar los **17 escenarios de catálogo, 17 de sesión y 17 de carrito**: 66 escenarios de navegador en total en esta etapa. Compilación, ESLint y revisión de formato correctos. Se inspeccionaron capturas de entrega, pago y confirmación, en escritorio y celular.

Las cuentas, pedidos, reservas y pagos de prueba se crearon en esquemas propios de `brinda_express_test`, eliminados al terminar. No se modificó la base de trabajo. Los recorridos de Chrome se ejecutaron con herramientas temporales fuera del repositorio; no forman parte de `npm run test:frontend` ni agregaron dependencias al proyecto.

### Práctica manual sugerida

Con backend y frontend encendidos, ingresá como cliente, agregá un producto y abrí **Carrito → Continuar con la compra**. Completá una dirección de prueba, reservá y verificá el reloj y el total. Cerrá la ventana, recargá y usá **Continuar compra**. Probá el pago aprobado.

Armá compras nuevas para probar entrega programada, pago rechazado y cancelación. Para alcohol, verificá el casillero de mayoría de edad. Estas pruebas manuales sí crean pedidos en tu base local: aprobar el pago simulado descuenta stock real del catálogo local, aunque no se mueva dinero.

## Qué sigue

Sigue el historial de pedidos del cliente: listado, detalle y seguimiento de entrega. Después, el panel administrador. El repaso guiado del backend y la práctica conjunta de Postman siguen aplazados. Los pagos reales y el despliegue público continúan fuera del alcance actual.

# Bitácora de desarrollo

## Sprint 1 — 20 al 23 de agosto de 2026

### Objetivo

Definir el alcance y crear el modelo inicial de la base de datos de Brinda Express.

### Trabajo realizado

- Configuración del tablero Scrum en Trello.
- Definición del alcance y las reglas de negocio.
- Identificación de entidades y atributos.
- Definición de claves y relaciones.
- Creación del diagrama entidad-relación.
- Actualización del README y la documentación.

### Resultado

El modelo inicial quedó preparado para su revisión con el tutor y posterior implementación en PostgreSQL.

### Próximo paso

Aplicar las devoluciones del tutor y comenzar la creación de la base de datos.


## Backend del alcance inicial — 18 de octubre de 2026

### Trabajo ejecutado

- Registro de clientes, login/logout, sesiones con token opaco y permisos por rol; creación controlada de administradores por terminal.
- Catálogo público con filtros, administración de productos/categorías y baja lógica; actualización de stock respetando reservas.
- Carrito en memoria por sesión, cálculo de importes en centavos y checkout con clave de idempotencia.
- Reservas de 30 minutos, aviso durante los últimos 5, liberación por vencimiento/cancelación/rechazo y descuento único al aprobar el pago simulado.
- Pedido con precios, nombre, presentación, dirección y costo históricos; acceso restringido al propietario o administrador.
- Entregas inmediatas/programadas, validación de mayoría de edad y avance controlado de preparación/envío/entrega.
- Migración aplicada a la base local con respaldo previo; cuentas ficticias y entorno local de Postman preparado.
- Colección Postman y guías de instalación, API y recorrido pedagógico.

### Decisiones confirmadas o ajustadas

- Matías pidió pasar de escribir él mientras se lo guía a completar el backend y repasarlo juntos después.
- Envío fijo inicial **$1000 ARS**, modificable por `.env`; horarios 09–13, 13–17 y 17–21 aprobados. Los pedidos previos conservan su costo.
- El registro público crea clientes; los administradores se crean por comando local. Las cuentas de práctica permiten probar ambos roles.
- Se adoptaron tokens aleatorios con hash en PostgreSQL y revocación por logout. El carrito sigue fuera de la base.
- La reserva consumida se llama `confirmada` en el esquema real; el pedido vencido conserva estado `vencido`, distinto de `cancelado`. La documentación anterior se actualizó para coincidir.
- La prueba aislada se realiza en `brinda_express_test`, creada por Matías. Cada corrida genera y elimina su propio esquema temporal.

### Verificación realizada

- 7 pruebas unitarias y 17 de integración correctas.
- 55 peticiones de la colección ejecutadas con Newman: 70 aserciones correctas.
- Casos comprobados: última unidad con compradores simultáneos, checkout/pago repetidos, vencimiento, permisos, pedidos ajenos, edad, stock reservado, totales exactos y entrega.
- ESLint correcto. Importar y recorrer la colección en la aplicación Postman queda como práctica manual conjunta; la verificación automática ya se ejecutó.

### Git y tareas pendientes

- Último commit local confirmado antes de esta implementación: `1bf4ece` (`feat(auth): rechazar fechas futuras y separar validaciones`).
- La implementación del backend de esta entrada queda como cambios locales para revisión. No se creó ni se subió un commit nuevo de este trabajo.
- Pendiente: repaso docente/alumno, práctica manual de Postman, revisión y commit de estos cambios, frontend de compra y panel administrador. Los pagos reales y el despliegue público no forman parte de esta entrega.


## Cierre de pruebas pendientes — 28 de noviembre de 2026

### Trabajo realizado

- Publicados en GitHub los commits `1bf4ece` y `18ca676`; `main` quedó sincronizada antes de comenzar esta ampliación.
- Matías decidió dejar el repaso guiado y el recorrido manual de Postman para más adelante y avanzar con los casos de pruebas pendientes.
- Agregados 23 casos automáticos del catálogo: categorías, filtros, detalle, inactividad, listas vacías y productos agotados.
- Agregados 172 casos de restricciones SQL: claves, campos obligatorios, relaciones, unicidad, CHECK, valores límite válidos, estados, importes generados, conservación del historial, cascada de sesiones y rollback.
- Las pruebas SQL distinguen los IDs generados automáticamente de la unicidad de sus claves y aíslan las relaciones para verificar el rechazo correcto.
- Actualizados README y guía API con el alcance y la matriz de cobertura. El esquema y la lógica de negocio no necesitaron cambios.

### Resultados verificados

- `npm test`: 7 pruebas correctas.
- `npm run test:integration`: 212 pruebas correctas (17 anteriores + 23 catálogo + 172 SQL), sin fallos ni omisiones.
- `npm run test:postman`: 55 peticiones y 70 aserciones correctas.
- `npm run lint`: correcto.
- Las escrituras de prueba se realizaron en esquemas temporales de `brinda_express_test`, eliminados por el ejecutor al finalizar.

### Estado de este avance

Los casos específicos del catálogo y la revisión de restricciones SQL que estaban pendientes quedaron cubiertos. Esta ampliación de pruebas y documentación se consolida en un commit local de cierre. Su publicación en GitHub queda pendiente. Continúan pendientes el repaso manual aplazado, la interfaz de compra y el panel administrador; los pagos siguen siendo simulados.


## Organización inicial del frontend — 28 de noviembre de 2026

### Trabajo realizado

- Confirmada la publicación de `536f75e` en GitHub antes de iniciar esta etapa; la rama local estaba sincronizada y limpia.
- Movidos `src`, `public`, `index.html` y `vite.config.js` a `frontend`.
- Conservados `package.json`, el archivo de bloqueo y ESLint en la raíz, sin agregar ni actualizar dependencias.
- Ajustados los comandos de desarrollo, compilación y vista previa para usar `frontend` como raíz de Vite.
- Ajustado ESLint para revisar la nueva ubicación de React y la configuración de Vite, e ignorar las carpetas de compilación.
- Actualizado el README con la estructura y los comandos. La consulta de productos y el reenvío de `/api` al backend mantienen su funcionamiento.

### Verificación realizada

- `npm run build`: compilación correcta en `frontend/dist`.
- `npm run lint` y `git diff --check`: correctos.
- `npm run dev`: comprobados el HTML, los módulos React, el favicon y el reenvío de `/api` al backend.
- `npm run preview`: comprobados el HTML, los archivos JavaScript/CSS compilados, el favicon y la consulta del catálogo.
- La consulta del catálogo devolvió 24 productos. Se usó una instancia temporal de la API con consultas GET, sin ejecutar semillas, migraciones ni limpieza periódica. Los servidores temporales se cerraron al terminar.

### Próximo paso

Construir el catálogo visual con los datos reales. El repaso guiado del backend y la práctica manual conjunta en Postman continúan aplazados. Esta reorganización queda como cambios locales pendientes de commit.


## Catálogo visual del frontend — 28 de noviembre de 2026

### Trabajo realizado

- La reorganización previa del frontend quedó publicada en GitHub con el commit `be206d7`.
- Reemplazada la lista inicial por un catálogo con diseño verde y tonos claros, adaptable a escritorio y celular.
- Agregadas tarjetas con precio en ARS, marca, presentación, categoría, alcohol y disponibilidad real descontando reservas.
- Conectadas la búsqueda por nombre/marca, las categorías y el filtro de alcohol a la API existente.
- Agregada paginación de 12 productos con consulta de uno extra para detectar la página siguiente; no se limita el catálogo a los 50 productos predeterminados del backend.
- Agregado detalle con una consulta actualizada al abrir, cierre con Escape/botón/fondo y restitución del foco.
- Contemplados carga, lista vacía, productos agotados, errores, reintentos y respuestas antiguas al cambiar de filtro.
- Agregadas ilustraciones genéricas identificadas para productos sin foto o con imagen fallida.
- Separados componentes, consultas, hook de carga y formatos para facilitar el repaso posterior. Actualizados idioma, título, favicon y documentación.

### Decisiones de esta etapa

- La búsqueda se envía con Buscar o Enter; las categorías y el selector de alcohol se aplican al elegirlos.
- El detalle usa una ventana de diálogo nativa. La disponibilidad usa `stock_disponible`, no el stock físico.
- Se mantuvieron las dependencias del proyecto y las rutas del backend. Los botones de compra y sesión se implementarán en sus respectivas etapas.

### Verificación

- Compilación del frontend y revisión ESLint correctas.
- 17 escenarios ejecutados en Chrome: catálogo real, filtros, búsquedas, paginación, detalle, teclado, stock cero, imágenes, errores y recuperación, cancelación de respuestas antiguas y adaptación a 320/390/768/1440 píxeles.
- Navegados los 24 productos reales y un catálogo simulado de 77 productos. Casos ampliados y fallos simulados en el navegador, sin escrituras en la base de trabajo.
- Inspeccionadas capturas de escritorio, celular y detalle. La matriz y el recorrido manual están en `docs/frontend.md`.
- Herramientas de navegador y formato instaladas temporalmente fuera del repositorio; no se agregaron dependencias ni una suite permanente al proyecto.

### Estado y próximo paso

Catálogo visual implementado; cambios locales pendientes de revisión, commit y push. Continúa registro e inicio de sesión en la interfaz. Carrito, compra, pedidos y administración siguen pendientes. El repaso del backend y Postman continúa aplazado.


## Registro e inicio de sesión en la web — 28 de noviembre de 2026

### Trabajo realizado

- Confirmada la publicación previa del catálogo en GitHub con `3fa4d81`.
- Agregados formularios de registro de clientes e ingreso, con validaciones por campo, confirmación y mostrar/ocultar contraseña.
- Conectadas las rutas existentes de registro, login, consulta de usuario y logout. El backend y la base de datos no necesitaron cambios.
- Agregados nombre/rol en la cabecera, comprobación de sesión al recargar y recuperar el foco, aviso de vencimiento y cierre con revocación en el servidor.
- Conservados token y vencimiento por pestaña; no se guardan contraseñas ni se confía en un rol almacenado en el navegador.
- Contemplados errores de conexión, credenciales inválidas, correo duplicado, exceso de intentos, almacenamiento bloqueado, doble envío y respuestas tardías.
- Separados componentes, estado, almacenamiento y validaciones. Agregada la guía para el repaso en `docs/frontend.md`.

### Decisiones

- Después de registrarse se pide iniciar sesión; no hay autologin. El registro público crea clientes; los administradores siguen creándose por terminal e ingresan por el mismo formulario.
- El registro permite menores; las restricciones sobre bebidas alcohólicas se aplican al comprar, como en el backend existente.
- Se mantiene el contrato Bearer del backend. La credencial se conserva en sessionStorage, se verifica en `/auth/me` y se revoca con logout; no se cambió a cookies.
- Ante un fallo de logout se permite reintentar sin anunciar un cierre no confirmado. Las solicitudes tienen un plazo máximo de 15 segundos.

### Verificación

- 28 pruebas unitarias nuevas, ejecutables con `npm run test:frontend`, correctas.
- 17 escenarios nuevos en Chrome correctos: registro, ingreso y cierre reales, roles, validaciones, duplicados, fallos, expiración, almacenamiento, teclado y recorrido completo en celular.
- Todas las escrituras de esos escenarios se hicieron en un esquema temporal de `brinda_express_test`, eliminado al terminar. No se agregaron cuentas a la base de trabajo.
- Los 17 escenarios del catálogo volvieron a pasar. Compilación y ESLint correctos; capturas de escritorio/celular inspeccionadas.
- No se agregaron dependencias al proyecto. La suite unitaria queda en el repositorio; los recorridos de navegador se ejecutaron con herramientas temporales.

### Estado y próximo paso

Registro, ingreso y cierre implementados en la interfaz; cambios locales pendientes de commit y push. Sigue el carrito, luego compra, pedidos y panel administrador. El repaso del backend y Postman continúa aplazado.


## Carrito del cliente en la web — 28 de noviembre de 2026

### Trabajo realizado

- Confirmada la publicación previa del registro y sesión con el commit `5133420`.
- Agregados botones de compra en catálogo/detalle, contador de unidades y panel lateral de carrito.
- Conectadas las rutas existentes para consultar, fijar cantidades, quitar un producto y vaciar el carrito; vaciado con confirmación.
- Mostrados precio por unidad, importes por renglón, subtotal, envío y total calculados por el backend.
- Agregadas validaciones de cantidades, límites de stock, errores recuperables y avisos de productos que ya no están disponibles.
- Separado el carrito por credencial y descartadas respuestas anteriores al cambiar de sesión; contemplados vencimiento y cambios de rol.
- Corregidos el foco del teclado durante cambios de cantidad y el restablecimiento del campo cuando llega la cantidad confirmada.
- Agregados componentes, servicio, hook, utilidades, pruebas y guía de repaso. No cambiaron las reglas del backend ni las dependencias.

### Decisiones

- El invitado debe ingresar y luego agregar; los administradores no tienen acciones de compra.
- Se procesa un cambio por vez. Una respuesta perdida exige leer el carrito antes de permitir otro cambio; no se repiten escrituras automáticamente.
- El carrito sigue en memoria del servidor y asociado a la sesión. No se guarda en la base ni se agrega almacenamiento de carrito en el navegador.
- Agregar productos no reserva stock. El checkout, la entrega y el pago simulado se conectarán en la próxima etapa.

### Verificación

- 51 pruebas unitarias del frontend correctas: 28 de autenticación y 23 de carrito.
- 17 escenarios nuevos de carrito en Chrome correctos, incluyendo cálculos con centavos, cantidades, límites 999/50, stock/precios, vaciado, doble clic, respuesta perdida, sesiones, roles y celular.
- Volvieron a pasar los 17 escenarios de autenticación y los 17 del catálogo.
- Todas las escrituras fueron en esquemas temporales de `brinda_express_test`, eliminados al terminar. La base de trabajo no recibió cambios de estas pruebas.
- Compilación y ESLint correctos. Inspeccionadas capturas del carrito en escritorio/celular.
- Las pruebas unitarias quedan en el repositorio; los recorridos de navegador usaron herramientas temporales.

### Estado y próximo paso

Carrito implementado en la interfaz; estos cambios siguen locales, pendientes de commit y push. Sigue la confirmación de compra con entrega y pago simulado; luego pedidos y administración. El repaso del backend y Postman continúa aplazado.

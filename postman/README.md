# Pruebas con Postman

La colección recorre registro, roles, catálogo, carrito, compra, pago simulado, entrega, alcohol y errores esperados. Contiene **55 peticiones** y **70 comprobaciones** automáticas.

## Usar la preparación local existente

1. Iniciar el backend, si no está corriendo: desde `backend`, `npm start`.
2. En Postman, pulsar **Import** e importar `Brinda-Express.postman_collection.json`.
3. Importar también **`Brinda-Express.local.json`** como entorno.
4. Seleccionar el entorno **Brinda Express local** en el selector de Postman.
5. Abrir la colección y usar **Run collection**, con todas las carpetas en orden, una iteración. También se puede recorrer cada petición con **Send**, siguiendo la numeración.

El entorno local fue generado en esta computadora. Contiene contraseñas aleatorias para cuatro cuentas ficticias: administrador, cliente, otro cliente y menor. El archivo está ignorado por Git; conservarlo local y evitar compartirlo o publicarlo. No aparece en un clon nuevo del repositorio.

Si es una instalación nueva, preparar primero la base siguiendo [la guía de API](../docs/backend-api.md) y después ejecutar desde `backend`:

```bash
npm run postman:prepare
```

Ese comando crea **cuatro cuentas nuevas** y reemplaza el entorno local con sus credenciales. No modifica cuentas previas. No hace falta ejecutarlo cada vez: la colección inicia sesión nuevamente al comenzar.

## Qué hace automáticamente

- La primera petición genera un identificador de corrida y una fecha futura para la entrega programada.
- Los login guardan los tokens en variables de la colección.
- Al crear categorías, productos y pedidos, guarda sus IDs para las peticiones siguientes.
- Los encabezados de autorización y las claves de checkout ya están preparados.
- Cada ejecución crea una categoría, dos productos y pedidos de práctica, además de un cliente de registro. Los nombres incluyen el identificador de corrida. No utiliza tus productos anteriores.
- La corrida deja un pedido entregado y dos cancelados; comprueba que el stock no se descuente dos veces.
- Códigos como **400, 401, 403, 404 y 409** son intencionales en las peticiones cuyo nombre dice que deben fallar. Lo que debe quedar en verde son las comprobaciones de **Test Results**, no necesariamente un código 200.

La URL del entorno es `http://127.0.0.1:3000/api`, sin `/` final. Las peticiones ya incluyen su `/` inicial; así no se forma `//api`.

Si repetís manualmente una compra, generá otra clave `Idempotency-Key`; repetir la misma consulta el pedido original. Para repetir toda la práctica, volvé a ejecutar la colección desde la primera petición.

La colección usa la franja acordada `13:00-17:00`. Si cambiás la configuración de franjas, actualizá esa petición. El costo de envío se consulta automáticamente; con la configuración inicial es $1000.

## Pruebas aisladas por terminal

```bash
# Desde backend, con brinda_express_test creada y Newman disponible:
npm run test:postman
```

Ejecuta exactamente la colección contra una API y un esquema temporal, verifica las aserciones y elimina sus datos al terminar. Fue ejecutada con éxito: **55 peticiones, 70 aserciones, 0 fallos**. Esa ejecución automática no equivale a haber abierto tu aplicación Postman; la importación y el repaso manual son el siguiente paso juntos.

El vencimiento de 30 minutos y las carreras simultáneas se prueban en `npm run test:integration`, sin esperar media hora ni modificar los pedidos de trabajo. Para probar el vencimiento manualmente, crear un pedido y dejar pasar los 30 minutos antes de pagar.

# Brinda Express

Brinda Express es un e-commerce full-stack de bebidas con y sin alcohol, desarrollado como proyecto de Práctica Profesionalizante de la carrera de Programación en Teclab.

La plataforma permitirá consultar productos disponibles, administrar el catálogo, realizar pedidos y elegir entre delivery inmediato o entrega programada.

## Objetivo

Desarrollar una aplicación web full-stack que permita aplicar conocimientos de diseño de bases de datos, PostgreSQL, creación de APIs con Node.js y Express, desarrollo de interfaces con React, autenticación, reglas de negocio, documentación y control de versiones.

## Funcionalidades del proyecto

### Cliente

- Registro e inicio de sesión.
- Catálogo de bebidas con y sin alcohol.
- Organización de productos por categorías.
- Búsqueda y filtrado de productos.
- Vista detallada de cada producto.
- Carrito disponible durante la sesión.
- Modificación de cantidades.
- Cálculo del subtotal, costo de entrega y total.
- Reserva temporal de stock durante el checkout.
- Simulación del pago.
- Consulta del estado de los pedidos.
- Delivery inmediato.
- Entregas programadas por fecha y franja horaria.
- Validación de mayoría de edad para bebidas alcohólicas.
- Diseño adaptable a computadoras, tablets y celulares.

### Administrador

- Inicio de sesión con rol Administrador.
- Panel básico de administración.
- Gestión de categorías y productos.
- Actualización del stock.
- Consulta de pedidos.
- Actualización del estado de pedidos y entregas.

## Reglas principales

- Para comprar será obligatorio registrarse e iniciar sesión.
- El carrito existirá únicamente durante la sesión y no se guardará en la base de datos.
- Al iniciar el checkout, el stock se reservará durante 30 minutos.
- Un pago simulado aprobado confirmará el pedido y descontará definitivamente el stock.
- Un pago rechazado o una reserva vencida liberará las unidades reservadas.
- Para comprar bebidas alcohólicas, el cliente deberá ser mayor de 18 años y confirmarlo durante el checkout.
- Cada presentación o tamaño será un producto independiente.
- Habrá un único stock general.
- Las entregas podrán ser inmediatas o programadas.

## Tecnologías

- PostgreSQL
- Node.js
- Express
- React
- JavaScript
- HTML
- CSS
- Vite
- ESLint
- Git y GitHub

## Metodología de trabajo

El proyecto se desarrolla individualmente mediante Scrum, con planificación semanal, sprints de jueves a domingo y presentación de resultados los lunes.

El seguimiento de las tareas se realiza mediante un tablero Kanban en Trello.

## Documentación

- [Modelo de datos](docs/modelo-datos.md)
- [Bitácora de desarrollo](docs/bitacora.md)
- [Backend: instalación, configuración y API](docs/backend-api.md)
- [Pruebas con Postman](postman/README.md)
- [Recorrido del backend para aprender](docs/recorrido-backend.md)

## Organización

```text
brinda-express/
├── database/
├── backend/
├── src/           # Frontend inicial (React)
├── postman/
├── docs/
│   ├── bitacora.md
│   └── modelo-datos.md
└── README.md
```

La aplicación React creada inicialmente será reorganizada dentro de `frontend` cuando comience esa etapa del proyecto.

## Estado del proyecto

El backend del alcance inicial está implementado: registro/login y roles, catálogo administrable, carrito de sesión, checkout con reserva de stock por 30 minutos, pago simulado, pedidos y entregas inmediatas o programadas. Incluye validación de mayoría de edad y pruebas de concurrencia, vencimientos e idempotencia.

Envío inicial: **$1000 ARS**, configurable. Franjas: **09–13, 13–17 y 17–21**, con zona horaria de Argentina.

El frontend todavía es la aplicación inicial con consulta de productos. Quedan la interfaz de compra, el panel administrador y su conexión con estas rutas. El siguiente paso de aprendizaje es repasar el backend y recorrer Postman juntos.

## Ejecución local

Con PostgreSQL configurado y desde `backend`:

```bash
npm ci
cp -n .env.example .env
npm run db:setup
npm start
```

API: `http://127.0.0.1:3000/api`. Consultar la [guía del backend](docs/backend-api.md) para crear la base en una instalación nueva, cargar catálogo y crear administradores. Para Postman, importar la colección y el entorno local indicados en [su guía](postman/README.md).

Pruebas (desde `backend`, con la base separada `brinda_express_test`):

```bash
npm test
npm run test:integration
npm run test:postman
```

El último comando requiere Newman disponible. Verificación realizada: 7 pruebas unitarias, 212 de integración y 55 peticiones de Postman con 70 aserciones. Las pruebas de escritura usan un esquema temporal, no la base de trabajo.

Para ejecutar el frontend inicial, desde la raíz:

```bash
npm install
npm run dev
```

La revisión estática se ejecuta desde la raíz con `npm run lint`.

## Autor

Matías Pellegrineschi

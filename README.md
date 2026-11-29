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
- [Frontend: catálogo, sesión, carrito, compra y pruebas](docs/frontend.md)

## Organización

```text
brinda-express/
├── database/
├── backend/
├── frontend/      # Interfaz web (React + Vite)
│   ├── src/       # Componentes, estilos e imágenes
│   ├── public/    # Archivos públicos
│   ├── index.html
│   └── vite.config.js
├── postman/
├── docs/
│   ├── bitacora.md
│   └── modelo-datos.md
├── package.json   # Comandos y dependencias del frontend y ESLint
├── eslint.config.js
└── README.md
```

El código de React y la configuración de Vite están en `frontend`. El `package.json`, su archivo de bloqueo y ESLint se mantienen en la raíz: desde allí se instalan las dependencias y se ejecutan los comandos del frontend. El backend conserva su propio `package.json` dentro de `backend`.

## Estado del proyecto

El backend del alcance inicial está implementado: registro/login y roles, catálogo administrable, carrito de sesión, checkout con reserva de stock por 30 minutos, pago simulado, pedidos y entregas inmediatas o programadas. Incluye validación de mayoría de edad y pruebas de concurrencia, vencimientos e idempotencia.

Envío inicial: **$1000 ARS**, configurable. Franjas: **09–13, 13–17 y 17–21**, con zona horaria de Argentina.

El frontend ya tiene un catálogo adaptable a computadora y celular: tarjetas con precio y disponibilidad, búsqueda por nombre/marca, filtros por categoría y alcohol, paginación y detalle actualizado. Incluye estados de carga, errores con reintento y reemplazo de imágenes faltantes. También están implementados el registro de clientes, el ingreso de clientes/administradores, la recuperación de sesión al recargar y el cierre de sesión. El carrito permite agregar desde el catálogo o el detalle, cambiar cantidades, quitar productos y vaciarlo con confirmación. Muestra subtotal, envío y total calculados por el backend, con control de stock, errores y separación por sesión. La compra ya permite completar la dirección, elegir entrega inmediata o programada, reservar stock, ver el tiempo restante y simular un pago aprobado o rechazado. Incluye cancelación y recuperación de la compra al recargar. El siguiente paso es el historial de pedidos del cliente; después, el panel administrador. El repaso guiado del backend y el recorrido manual de Postman siguen aplazados por decisión de Matías.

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

Para ejecutar el frontend, mantener el backend encendido en una terminal y abrir otra en la raíz del proyecto:

```bash
npm ci
npm run dev
```

Abrir la dirección que muestra Vite (habitualmente `http://localhost:5173`). El navegador consulta `/api` y Vite reenvía esas peticiones al backend en `http://localhost:3000`. Si el backend está apagado, la página puede abrirse, pero no podrá cargar los productos.

Los comandos del frontend se ejecutan desde la raíz, sin entrar en `frontend`:

- `npm run dev`: inicia el servidor de desarrollo.
- `npm run build`: genera la versión compilada en `frontend/dist`.
- `npm run preview`: permite revisar esa compilación localmente después del build.
- `npm run lint`: revisa el código del frontend y del backend.
- `npm run test:frontend`: ejecuta 81 casos de validaciones, sesión, almacenamiento, carrito, compra y comunicación con la API, sin necesitar una base de datos.

`frontend/dist` es una carpeta generada e ignorada por Git. La configuración del servidor para publicar la web se definirá en la etapa de despliegue.

## Autor

Matías Pellegrineschi

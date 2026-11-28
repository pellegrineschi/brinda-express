# Frontend de Brinda Express

## Qué está listo

El catálogo público consulta los productos reales del backend. Permite buscar por nombre o marca, combinar categorías con el filtro de alcohol, avanzar por páginas y abrir el detalle actualizado de un producto. Se adapta a computadora y celular.

Las tarjetas muestran nombre, marca, presentación, precio en pesos argentinos y disponibilidad. Esta última usa `stock_disponible`, que ya descuenta las reservas vigentes; no usa el stock físico como si todo estuviera libre.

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

## Qué sigue

Registro e inicio de sesión, carrito, compra, pedidos y panel administrador son las próximas etapas de la interfaz. La compra todavía no está disponible desde la web. El repaso guiado del backend y la práctica conjunta de Postman siguen aplazados.

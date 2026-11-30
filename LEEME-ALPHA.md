# RPmods Beat — Alpha 0.35 · Prueba jugable

Esta rama es experimental y está separada de la versión pública. No modifica las cuentas, monedas ni reglas de Firebase reales.

## Jugar en Windows

1. Descarga el ZIP de la rama alpha-035-dev1 y extráelo completamente.
2. Instala Python 3 si todavía no lo tienes (https://www.python.org/downloads/).
3. Abre **JUGAR-ALPHA.cmd** en la carpeta extraída.
4. Selecciona una opción:

| Opción | Para qué sirve | Requisitos |
|---|---|---|
| 1 | Jugar localmente en PC, practicar, probar menús y controles | Python 3 |
| 2 | Probar el juego local en tu teléfono, conectado a la misma Wi-Fi privada | Python 3 |
| 3 | Probar Casual Lite con cuentas de emulador, en dos ventanas del navegador de tu PC | Python 3, Node.js 22, Java 21, internet en la primera instalación |

En la opción 2 abre en tu teléfono la dirección IPv4 que aparece en la consola. Si Windows Firewall pregunta, permite solo redes privadas. No abras puertos hacia Internet. El servidor excluye archivos del backend y soporta peticiones parciales de audio/vídeo.

## Casual Lite (prueba local)

- Cuentas desechables: arena-pc@example.invalid y arena-mobile@example.invalid.
- Contraseña de ambas: TestOnly-12345.
- Abre dos ventanas independientes, una normal y otra privada. Entra con una cuenta diferente en cada ventana.
- En ambos clientes selecciona 1v1, la misma canción y dificultad. Puedes buscar una partida o crear una sala privada y compartir su código.
- Prepara los recursos en ambos, confirma la carga y deja que el anfitrión inicie. Pulsa Entrar al gameplay en ambos.
- El gameplay se ejecuta localmente y agrupa resultados cada dos segundos. No se conceden recompensas ni MMR.

El emulador permanece limitado a localhost. La opción 2 solo prueba gameplay local en dispositivos físicos, no multijugador por Internet. La primera instalación puede tardar debido a las dependencias. Cierra el programa con Ctrl+C al terminar.

## Alcance y limitaciones

Las dos canciones actuales están disponibles en tres dificultades. La última revisión gráfica del commit 2daebdc pasó en PC y móvil; la prueba concurrente de búsqueda automática detectó salas duplicadas. El nuevo transporte usa escrituras condicionales ETag para impedir esa carrera y requiere pasar la nueva ejecución de CI. Si la búsqueda falla, usa sala privada por código para la prueba experimental.

No es una versión final ni está desplegada en GitHub Pages. Sigue pendiente verificar el último cambio de matchmaking y los resultados completos 5v5 de Casual Lite, rendimiento en teléfonos reales y preparar un proyecto Firebase Spark de prueba independiente para partidas remotas. No modificar producción ni activar Ranked.

## Informar errores

Indica el dispositivo/navegador, resolución, canción, dificultad, modo, pasos para reproducir, captura y si se usaba Lite o HD. Consulta las pruebas del PR 15: https://github.com/RPmods/RPmodsBeat/pull/15/checks.


## Preparación de una prueba remota Spark (desactivada por defecto)
La prueba de seguridad del commit 7cf3f86 detectó lectura sin autenticación en el namespace incorrecto del emulador. Los clientes y pruebas Spark se han corregido para utilizar demo-rpb-alpha035-default-rtdb, que es donde se cargan las reglas. No se ha relajado ninguna regla. Las nuevas pruebas deben confirmar el arreglo.

Para probar por Internet, el propietario debe crear un proyecto Firebase Spark **separado** con ID de la forma rpb-alpha035-test-abc123 (sufijo de 3–12 letras minúsculas o números), habilitar Authentication por correo y contraseña y crear Realtime Database en modo bloqueado. No reutilizar el proyecto rpmodsbeat. Registrar una aplicación web y cuentas de prueba con correos verificados. En el proyecto de pruebas exclusivamente, revisar y publicar las reglas de dev/alpha035/backend/database.emulator.rules.json después de que las pruebas CI pasen.

La configuración pública de la aplicación web (projectId, apiKey y databaseURL), junto al origen HTTPS exacto del sitio de pruebas (allowedOrigin), se declara en dev/alpha035/spark-staging-config.js. Actualmente es null: no existe una conexión remota habilitada. No incluir contraseñas, claves privadas ni credenciales de administración. Servir esta rama en un sitio HTTPS separado, abrir dev/alpha035/spark-lab.html?rpb-staging=1 y repetir la prueba 1v1 y 5v5. El transporte valida el nombre del proyecto, origen y dominio de base de datos; los tokens se mantienen en memoria. La renovación de tokens remota requiere prueba real.

La Alpha mantiene el espacio local rpb-alpha035-dev separado de cherrybeat04 y los perfiles antiguos; no migra ni sincroniza cuentas públicas. Se agregó una regresión que comprueba que las claves anteriores permanecen intactas. La publicación sobre main no es segura hasta decidir y verificar una migración de progreso, y hasta completar las pruebas del proyecto remoto. El backend anterior por pulsación queda conservado para diagnóstico manual, y las pruebas de economía y seguridad siguen siendo obligatorias.

## Publicación como vista previa independiente
La build 0b055f1 aprobó las tres ejecuciones: 46209518151 (PC/móvil y PixiJS), 46209518120 (economía y seguridad Firebase) y 46209518221 (Spark: búsqueda concurrente, reglas, recuperación y canción 5v5 completa con diez cuentas). La publicación preparada conserva index.html y los scripts de Alpha 0.34.3 (excepto un enlace de navegación); Alpha 0.35 se abre en alpha035.html y conserva su espacio local aislado. Ambos accesos comparten los recursos gráficos y musicales existentes. El progreso de prueba no se transfiere a cuentas públicas. El multijugador remoto sigue desactivado hasta configurar y validar un proyecto Spark de prueba. Los tests de esta rama apuntan a la nueva entrada y verifican que los archivos de producción no cambien. No se reemplaza la versión pública ni se activa Firebase remoto sin validación.

## Alpha 0.35 como entrada pública predeterminada
La portada index.html y alpha035.html presentan la misma Alpha 0.35. Los perfiles locales de prueba se conservan en su espacio existente. El acceso alpha0343.html mantiene los scripts originales y el mismo Firebase y almacenamiento de la versión 0.34.3; no se migra ni modifica automáticamente ninguna cuenta. La Alpha nueva indica claramente que el acceso por Internet aún no está habilitado y conserva el enlace a las cuentas anteriores. Ranked y economía remota no se activan. Para una primera prueba remota se puede crear un proyecto Spark separado, habilitar correo/contraseña y Realtime Database, y publicar exclusivamente en ese proyecto dev/alpha035/backend/database.spark-test.rules.json (reglas de salas y cola idénticas a las aprobadas en emulador, sin otras rutas). Compartir la configuración pública web: projectId, apiKey y databaseURL; el origen autorizado de GitHub Pages es https://rpmods.github.io. No enviar contraseñas ni claves privadas. Si se desea conservar las cuentas de producción en la nueva Alpha online, revisar primero las reglas vigentes del proyecto actual y diseñar la integración compatible; no sustituir las reglas existentes por las de un proyecto vacío. La versión pública local no requiere cambiar Firebase.

## Revisión de experiencia pública
Alpha 0.35 incluye PixiJS 8.19.0 en los archivos del juego. Los perfiles nuevos de PC activan por defecto la aceleración de notas y personajes. En móvil se puede activar cada opción desde Ajustes y las preferencias guardadas se conservan. Si WebGL falla, el juego vuelve al modo de compatibilidad. Para probar ambas capas en Windows, abre `JUGAR-ALPHA.cmd` y elige **Jugar localmente en PC**. Al abrir el HTML desde el explorador, los personajes se dibujan en 2D por las restricciones de WebGL para archivos locales. Los parámetros de diagnóstico `rpb-pixi` y `rpb-pixi-characters` tienen prioridad sobre los ajustes. Las pruebas de navegador usan Chromium con WebGL por software.

El acceso RPmods ID sin Firebase presenta una acción directa hacia la cuenta de Alpha 0.34.3 y oculta los formularios que requieren conexión. El entorno de emulador configurado habilita esos formularios. Los perfiles locales conservan su progreso en el navegador.

PixiJS dibuja las notas y sus barras directamente en WebGL. La interfaz crea las notas HTML cuando entra el modo de compatibilidad. Los personajes de cada escena se agrupan en una sola pasada de PixiJS. Los gestos durante la partida usan el mismo reloj de audio que las notas.

## Identidad visual RPB
La portada recupera la paleta Midnight/Starlight/Cherry/Violet/Nova/Gold, escenario central, navegación lateral PC y barra inferior móvil, saldos BC/BCR/ES con iconos originales, progreso de temporada y acciones principales. Se preservan las rutas, personajes, canciones, lógica de puntuación, HUD y enlaces de cuentas anteriores. No es aún un rediseño completo del HUD ni de todos los recursos gráficos. Las pruebas de navegador verifican la separación de columnas/filas y los saldos.

## RPB Resonance Summon
Selector lateral PC y superior móvil, arte existente, medidor real de pity y coste BCR. Cinemática local con cristal, ondas, anillos y portal, color y duración por rareza obtenida. Omitir/Escape y movimiento reducido. Recompensas registradas antes de animar. Revelado x10 en cinco columnas PC y dos móvil para legibilidad. Audio de invocación y cinemáticas especiales de artistas pendientes. No modifica economía ni Firebase.

La cinemática incorpora un motivo sonoro original sintetizado por Web Audio, condicionado por volumen/efectos y cancelado al omitir; no contiene música extraída de otros juegos. Tienda, vestidor y selección musical reciben una primera adaptación visual coordinada para escritorio y vertical móvil. Vista previa táctil/teclado de cosméticos antes de compra. No se alteran costes ni recompensas; las pruebas amplían a x10, cierre natural y Escape.


## Pulido de experiencia pública
La interfaz de Alpha 0.35 deja de enlazar a 0.34.3. Los archivos y datos históricos permanecen intactos para recuperación técnica; esto no migra cuentas ni habilita RPmods ID. Perfil ofrece respaldo JSON para el progreso local. Se reduce la presentación a 5,2 s, se conserva la opción de omitir y se respeta movimiento reducido. Se actualiza el historial de versión y la presentación de perfil, menús, colección y resultados sin modificar puntuación, economía ni reglas de Firebase. La validación completa requiere que los checks del PR terminen correctamente.


## Casual Online con RPmods ID
El enlace desde Versus/Perfil abre el cliente online de 1v1 a 5v5 con cuentas existentes verificadas. Solo utiliza las nuevas rutas Casual; no cambia saldos, inventario, MMR ni progreso local. Requiere reglas candidatas revisadas y publicadas por el propietario, checks CI aprobados y prueba remota real. Ver dev/alpha035/backend/CASUAL-PRODUCTION.md. El acceso de invitado sigue funcionando sin Firebase.

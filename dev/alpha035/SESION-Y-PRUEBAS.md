# RPmods Beat · Cuentas, rutas y pruebas

## Cómo entra el jugador

El [README general](../../README.md) describe el perfil local y Firebase. El [README de desarrollo](README.md) documenta versiones anteriores de la Alpha. Para las entradas actuales [index.html](../../index.html) y [alpha035.html](../../alpha035.html), el origen y la ruta de la página determinan qué componentes se activan.

| Contexto | Componente y comportamiento |
| --- | --- |
| Invitado local | [dev-guard.js](dev-guard.js) aísla la configuración del cliente antiguo. [alpha035-game.js](../../alpha035-game.js) conserva el perfil local en el espacio de almacenamiento del origen. |
| RPmods ID | [profile-account.js](profile-account.js) activa la cuenta en las rutas permitidas de RPmodsBeat en GitHub Pages, fuera del marco interno de juego. Carga la configuración web de Firebase y crea el transporte. |
| Arena | [spark-lab.js](spark-lab.js) comparte el transporte REST. [spark-environment.js](spark-environment.js) distingue producción, pruebas y emulador. Hay una sesión de invitado separada cuando el modo lo permite. |
| Cliente anterior | [alpha035-online.js](../../alpha035-online.js) usa el SDK de Firebase y persistencia local cuando la configuración está activa. El arranque normal de estas páginas lo aísla. |

## Flujo de solicitudes y tokens

1. El formulario de RPmods ID recoge el correo y la contraseña. En el registro comprueba también el nombre y la confirmación. El controlador llama a [spark-transport.js](spark-transport.js), que envía un POST JSON a Firebase Authentication mediante signInWithPassword o signUp. El formulario limpia los campos de contraseña al terminar. La recuperación solicita un correo de restablecimiento.
2. El transporte toma el UID, el ID token, la caducidad y el token de renovación. Conserva el ID token en memoria. En producción guarda UID, correo y token de renovación en localStorage bajo rpb.resonance.auth.session.v1, con sessionStorage como alternativa. Los invitados de Arena usan sessionStorage separado. La contraseña queda fuera del perfil y de ese registro.
3. Al restaurar la sesión y antes de una solicitud si quedan menos de dos minutos de vigencia, refreshAuth solicita un token a securetoken.googleapis.com. Comparte la solicitud entre llamadas simultáneas y comprueba la identidad y los cambios de sesión al recibir la respuesta.
4. El transporte comprueba el acceso a colas y lee el perfil de users/{uid} en Firebase Realtime Database. Añade el ID token en el parámetro auth de la URL REST. Evitar el registro de direcciones completas y del almacenamiento del navegador. Las [reglas](../../database.rules.json) controlan el acceso por UID y validan los datos.
5. La compra o tirada modifica el perfil una vez y lo entrega al guardado antes de la presentación. La cuenta agrupa escrituras y usa un PUT condicionado por ETag. Si el perfil remoto cambió, vuelve a leerlo y señala el conflicto. El saldo mostrado es optimista mientras se confirma la escritura. La tirada se calcula en el cliente.
6. Al salir se espera la cola de guardado, se detiene la escucha y se borran la sesión persistida y los tokens de la instancia. Esto cierra la sesión local. Las otras sesiones tienen su propio ciclo.

## Rutas de Experto

[studio-routes.js](studio-routes.js) conserva las 2.219 notas entregadas. Se analizó el flujo espectral de los MP3 con ventanas de 40 ms y pasos de 5 ms. Se agruparon cuatro ataques casi simultáneos de carriles distintos y se conservaron los finales de las sostenidas. Los tiempos están expresados en milisegundos.

| Canción | Notas | Ajuste | Hash local | Hash de sala Experto |
| --- | ---: | --- | --- | --- |
| Unity | 929 | Sin cambios de ataque | 83a202f | 7c4f55e3 |
| Hana ni Natte | 793 | 64540 y 64582 → 64575, 164199 → 164242 | 9084d16a | 5cbc64ab |
| Dreamers | 497 | 219932 → 219975, 236955 y 236973 → 236960 | d3fceb6f | 81c40b67 |

Las rutas se aplican al juego local, práctica y rivales simulados. Los descansos y relevos se ajustan a las nuevas frases. Las mejores marcas y la consulta del Top 10 de Experto se distinguen de la edición anterior. Las salas conservan el catálogo [expert036](expert-routes.js) y las rutas de [trio.js](trio.js). Migrar las salas requiere coordinar el catálogo, los clientes y las reglas desplegadas.

## Verificación

Ejecutar `node dev/alpha035/studio-check.cjs` desde la raíz. Se usan entradas sintéticas y sustitutos del navegador para comprobar notas, liberaciones, distribución, compras, efectos y presentación de premios.

Antes de publicar, repetir estas comprobaciones en navegador real.

- En móvil y PC, comparar el mismo fragmento de Unity con partículas activas y la misma calidad de vídeo. Registrar tiempo por fotograma y percentil 95 con las herramientas de rendimiento. Verificar la posición de los destellos tras girar el teléfono.
- En Dreamers, comprobar el acorde de cuatro teclas en 242,364 s. Mantener una tecla y soltar otra antes de tiempo. Revisar también la vuelta del descanso en Hana ni Natte a 84,069 s.
- Comparar los cinco personajes con traje de invierno, tintes, accesorios, modo de movimiento reducido y auras. Revisar los cuellos durante los golpes laterales.
- Con 405 BC, comprar 1 BCR y luego el máximo de 9. Comprobar el saldo de 5 BC y 10 BCR adicionales al recargar. Cancelar, probar cantidades inválidas, saltar una tirada y verificar que solo se acredita una vez. Repetir con una cuenta de prueba.

## Versión para itch.io

Para una edición HTML5, preparar un ZIP separado con index.html y rutas relativas. El [manifiesto multimedia](media-manifest.js) ya suma 621.428.511 bytes. Omitir las versiones HD de background.mp4 dejaría 188.661.613 bytes del manifiesto. Adaptar primero el selector, la precarga y la caché para usar las variantes Lite disponibles. Contar también el resto del arte, fuentes y scripts, comprobar los [límites de itch.io](https://itch.io/docs/creators/html5) y confirmar permisos de distribución del material audiovisual.

El origen de itch.io tiene otro almacenamiento. Para una primera prueba de navegador conviene ofrecer juego local y ocultar el acceso a los servicios restringidos a GitHub Pages. La cuenta, la Arena y el progreso de GitHub Pages necesitan una integración y pruebas específicas antes de ofrecerlos en ese dominio.

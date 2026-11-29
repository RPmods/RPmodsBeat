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

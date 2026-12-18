# Actualización de presentación · Pulse

En Vestidor, el botón **Vista chibi 3D** abre el estudio del personaje seleccionado. Las cuatro figuras originales se construyen por código y se dibujan con intersecciones de rayos y elipsoides, búfer de profundidad y sombreado por niveles. Gira y modifica los colores de cabello, ojos y ropa. Cerrar descarta la prueba. Las piezas del inventario siguen usando el arte 2D en producción. Faltan las mallas finales, el esqueleto de animación y la correspondencia con las prendas desbloqueadas.

![GizzMurdock, Keeylongas, WizzSv y Zombyexx](pulse-preview.jpg)

Ajustes conserva los controles originales distribuidos en Sonido, Tablero, Imagen, Rendimiento, Controles y Cuenta. Dispositivo se encuentra en Rendimiento. Las nuevas preferencias se guardan con Guardar ajustes. La animación reducida del gacha mantiene el resultado y la opción de omitir. La densidad limita las partículas del personaje, el tablero y las teclas.

## Validación antes de publicar en Pages

- Ejecutar `node --test dev/alpha035/pulse.test.cjs` y las suites existentes.
- Comprobar ambas entradas HTML con teclado y táctil, pestañas, guardado y cancelación en PC y móvil. Probar botones de dirección simultáneos, sostenidas, habilidad y pérdida de foco.
- Comparar puntos con la misma secuencia de notas y comprobar 1v1 y 5v5. Probar salidas de sala sin sanciones falsas.
- Probar tiradas individuales y múltiples, omisión y movimiento reducido. Verificar un solo cargo y una sola concesión por tirada.
- Revisar tamaño de la vista 3D, memoria y tiempo de dibujo en Android. No se han cambiado reglas ni esquemas de Firebase.

Para revertir, restaurar el commit padre completo. Las nuevas claves opcionales de presentación se pueden ignorar en la versión anterior.

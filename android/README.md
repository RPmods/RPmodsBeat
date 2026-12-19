# RPmods Beat Mobile

Cliente híbrido para Android 8 o posterior. El inicio, el verificador, la navegación y la recuperación del proceso son nativos. Android System WebView ejecuta el mismo motor de ritmo que PC. La APK incluye la interfaz, las partituras, las canciones y el arte base de su propia revisión. Los vídeos, las texturas HD opcionales y los servicios en línea requieren conexión. El arranque móvil evita precargar los vídeos del catálogo. Usa WebView actualizado.

El paquete móvil `io.github.rpmods.beat.mobile` puede convivir con la prueba original `io.github.rpmods.beat`. No migra sus archivos privados. Las preferencias y las partidas locales tampoco se comparten con Chrome. Conserva la app anterior mientras verificas tu cuenta.

## Prueba en Android y PC

1. Instala la APK, pulsa Jugar y comprueba el inicio directo con controles táctiles. PC debe entrar con teclado incluso con una preferencia móvil antigua.
2. En Solitario prueba una sostenida y una nota de otro carril con dos dedos. Verifica que el indicador de energía, el mensaje de tiempo y los botones estén separados en vertical y al girar. Atrás pausa una partida local. Confirma para salir al inicio de Android.
3. Con dos cuentas distintas y versiones compatibles, crea una sala Versus en PC e invita al móvil desde el lobby. Revisa canción, identidad, equipo, puntuación y salida. Ambos clientes usan el origen HTTPS de Pages y los mismos servicios de sala. No se necesita un servidor Android.
4. Compara el tiempo por fotograma y los FPS con la misma canción, con y sin vídeo. La compilación en CI no representa el rendimiento de un Redmi físico.

## Compilación y actualizaciones

Usa JDK 17, Python 3, SDK Android 35 y build-tools 35.0.0. Con ANDROID_HOME configurado, ejecuta `bash android/build.sh`. Sin credenciales genera RPmodsBeat-preview.apk con firma de prueba efímera. Las pruebas de distintas compilaciones no se pueden instalar encima entre sí. Desinstalar elimina los datos locales.

Para distribuir versiones actualizables, guarda una clave de publicación privada y respaldada fuera del repositorio. En un entorno de confianza configura RPB_KEYSTORE con la ruta absoluta, RPB_KEY_ALIAS, RPB_STORE_PASSWORD y RPB_KEY_PASSWORD. El script crea RPmodsBeat-Android-N.apk, donde N corresponde al versionCode. Aumenta versionCode, conserva el identificador y la firma en cada actualización y publica el archivo sin renombrarlo en una versión estable de GitHub. No compartas las credenciales con los flujos de PR.

El inicio consulta en segundo plano las 20 publicaciones más recientes del repositorio público. Busca el mayor N entre APK finales y omite borradores, versiones preliminares y archivos vacíos. Si hay una versión superior, el botón abre su página oficial en el navegador y el usuario decide si descarga e instala. No se instalan aplicaciones en silencio. Si el repositorio no es público o GitHub no responde, se puede reintentar sin bloquear Jugar.

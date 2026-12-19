# RPmods Beat para Android

La aplicación nativa usa Activity, vistas Android, Canvas, MotionEvent y MediaPlayer. El nombre del paquete es `io.github.rpmods.beat.player`. Se instala junto a las pruebas anteriores. Sus preferencias y récords locales son independientes. La sesión de Firebase se mantiene en memoria y se cierra al terminar el proceso.

## Compilación

Con JDK 17, Node 22, Android SDK 35, build-tools 35.0.0 y ANDROID_HOME configurado, ejecuta `bash android/build.sh`. El conversor usa los mapas y los metadatos de PC durante la compilación. Solo incluye audio, arte y datos en el APK. La compilación falla si hay archivos web o si no coinciden las revisiones de Experto. No se necesitan Gradle ni un servidor para jugar en solitario.

La compilación sin credenciales genera RPmodsBeat-preview.apk con clave temporal. Para distribuir actualizaciones instalables sobre versiones anteriores, configura RPB_KEYSTORE, RPB_KEY_ALIAS, RPB_STORE_PASSWORD y RPB_KEY_PASSWORD en una máquina de confianza. Mantén esa firma y el identificador, incrementa versionCode y publica RPmodsBeat-Android-N.apk como versión estable en GitHub. N es el versionCode. Las pruebas de PR nunca usan la clave privada de distribución. El verificador consulta GitHub, deja abrir el lanzamiento oficial y permite seguir jugando sin conexión.

## Pruebas

- Ejecuta `bash android/smoke.sh` en un runner Linux con KVM y el SDK una vez generado el APK. Abre Solitario, una canción y la pausa. Comprueba que la aplicación no haya creado WebViews.
- Para comparar mapas con el cliente PC, ejecuta `node android/catalog.cjs /tmp/assets /tmp/cases.json` tras crear /tmp/assets. Compila NativeTest, BeatEngine, Charts, Scoreboard y Spark con org.json en el classpath de prueba. Ejecuta io.github.rpmods.beat.player.NativeTest con /tmp/assets/catalog.json y /tmp/cases.json como argumentos.
- En un ensayo de red usa cuentas distintas en el teléfono y en PC. Prueba las invitaciones desde el menú, sala privada con código, partida rápida, grupos y salida. El servicio usa las reglas existentes de Spark. No solicita cambios de permisos ni escribe estadísticas locales sobre el perfil remoto.

## Alcance

La versión nativa incluye Solitario, cinco canciones y cinco avatares, calibración, Beat Surge, récords, identificación, clasificación y acceso a Versus. El cliente móvil usa su propia presentación de resultados y consulta la sala a intervalos. La recuperación tras matar el proceso, los vídeos, el tutorial guiado, las compras, el gacha y el vestidor completo siguen siendo funciones de la web. Los cambios en el catálogo requieren publicar otra APK.

# RPmods Beat para Android

La aplicación nativa usa Activity, vistas Android, Canvas, MotionEvent y MediaPlayer. El nombre del paquete es `io.github.rpmods.beat.player`. Se instala junto a las pruebas anteriores. Sus preferencias y récords locales son independientes. La sesión de Firebase se mantiene en memoria y se cierra al terminar el proceso.

## Compilación

Con JDK 17, Node 22, Android SDK 35, build-tools 35.0.0 y ANDROID_HOME configurado, ejecuta `bash android/build.sh`. El conversor usa los mapas y los metadatos de PC durante la compilación. Solo incluye audio, arte y datos en el APK. La compilación falla si hay archivos web o si no coinciden las revisiones de Experto. No se necesitan Gradle ni un servidor para jugar en solitario.

La compilación sin credenciales genera RPmodsBeat-preview.apk con clave temporal. Para distribuir actualizaciones instalables sobre versiones anteriores, configura RPB_KEYSTORE, RPB_KEY_ALIAS, RPB_STORE_PASSWORD y RPB_KEY_PASSWORD en una máquina de confianza. Mantén esa firma y el identificador, incrementa versionCode y publica RPmodsBeat-Android-N.apk como versión estable en GitHub. N es el versionCode. Las pruebas de PR nunca usan la clave privada de distribución. El actualizador consulta GitHub y permite descargar la APK estable desde la aplicación; la instalación requiere confirmación del sistema. También permite abrir el lanzamiento oficial y seguir jugando sin conexión.

## Pruebas

- Ejecuta `bash android/smoke.sh` en un runner Linux con KVM y el SDK una vez generado el APK. Abre Solitario, una canción y la pausa. Comprueba que la aplicación no haya creado WebViews.
- Para comparar mapas con el cliente PC, ejecuta `node android/catalog.cjs /tmp/assets /tmp/cases.json` tras crear /tmp/assets. Compila NativeTest, BeatEngine, Charts, Scoreboard y Spark con org.json en el classpath de prueba. Ejecuta io.github.rpmods.beat.player.NativeTest con /tmp/assets/catalog.json y /tmp/cases.json como argumentos.
- En un ensayo de red usa cuentas distintas en el teléfono y en PC. Prueba las invitaciones desde el menú, sala privada con código, partida rápida, grupos y salida. El servicio usa las reglas existentes de Spark. No solicita cambios de permisos ni escribe estadísticas locales sobre el perfil remoto.

## Alcance

La versión nativa incluye Solitario, cinco canciones online, Synth Wars en solitario (David y Gary) y cinco avatares, calibración, Beat Surge, récords, identificación, clasificación y acceso a Versus. El cliente móvil usa su propia presentación de resultados y consulta la sala a intervalos. La recuperación tras matar el proceso, los vídeos, el tutorial guiado, las compras, el gacha y el vestidor completo siguen siendo funciones de la web. Los cambios en el catálogo requieren publicar otra APK.

## Synth Wars (versión 2.7.1-native)

El evento usa los mismos mapas de Experto que la web, sin Beat Surge. Con al menos el 85 % de precisión se obtiene una victoria: 100 BC y 5 BCR. Una derrota con al menos una nota acertada otorga 50 BC. El máximo se cobra una sola vez por cuenta; si primero pierdes, una victoria posterior añade 50 BC y 5 BCR. Las partidas incompletas o sin aciertos no dan premios. El APK requiere iniciar sesión con RPmods ID antes de jugar para registrar el premio en la cuenta compartida con la web. Tras ganar o perder, si falla la sincronización, toca el aviso de resultados para reintentar. La aplicación no incluye todavía una interfaz de gacha: los BCR se gastan en la web con la misma cuenta. La escritura usa ETag y preserva el resto del perfil. El identificador de aplicación y el catálogo de salas se mantienen.

### Publicación estable desde GitHub Actions

Una vez aprobado y fusionado el PR, ejecuta manualmente **Android stable release** en la rama main. Configura los secretos del repositorio RPB_KEYSTORE_BASE64 (el archivo de firma existente en base64), RPB_KEY_ALIAS, RPB_STORE_PASSWORD, RPB_KEY_PASSWORD y RPB_SIGNING_CERT_SHA256 (huella SHA-256 del certificado de la versión instalada, no una clave nueva). El workflow comprueba que la firma coincide antes de publicar el APK y su checksum; no se ejecuta para PR ni usa la firma temporal. Si falta la clave original o la huella no coincide, se detiene y no publica un APK incompatible.

## Actualizador integrado (2.7.2-native)

- En Inicio, el cliente comprueba versiones estables de GitHub Releases y muestra el tamaño de la actualización. Las versiones de prueba y las prepublicaciones no se ofrecen. La descarga es opcional, muestra progreso y se puede cancelar sin interrumpir el juego.
- Se limita la descarga a recursos HTTPS de la página de Releases y los hosts oficiales de archivos de GitHub. Se exige el tamaño anunciado, se comprueba SHA-256 cuando existe en GitHub o en el archivo de checksum oficial, y se verifica el identificador del paquete, un versionCode estrictamente superior que coincida con el anunciado y los certificados de firma de la instalación actual. Si no coinciden, no se abre el instalador. La firma temporal de una APK preview no es compatible con la firma estable.
- Tras finalizar, pulsa **Instalar actualización**. Si Android solicita autorizar RPmods Beat para instalar aplicaciones, el usuario debe activar ese permiso voluntariamente y regresar al juego. Luego Android abrirá su instalador y solicitará confirmación. No se instala silenciosamente, no se solicitan permisos de almacenamiento y no se desinstala la versión anterior. El progreso local se conserva al actualizar con el mismo identificador y la misma firma.
- La APK verificada se mantiene en caché privada durante la sesión; si se cierra la aplicación antes de instalar, se puede volver a comprobar/descargar. La descarga se cancela si se destruye la Activity. Los archivos incompletos no se comparten; el proveedor privado solo concede lectura de la APK seleccionada al instalador. Si no existe una release firmada compatible, usa GitHub Releases o sigue jugando sin conexión.
- La compilación de CI ejecuta pruebas de selección de release, direcciones de descarga, tamaño, checksum, cancelación, y comprobaciones de identidad, versionCode y firmantes. La instalación interactiva requiere una APK real con la misma firma y una confirmación manual.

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

La versión nativa incluye Solitario, ocho canciones online con el catálogo ampliado, Synth Wars en solitario (David y Gary) y cinco avatares, calibración, Beat Surge, récords, identificación, clasificación y acceso a Versus. El cliente móvil usa su propia presentación de resultados y consulta la sala a intervalos. La recuperación tras matar el proceso, los vídeos, el tutorial guiado, las compras, el gacha y el vestidor completo siguen siendo funciones de la web. Los cambios en el catálogo requieren publicar otra APK.

## Android 2.9.0-native

La vista de inicio muestra al artista activo junto a la última partida. Al girar el teléfono, el panel y los accesos se colocan en dos columnas si hay al menos 660 dp disponibles. La biblioteca permite elegir dificultad y ver el número de notas y sostenidas del mapa. En Versus hay selección directa de 1v1 a 5v5. La sala muestra los puestos y el tablero separa la puntuación individual del marcador de equipo.

**Trayectoria** conserva en el dispositivo los últimos doce resultados por perfil. El gráfico de 32 tramos usa el tiempo de las notas y señala el intervalo de menor precisión. Toca el gráfico de resultados para completar la animación. El ajuste de movimiento también se aplica al resumen y a los premios.

**Mis premios** permite consultar el saldo y recorrer hasta 20 premios de la cuenta. Se puede actualizar desde RPmods ID. Las tiradas y los canjes siguen disponibles en la web. El historial del cofre y la cartera solo se mantienen en memoria. En un duelo válido de Synth Wars, el contador se anima cuando el guardado condicional de la recompensa queda confirmado. Una repetición del mismo recibo muestra el saldo sin volver a entregar el premio.

Los resultados de sala sin todos los registros finales aparecen como provisionales. Si el jugador sigue en esa pantalla, se vuelve a leer la sala una vez sin reenviar la partida.

## Android 2.8.0-native

El APK de prueba se genera como artefacto **RPmodsBeat-Android** en [Android preview](../.github/workflows/android-preview.yml). Usa una clave temporal. No sustituye una instalación firmada con la clave estable. Usa un emulador o dispositivo de prueba separado para conservar el progreso del teléfono principal. Las actualizaciones sobre una instalación existente requieren otra compilación con la misma clave y un versionCode superior. No publiques el artefacto de prueba como actualización.

- **Artistas y escenario** permite ver el personaje, elegir uno para solitario y activar el movimiento. El sistema puede reducir las animaciones. Versus usa la identidad de cuenta.
- El escenario ajusta el retrato, los indicadores y los controles al espacio disponible. En horizontal ancho coloca al artista junto a la pista y al rival de Synth Wars en el otro lado.
- **Unity, Dreamers y Hana ni Natte** usan la ruta Studio en Experto local. Su récord se guarda aparte en el dispositivo. Las salas usan expert036 y el servidor decide qué canciones están disponibles. El catálogo se convierte al compilar. Cada actualización de canciones, código o recursos requiere publicar otro APK.
- Los registros en vivo se reutilizan hasta la siguiente entrada o hasta que una nota sostenida ya pueda enviarse. El sondeo de sala no requiere ETag. Las operaciones condicionales sí lo solicitan.
- El emulador comprueba la galería, la selección de canción, la pausa, las tres rutas y el actualizador. En un dispositivo físico conviene comparar tiempos de cuadro en 1v1 y 5v5, giro de pantalla y respuesta al tocar varias notas.

## Synth Wars

La práctica no da premios. En duelo, con una cuenta conectada, la victoria otorga 100 BC y 10 BCR y la derrota válida 50 BC. Se requiere acertar al menos el 10 % y participar en dos tramos. Los empates no otorgan premios. Los BCR se gastan en la web con la misma cuenta. La escritura condicional guarda un identificador del último cobro nativo en el registro de usuario. Al reintentar tras una respuesta perdida, el juego comprueba ese identificador antes de sumar el premio. Si el estado ya cambió y no se puede confirmar el resultado, se interrumpe el reintento.

### Publicación estable desde GitHub Actions

Una vez aprobado y fusionado el PR, ejecuta manualmente **Android stable release** en la rama main. Configura los secretos del repositorio RPB_KEYSTORE_BASE64 (el archivo de firma existente en base64), RPB_KEY_ALIAS, RPB_STORE_PASSWORD, RPB_KEY_PASSWORD y RPB_SIGNING_CERT_SHA256 (huella SHA-256 del certificado de la versión instalada, no una clave nueva). El workflow comprueba que la firma coincide antes de publicar el APK y su checksum; no se ejecuta para PR ni usa la firma temporal. Si falta la clave original o la huella no coincide, se detiene y no publica un APK incompatible.

## Actualizador integrado

- En Inicio, el cliente comprueba versiones estables de GitHub Releases y muestra el tamaño de la actualización. Las versiones de prueba y las prepublicaciones no se ofrecen. La descarga es opcional, muestra progreso y se puede cancelar sin interrumpir el juego.
- Se limita la descarga a recursos HTTPS de la página de Releases y los hosts oficiales de archivos de GitHub. Se exige el tamaño anunciado, se exige el SHA-256 de GitHub o del archivo de checksum oficial, y se verifica el identificador del paquete, un versionCode estrictamente superior que coincida con el anunciado y los certificados de firma de la instalación actual. Si no coinciden, no se abre el instalador. La firma temporal de una APK preview no es compatible con la firma estable.
- Tras finalizar, pulsa **Instalar actualización**. Si Android solicita autorizar RPmods Beat para instalar aplicaciones, el usuario debe activar ese permiso voluntariamente y regresar al juego. Luego Android abrirá su instalador y solicitará confirmación. No se instala silenciosamente, no se solicitan permisos de almacenamiento y no se desinstala la versión anterior. El progreso local se conserva al actualizar con el mismo identificador y la misma firma.
- La APK verificada se mantiene en caché privada durante la sesión; si se cierra la aplicación antes de instalar, se puede volver a comprobar/descargar. La descarga se cancela si se destruye la Activity. Los archivos incompletos no se comparten; el proveedor privado solo concede lectura de la APK seleccionada al instalador. Si no existe una release firmada compatible, usa GitHub Releases o sigue jugando sin conexión.
- La compilación de CI ejecuta pruebas de selección de release, direcciones de descarga, tamaño, checksum, cancelación, y comprobaciones de identidad, versionCode y firmantes. La instalación interactiva requiere una APK real con la misma firma y una confirmación manual.

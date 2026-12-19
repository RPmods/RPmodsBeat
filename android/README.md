# RPmods Beat para Android

La app usa Android System WebView con aceleración de hardware y abre https://rpmods.github.io/RPmodsBeat/. Requiere Android 8 o posterior, WebView actualizado e Internet. Usa el mismo servicio de salas y los mismos recursos que la web publicada. Los cambios de una rama solo aparecen cuando se publican en Pages.

## Probar en un Redmi Note 11

1. Descarga el artefacto RPmodsBeat-Android de Android preview en Actions, descomprime el ZIP y abre RPmodsBeat-preview.apk. Si Android lo pide, autoriza la instalación solo para esa fuente de confianza y desactiva el permiso después.
2. Elige Móvil. La sesión, las preferencias y las partidas locales están separadas del navegador. Usa una cuenta diferente en el otro dispositivo para probar una partida simultánea.
3. Abre Versus, crea una sala personalizada, invita al otro usuario conectado en la web y comprueba que ambos ven los mismos jugadores, canción y dificultad. Verifica dos dedos en una sostenida, pausa local y retorno del segundo plano.
4. Con la opción de diagnóstico activa, compara los FPS y el p95 en la misma canción, con y sin grabación. Si hay tirones, prueba vídeo desactivado y partículas suaves.

## Compilar

Con JDK 17, Android SDK 35, build-tools 35.0.0 y ANDROID_HOME configurado, ejecuta `bash android/build.sh`. Se comprueba la firma y la actividad de inicio. La clave de prueba es efímera y distinta en cada compilación. Para instalar otra compilación tendrás que desinstalar la anterior, lo que borra los datos locales. No uses la firma de prueba para distribuir actualizaciones de producción.

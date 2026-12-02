# Caché multimedia Alpha 0.35
- Cache Storage por origen, ruta del proyecto y entorno (dev/public). No usa service worker ni toca perfiles/Firebase.
- Solo se guardan archivos completos versionados del manifiesto; audio, Lite y HD son independientes. Se comprueba el tamaño de cada recurso. Los archivos nuevos sin entrada se descargan sin caché gestionada.
- Dos descargas simultáneas por preparación de una canción; progreso por bytes. Si falla un recurso, los otros completos pueden quedar guardados.
- Presupuesto local de 450 MiB por caché; las escrituras se serializan dentro de la página, se eliminan versiones obsoletas y, si no hay espacio, se juega sin guardar. El navegador puede desalojar la caché; no se garantiza disponibilidad offline.
- Ajustes > Recursos y almacenamiento muestra el tamaño de archivos conocidos guardados y permite borrarlos. La canción actualmente preparada en memoria puede seguir disponible hasta cambiar de canción o recargar la página.
- La transición de preparación verificada dura 180 ms si todo estaba guardado o 700 ms si hubo descargas. El arranque del lobby y la presentación de canción conservan sus tiempos; la sala online conserva su reloj y autorización de audio.
- Al actualizar un MP3/MP4, generar de nuevo el manifiesto después de registrar el cambio multimedia en Git: node tools/media-manifest.mjs --write. La CI comprueba que el manifiesto corresponde a HEAD. Subir el manifiesto y cambiar su versión en ambas entradas HTML cuando cambie.
- Pendiente prueba en dispositivos físicos y mediciones de primera y segunda carga, con espacio reducido y red móvil.

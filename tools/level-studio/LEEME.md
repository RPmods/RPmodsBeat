# RPmods Beat · Level Studio 2.0 (propuesta independiente)

Abre `Level-Studio.html` del paquete local en Chrome, Edge o Firefox reciente. No requiere instalar servidor ni cuenta. En el repositorio, `tools/level-studio/index.html` se puede servir por HTTP local. Esta versión se construyó a partir del contrato de niveles de Alpha 0.35, no del código fuente del ZIP 1.6, que no pudo abrirse en el entorno de desarrollo.

## Flujo
1. Nuevo o abrir JSON / JS. Puedes abrir el `levels.js` del juego, seleccionar una canción, o importar `level.json` o `project.studio.json` de un paquete anterior. Elige Actualizar nivel existente si vas a mantener los recursos de esa canción.
2. Selecciona el MP3 para editar mientras escuchas. Para crear nivel nuevo, añade vídeo HD MP4 y portada JPG; Lite es opcional.
3. Elige la dificultad visible. Cada nota, descanso, marca HUD o sección de equipo tiene su propio alcance. Marca Fácil (easy), Difícil (normal), Experto (hard) o cualquier combinación. Para modificar un elemento compartido solo en la dificultad actual, pulsa Separar dificultad actual.
4. Notas: usa flechas durante reproducción o introduce tiempo, dirección y duración sostenida. Pausas: marca inicio/fin. HUD: utiliza un descanso interno exacto, en cada dificultad marcada. El motor restituye el HUD antes de las notas próximas. El indicador HUD es una previsión de la marca, no el render final del juego.
5. Equipos: auto, relevo P1–P5, dúo, trío o todos. Inicio y final jugable se editan de forma independiente. Copiar pistas reemplaza únicamente los tipos seleccionados en la dificultad destino. Puedes deshacer o rehacer hasta 40 acciones.
6. Revisa errores/avisos, guarda el proyecto JSON y exporta ZIP. El autosave conserva datos de edición, no los archivos de audio/vídeo/portada; selecciónalos nuevamente al abrir.

## Entrega para GitHub
El ZIP incluye manifest.json, level.json, project.studio.json y los recursos adjuntados en su ruta final. El manifiesto distingue nivel nuevo y actualización: en actualización se conservan recursos no adjuntados. No sobrescribe levels.js ni publica directamente. Entrega el ZIP para integrar el registro sin sustituir otros niveles. El archivo de proyecto permite continuar editando.

El modo Casual utiliza una lista de canciones y hashes específicos. Si se modifica una canción online, también hay que revisar esos hashes, pruebas y cualquier configuración de catálogo aplicable. No se debe cambiar Firebase por defecto. La validación no sustituye la prueba de audio y gameplay en PC y móvil.

## Límites de esta propuesta
No admite importación directa de ZIP: extrae primero project.studio.json o level.json. No genera audio ni vídeo, no convierte archivos. No es una modificación verificada de la versión 1.6. No se modifica el motor del juego.
## Acordes Alpha 0.35
Las notas de dos o tres direcciones distintas pueden compartir el mismo instante si todas son pulsaciones cortas. Para crear un acorde, coloca las flechas en el mismo tiempo y dificultad. No admite sostenidas simultáneas. Al abrir una entrada del catálogo con `alpha035Chords`, el editor combina la ruta original y las notas adicionales. El ZIP exportado contiene la ruta combinada, que debe integrarse sin reemplazar la ruta de compatibilidad 0.34.3 ni los hashes del servidor. El ZIP precompilado de este editor se reconstruye mediante build.py; esta revisión modifica las fuentes, no el binario ZIP almacenado.

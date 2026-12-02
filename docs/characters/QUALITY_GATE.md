# RPmods Beat — Criterios obligatorios de calidad de personajes

Documento de requisitos para el futuro sistema modular chibi 2D rasterizado. No constituye una implementación ni una certificación de calidad del motor actual.

- GizzMurdock es el nombre visible correcto; el ID persistente sigue siendo `guizz`. Mantener IDs de los cinco personajes y cosméticos.
- Conservar las ilustraciones originales, siluetas, proporciones y rasgos. Prohibido sustituir el arte por figuras vectoriales genéricas o una imagen completa deformada. Usar rig jerárquico con piezas rasterizadas, articulaciones y anclajes; perfiles anatómicos individuales.
- La apariencia y el movimiento son independientes: una biblioteca compartida y coreografías individuales por personaje. Ropa y cabello siguen los huesos; no duplicar clips por cosmético.
- Antes de expandir a todo el elenco, aprobar una base y un piloto equipado (Key), incluyendo cabello blanco, ropa y ojos alternativos.

## Puertas de calidad

1. Pose neutral: comparar con el original a igual escala, sin alterar identidad, anatomía ni contornos. Revisar capas sobre fondos blanco, negro y contrastante.
2. Anatomía: verificar cadenas de cadera, rodilla y tobillo; hombro, codo y muñeca. Mantener longitudes en el rig y detectar deformaciones de silueta, grosor anómalo, cortes, huecos, miembros duplicados, inversiones de malla y uniones visibles. Los pies plantados no deben deslizarse; los saltos tienen despegue, vuelo y aterrizaje.
3. Rostro: validar ojos abiertos, semicerrados y cerrados con iris de alto contraste. No permitir ojos dobles, bolas, brillos que atraviesan el párpado ni cambios de proporciones del rostro. Probar expresiones combinadas con movimientos.
4. Cosméticos: comprobar todas las variantes en reposo y una muestra representativa de poses extremas, especialmente cabello blanco de Key, mangas, cuellos y cuervo de Zombyexx. Separar residuos de color de degradados intencionales. Verificar oclusión y anclajes.
5. Movimiento: inspeccionar secuencias continuas y hojas de fotogramas de cada clip y personaje. Incluir anticipación, extremos, recuperación, bucles y transiciones. Simular notas rápidas, acordes, sostenidas, pausas y resultados. No aprobar si existen movimientos puramente de traslación donde se requieren articulaciones.
6. Rendimiento: comparar con la referencia previa en PC/móvil y diez actores. Medir memoria y tiempos de fotograma; distinguir emulación de dispositivos físicos. No inventar métricas.

## Evidencia y bloqueo

Guardar capturas PNG, hojas de fotogramas, clips locales reproducibles y resultados de pruebas, con personaje, cosmético, clip, tiempo y renderizador. Muestrear los clips a 30 FPS para revisión y añadir fotogramas de extremos y transiciones. Revisar visualmente las secuencias, no solamente la geometría. Si una fase tiene defectos anatómicos o artísticos visibles, marcarla como NO APROBADA, corregir la causa y volver a renderizar. Si no es posible reconstruir una pieza con los recursos originales, identificar la pieza faltante y solicitar revisión artística en vez de ocultarla o sustituir el diseño. Conservar el renderizador anterior como respaldo, sin presentar el respaldo como el nuevo resultado. No publicar hasta revisión manual del propietario. No modificar economía, cuentas, Firebase, rutas ni ventanas de juicio por este trabajo.

Para optimizar Codex Plus: pruebas focalizadas por fase, reutilizar documentación y assets aprobados, reservar razonamiento alto para rig y controlador, y ejecutar regresiones completas en hitos. No prometer ausencia absoluta de errores.

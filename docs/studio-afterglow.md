# Studio Afterglow

## Referencias

| Juego | Observación | Aplicación a RPmods Beat |
| --- | --- | --- |
| [Crystal Saga Nova](https://csnova.r2games.com/csnova/lp1.html) | La portada combina una imagen de respaldo, vídeo ambiental y entrada directa. | Separar el escenario y los controles. Los fondos WebP se adaptan a la pantalla y el vídeo de las canciones mantiene su ajuste de calidad. |
| [Ark Re:Code](https://arkrecode.ero-labs.com/lp/landing_page_en.html) | La presentación prioriza la silueta del personaje y los cambios de escena. | Dar al gacha un escenario de invocación propio y una llegada de color según la rareza. |
| [Love Ritmo](https://corp.softnyx.com/game/publishing.html) | Softnyx presenta el baile del avatar como parte de la respuesta musical. | Confirmar pulsos y resultados con poses claras, teclas legibles y respuestas visuales según la precisión. |

## Implementación

- Cuatro hojas WebP con cuatro poses cada una. Se registran al tamaño y la altura de pies del sprite original. La ropa equipada conserva todas sus capas en una textura íntegra.
- Escenarios originales para la entrada al lobby, la Arena y la invocación. La Arena comparte su imagen con la rotación de carga. Cada escenario tiene una versión compacta.
- El gesto rítmico del tutorial usa la misma hoja de Wizz y respeta la reducción de movimiento.
- La colección activa, la rotación de fondos, ambos puntos de entrada y el laboratorio usan el elenco de cuatro. Al cargar un perfil antiguo se selecciona WizzSv si su personaje fue retirado. Se eliminan únicamente las piezas exclusivas retiradas. Los asistentes online pueden reconocer las identidades históricas mientras se sincroniza el perfil.
- El catálogo y los formatos de Versus Experto conservan el protocolo Beta. El código del reloj, la puntuación y las reglas publicadas de Firebase conservan su compatibilidad con la versión anterior.

## Arte original

Las láminas se generaron a partir de los cuatro retratos originales, con la misma ropa y proporciones, en cuatro acciones concretas. Los prompts de entorno describieron un estudio nocturno en una azotea, una apertura de metal violeta y cobre para las invocaciones, y un auditorio de ritmo de luz índigo. Los escenarios se generaron sin personas, marcas ni textos.

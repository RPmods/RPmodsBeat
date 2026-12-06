# Despliegue de rutas Experto 0.36

Solo y Versus local cargan las cinco rutas ampliadas. El Top 10 de Experto usa un identificador nuevo y los récords anteriores siguen guardados con la versión de su ruta. Fácil y Difícil conservan sus rutas y clasificaciones.

Las notas rápidas de Versus son deterministas por sala y el multiplicador visual crece por cuartos de canción. El reloj y las ventanas de acierto se conservan. El efecto usa pulsos individuales con espacio suficiente.

## Rutas ampliadas en Versus público

1. Exportar las reglas vigentes de rpmodsbeat y preparar una copia. Comparar la validación de rpbSparkV1/$code/meta y el acceso a rpbSparkQueueV1/$bucket con database.casual-candidate.json. Conservar las reglas vigentes de cuentas y grupos.
2. Verificar ambas generaciones de sala en emulador. Guardar el respaldo de las reglas vigentes y desplegar las reglas aprobadas.
3. Activar expertRoutes en CB_FIREBASE dentro de firebase-config.js y publicar Pages. Las nuevas búsquedas usarán las colas terminadas en _expert036. Los clientes de la versión anterior seguirán utilizando sus colas.
4. Comprobar dos clientes por código y búsqueda pública, con la misma canción, reloj y cantidad de notas. Quitar el indicador permite revertir las nuevas búsquedas a las colas anteriores.

En el emulador, el parámetro rpb-expert=1 de la Arena activa las rutas nuevas. El catálogo online contiene AI♡SCREAM！ y Because It Was You. El hash de la sala identifica qué ruta y marcador comparten los clientes.

## Emisión privada de códigos

El comando siguiente previsualiza una campaña de códigos con recompensa, caducidad y un uso por cuenta. Un operador autenticado con acceso administrativo puede añadir --apply para emitirlos mediante una transacción. La respuesta de emisión contiene los códigos y se mantiene fuera del repositorio.

    cd dev/alpha035/backend
    npm install
    node issue-codes.cjs --count 5 --tickets 1 --days 14

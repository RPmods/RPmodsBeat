# Versus Experto en Beta v2.5.3

Las cinco canciones pueden jugarse en Solo, Versus local y Versus en línea. En línea, las búsquedas públicas seleccionan una canción al azar y las salas privadas permiten elegirla. Los dos clientes construyen la misma ruta desde el identificador de la sala. Los acordes, pausas, repartos por jugador y marcas de las notas rápidas se conservan. Las clasificaciones de Solo siguen la identidad de cada ruta.

## Publicación en Firebase

1. En el proyecto `rpmodsbeat`, exporta las reglas vigentes de **Realtime Database → Reglas** y guarda el original como respaldo. Usa el archivo exportado, con las reglas de cuentas, canjes y grupos que estén publicadas.
2. Desde la raíz de este repositorio, genera un candidato con un nombre nuevo.

   ```powershell
   node dev/alpha035/backend/prepare-beta-versus.cjs reglas-actuales.json reglas-beta-2.5.3.json
   ```

3. Revisa la diferencia y valida el candidato en emulador. El comando actualiza cuatro expresiones bajo `rpbSparkV1/$code/meta` y `rpbSparkQueueV1/$bucket`, conserva el resto del archivo y reconoce variantes de reglas de dos canciones con o sin las primeras rutas Experto. Si la instalación tiene expresiones personalizadas en esos puntos, el comando se detiene para conservarlas durante una revisión manual.
4. En Firebase Console, publica el candidato revisado en **Reglas**. Luego abre de nuevo Versus en la Beta y entra con RPmods ID o como invitado. Comprueba que la sala privada muestra cinco canciones y completa una búsqueda con dos clientes.
5. Al entrar, la Beta comprueba si Firebase admite la nueva cola de GERA GERA PO. Con reglas anteriores usa el catálogo compatible de dos canciones. Con reglas nuevas, admite las cinco y busca en las colas `_expert036`. Los clientes anteriores conservan su cola, y la Beta admite sus salas por código. `expertRoutes: false` en `firebase-config.js` permite volver temporalmente al catálogo anterior en la búsqueda.

Para pruebas locales, usa `rpb-emulator=1&rpb-expert=1` en la Arena. Los identificadores y hashes se conservan para reanudar una sala existente. Las invitaciones a canciones nuevas requieren un cliente Beta.

## Emisión privada de códigos

El comando siguiente previsualiza una campaña de códigos con recompensa, caducidad y un uso por cuenta. Un operador autenticado con acceso administrativo puede añadir --apply para emitirlos mediante una transacción. La respuesta de emisión contiene los códigos y se mantiene fuera del repositorio.

    cd dev/alpha035/backend
    npm install
    node issue-codes.cjs --count 5 --tickets 1 --days 14

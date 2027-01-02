# RPmods Beat 2.6.2 en Firebase Spark

Solo necesita Authentication por correo y contraseña, Realtime Database y el sitio actual de GitHub Pages. No se necesitan funciones de servidor, tarjeta ni secretos administrativos en la web. El acceso anónimo es opcional para los invitados de Arena.

## Antes de mover cuentas

1. Mantén el proyecto anterior. En una ventana de mantenimiento detén escrituras de clientes en la base anterior y exporta de nuevo la raíz de Realtime Database. Conserva el original en un lugar privado. No subas respaldos, UID, parámetros de contraseñas, tokens o archivos de servicio al repositorio.
2. En una carpeta privada **fuera del repositorio**, usa Firebase CLI con permisos de administración en el proyecto de origen. Exporta Authentication aparte. El JSON de Realtime Database no contiene los métodos de acceso.

   ```sh
   firebase auth:export auth-origen.json --format=json --project ID_ANTERIOR
   ```

3. En Authentication del proyecto anterior guarda de forma privada la configuración de hash de contraseñas. Para cuentas Firebase SCRYPT hacen falta la clave de firma y separador en base64, rondas y coste de memoria del proyecto de origen. No compartas esos valores. Revisa cuentas deshabilitadas, proveedores, anónimos y cuentas sin hash. Si faltan hashes de correo y contraseña, investiga el proveedor o prepara un restablecimiento. No inventes contraseñas.
4. Con Node 22 y Python 3.10 o superior, desde el repositorio ejecuta el filtro local. Usa una carpeta de salida nueva. La herramienta no escribe en Firebase.

   ```sh
   python3 -B tools/rescue.py ../privado/base.json ../privado/revision1 --auth ../privado/auth-origen.json
   ```

   Sin la opción de Auth se puede revisar la base por separado. El filtro conserva el perfil completo de los candidatos, sus canjes, los nombres públicos que ya existían y las amistades aceptadas en ambos sentidos. No arrastra salas, colas, códigos activos, presencias ni el Top 10 anterior. Comprueba tipos, campos extra, catálogo, versión 5, actividad, premios, saldos y límites de tamaño. Los umbrales de revisión incluyen 250 000 BC, 2 000 tickets y más victorias que partidas. Son indicios. Un perfil que cumple los límites también pudo alterarse.

   Revisa candidatos.json y revision.json por UID frente a Authentication. Los registros pendientes se conservan en el original. Si una cuenta es legítima, recupera su estado de una copia anterior fiable y vuelve a pasar el filtro. El archivo auth-filtrado.json conserva solo los mismos UID por localId, excluye atributos administrativos y tokens y se interrumpe si falta o se repite alguna identidad. Si hay candidatos sin confirmar, retíralos de una **copia** de la entrada y repite la selección. Nunca vincules por apodo. Conserva los privilegios administrativos fuera de este proceso.

### Revisión de acceso antes de importar

Usa siempre `--auth` para preparar una migración. Sin este argumento el resultado solo sirve para revisar la estructura. Con Auth, el filtro reserva para revisión las cuentas deshabilitadas, sin correo verificado, sin hash o sal, o que requieren otros proveedores. Conserva sus datos originales fuera de Git. Una sesión anónima del proyecto anterior no da acceso al nuevo. No reasignes UID por nombre. Si corresponde, vincula la cuenta desde la sesión original antes de repetir la exportación.

El filtro también separa perfiles que exceden los límites del guardado privado. Descarta vínculos incompletos en la copia y solo conserva amistades recíprocas entre los perfiles seleccionados. Si nadie cumple los criterios, solo genera `revision.json`. Un correo verificado no acredita saldos ni resultados. Comprueba el historial y aprueba la selección antes de importar. No publiques el progreso personal en los rankings.

Los canjes del proyecto nuevo deben guardar el recibo y la revisión siguiente en una sola operación. Los incrementos de BC y tickets deben coincidir exactamente con el premio. El resto del progreso personal sigue siendo privado y sin verificar.

## Preparar un destino vacío

1. Crea un proyecto Spark y una base de tiempo real en modo bloqueado. Habilita los proveedores utilizados y añade el dominio autorizado rpmods.github.io. Revisa cuotas de Authentication y Realtime Database. Instala Firebase CLI y prueba primero en emuladores locales con Java 21 y Node 22.

   ```sh
   firebase emulators:exec --project demo-beat-private --only auth,database "node tools/spark-emulator.mjs"
   ```

2. En el equipo de confianza, desde la carpeta de salida privada, importa las cuentas aprobadas conservando los UID. Este ejemplo de consola Bash es para Firebase SCRYPT. Proporciona las variables de manera privada y limpia el entorno después. Si el algoritmo de origen es otro, consulta la documentación antes de importar.

   ```sh
   firebase auth:import auth-filtrado.json --project ID_NUEVO --hash-algo=SCRYPT \
     --hash-key="$HASH_KEY" --salt-separator="$SALT_SEPARATOR" \
     --rounds="$ROUNDS" --mem-cost="$MEM_COST"
   ```

3. Con la base de destino aún bloqueada y vacía, importa únicamente candidatos.json en la raíz mediante la consola. Verifica el ID de proyecto antes de importar. Una importación en la raíz reemplaza lo que había. No importes el ZIP, el original completo ni el listado de revisión. Si quieres volver a publicar promociones, configura códigos nuevos por separado en codes con enabled, repeatable en false, coins, tickets y expiresAt opcional en milisegundos. Los canjes antiguos permanecen bloqueados.
4. Desde la raíz del repositorio despliega solo las reglas de la base de destino.

   ```sh
   firebase deploy --only database --project ID_NUEVO
   ```

5. Registra una aplicación **web** en el nuevo proyecto. Copia solo los tres valores de su configuración pública en `../privado/web.json`, fuera del repositorio. Sustituye los ejemplos por los de tu aplicación. Usa la URL de la base predeterminada que te muestra la consola, incluida la región cuando corresponda.

   ```json
   {
     "projectId": "mi-juego-nuevo",
     "databaseURL": "https://mi-juego-nuevo-default-rtdb.firebaseio.com",
     "apiKey": "REEMPLAZAR_POR_LA_CLAVE_WEB"
   }
   ```

   Desde la raíz del repositorio ejecuta primero la comprobación. Cuando hayas verificado las cuentas y publicado las reglas del destino, genera el cambio local.

   ```sh
   node tools/configure-spark.mjs ../privado/web.json
   node tools/configure-spark.mjs ../privado/web.json --write
   node tools/configure-spark.test.mjs
   git diff
   ```

   La herramienta comprueba el formato y la correspondencia del ID con la URL sin conectarse a Firebase. Confirma en la consola que la clave web corresponde a ese proyecto. Publica juntos los cinco archivos resultantes en la rama que sirve GitHub Pages. Son `dev/alpha035/secure-project.js`, `dev/alpha035/profile-account.js`, `dev/alpha035/spark-lab.html`, `index.html` y `alpha035.html`. El comando actualiza las referencias de caché y retira la carga del proyecto anterior de las dos rutas de acceso actuales. La versión sin configurar mantiene el proyecto anterior y su protocolo mientras `window.RPBSecureProject` sea null. **No apliques las reglas nuevas al proyecto antiguo con el cliente anterior**. Cierra pestañas antiguas y vuelve a iniciar sesión. El juego online admite el origen `https://rpmods.github.io/RPmodsBeat/`. Una copia en otro dominio no inicia sesión automáticamente.
6. Antes de abrir el acceso, verifica el mismo UID, el nombre y saldos anteriores, una partida en Solo, el inventario, una compra y una recarga en un segundo navegador. Comprueba que otro usuario no puede leer ese guardado y que no se publica en el Top 10. Prueba Arena, amigos y el restablecimiento de contraseña. Conserva el origen y una copia privada hasta completar la verificación. Si falla, pausa el cambio y conserva ambos respaldos. No vuelvas a abrir una base con permisos amplios.

## GitHub y los permisos de Firebase

El juego en GitHub Pages descarga la configuración web. Incluso si Actions inyectara la clave desde Secrets durante la compilación, el navegador recibiría el valor. Para esta migración **no hace falta crear ningún secreto en GitHub**. Las pruebas usan proyectos de demostración y emuladores. Ejecuta `firebase login` en tu equipo de confianza y especifica siempre el proyecto en los comandos. Las reglas se despliegan por separado de Pages.

- En Google Cloud, comprueba las restricciones de la clave web en **APIs y servicios → Credenciales**. Conserva las API necesarias para iniciar sesión y renovar tokens. Prueba la recuperación de contraseña, Arena y la reconexión antes de aplicar restricciones de referente a todo el tráfico. Comprueba primero que las aplicaciones instaladas que usas sean compatibles.
- Si en el futuro una tarea de servidor requiere un secreto, utiliza **Settings → Secrets and variables → Actions → Secrets → New repository secret**. Restringe su uso a tareas de confianza. Evita exponerlo a PR, registros, artefactos o al contenido de Pages. Nunca pegues claves privadas, archivos Admin SDK, credenciales de servicio ni exportaciones de usuarios en el juego. Ante una filtración real revoca las credenciales afectadas. Borrar un archivo de la última revisión no lo retira del historial.
- Audita las reglas publicadas directamente en Realtime Database. Una autorización amplia en la raíz o en un padre también concede acceso a sus descendientes. Revisa periódicamente el uso del plan Spark y conserva una copia privada previa a cada migración.

Consulta [secretos de GitHub Actions](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets) y [listas de API para Firebase](https://firebase.google.com/docs/projects/api-keys).

## Qué protege el juego

- users/UID/profile es la base migrada. Se permite crear una cuenta mínima una vez, con cero victorias, partidas y tickets, y un máximo inicial de 150 BC. Después solo se puede cambiar el personaje entre los admitidos. Los canjes se registran una vez por código según la configuración de la base.
- users/UID/personal guarda el progreso **privado sin verificar**. Al iniciar sesión se prefiere este guardado si existe. La revisión sucesiva impide sobrescribir sin aviso el progreso más reciente de otro dispositivo. Se actualiza mediante PATCH junto con el personaje o recibo cuando corresponde. Al recuperar el foco se consulta solo la revisión antes de descargar otro perfil.
- La estructura acota historial, inventario, identificadores, misiones y contadores. Se permiten hasta 30 partidas recientes, 20 tiradas recientes, 200 objetos, 150 marcas y 100 identificadores recientes de partidas. Límite de una partida adicional por actualización, con un mínimo de 30 segundos entre partidas registradas. El límite de saldo privado es 250 000 BC y 10 000 tickets. Se aplican además límites de crecimiento por guardado y según el número de partidas. Una operación fuera de rango exige revisar la cuenta y recargar. Ajusta las reglas y las pruebas si amplías los límites de la economía.
- El propietario puede modificar su cliente y simular resultados dentro de esos límites. Nunca uses este guardado para conceder privilegios, intercambios, premios de valor real ni clasificaciones. Los clientes no pueden escribir en leaderboards. El Top 10 queda de lectura para registros aprobados fuera del cliente. Las salas de Arena siguen siendo casuales. Las rutas antiguas rooms, matchQueue y partyInvites se cierran en el proyecto nuevo. Los modos actuales usan Spark y Synth.
- La clave web identifica el proyecto y se puede ver en el navegador. Restringe su uso a las API necesarias y prueba cualquier restricción de sitio con el dominio real. Nunca incluyas credenciales de Admin SDK. Mantén los tokens fuera de capturas y registros. La sesión persistente aún usa almacenamiento del navegador. Desconecta equipos compartidos. Si se filtró una credencial de servicio, revócala. Renovar la clave web por sí solo no impide escrituras.

Documentación oficial de [Spark y cuotas](https://firebase.google.com/pricing), [reglas](https://firebase.google.com/docs/database/security/core-syntax), [migración de Auth](https://firebase.google.com/docs/cli/auth), [claves web](https://firebase.google.com/docs/projects/api-keys) y [emuladores](https://firebase.google.com/docs/emulator-suite/connect_rtdb).

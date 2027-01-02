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

5. Completa la asignación en dev/alpha035/secure-project.js con los tres campos **web públicos** de la nueva aplicación. Copia el origen HTTPS de la base predeterminada sin barra final. Actualiza la versión del archivo en profile-account.js y spark-lab.html en el mismo despliegue. Esta configuración prevalece sobre la anterior. Mientras sea null la web seguirá con el proyecto anterior y su protocolo de guardado. No mezcles las reglas nuevas con ese protocolo. Durante el cambio cierra las pestañas antiguas y vuelve a iniciar sesión.
6. Antes de abrir el acceso, verifica el mismo UID, el nombre y saldos anteriores, una partida en Solo, el inventario, una compra y una recarga en un segundo navegador. Comprueba que otro usuario no puede leer ese guardado y que no se publica en el Top 10. Prueba Arena, amigos y el restablecimiento de contraseña. Conserva el origen y una copia privada hasta completar la verificación. Si falla, pausa el cambio y conserva ambos respaldos. No vuelvas a abrir una base con permisos amplios.

## Qué protege el juego

- users/UID/profile es la base migrada. Se permite crear una cuenta mínima una vez, con cero victorias, partidas y tickets, y un máximo inicial de 150 BC. Después solo se puede cambiar el personaje entre los admitidos. Los canjes se registran una vez por código según la configuración de la base.
- users/UID/personal guarda el progreso **privado sin verificar**. Al iniciar sesión se prefiere este guardado si existe. La revisión sucesiva impide sobrescribir sin aviso el progreso más reciente de otro dispositivo. Se actualiza mediante PATCH junto con el personaje o recibo cuando corresponde. Al recuperar el foco se consulta solo la revisión antes de descargar otro perfil.
- La estructura acota historial, inventario, identificadores, misiones y contadores. Se permiten hasta 30 partidas recientes, 20 tiradas recientes, 200 objetos, 150 marcas y 100 identificadores recientes de partidas. Límite de una partida adicional por actualización, con un mínimo de 30 segundos entre partidas registradas. El límite de saldo privado es 250 000 BC y 10 000 tickets. Se aplican además límites de crecimiento por guardado y según el número de partidas. Una operación fuera de rango exige revisar la cuenta y recargar. Ajusta las reglas y las pruebas si amplías los límites de la economía.
- El propietario puede modificar su cliente y simular resultados dentro de esos límites. Nunca uses este guardado para conceder privilegios, intercambios, premios de valor real ni clasificaciones. Los clientes no pueden escribir en leaderboards. El Top 10 queda de lectura para registros aprobados fuera del cliente. Las salas de Arena siguen siendo casuales. Las rutas antiguas rooms, matchQueue y partyInvites se cierran en el proyecto nuevo. Los modos actuales usan Spark y Synth.
- La clave web identifica el proyecto y se puede ver en el navegador. Restringe su uso a las API necesarias y prueba cualquier restricción de sitio con el dominio real. Nunca incluyas credenciales de Admin SDK. Mantén los tokens fuera de capturas y registros. La sesión persistente aún usa almacenamiento del navegador. Desconecta equipos compartidos. Si se filtró una credencial de servicio, revócala. Renovar la clave web por sí solo no impide escrituras.

Documentación oficial de [Spark y cuotas](https://firebase.google.com/pricing), [reglas](https://firebase.google.com/docs/database/security/core-syntax), [migración de Auth](https://firebase.google.com/docs/cli/auth), [claves web](https://firebase.google.com/docs/projects/api-keys) y [emuladores](https://firebase.google.com/docs/emulator-suite/connect_rtdb).

# Preparación de Casual Lite con las cuentas existentes — no desplegado

El proyecto de producción es `rpmodsbeat`. Se mantiene el mismo UID de Firebase Auth. El candidato de reglas añade exclusivamente `rpbSparkV1` y `rpbSparkQueueV1` al archivo de reglas del repositorio. No sustituye reglas de usuarios, perfiles públicos, códigos, amigos, grupos, salas antiguas ni leaderboard. No mueve ni borra datos. No abre permisos globales.

**database.casual-candidate.json se generó desde el archivo del repositorio, NO desde las reglas publicadas de Firebase Console. No publicarlo sin verificar la versión vigente.** El cliente Spark remoto sigue desactivado, y las cuentas reales aún se usan desde Alpha 0.34.3. Las reglas de Spark no conceden monedas, premios ni MMR; los resultados casuales proceden del cliente. No usar para Ranked.

## Preparar a partir de las reglas reales

1. Exportar el JSON completo de reglas vigentes desde Realtime Database → Reglas, conservar una copia de seguridad local y comprobar el proyecto seleccionado. No exportar datos de jugadores a GitHub.
2. Ejecutar desde la raíz del repositorio: `node dev/alpha035/backend/compose-casual-rules.cjs reglas-actuales.json reglas-candidatas.json`.
3. La herramienta solo crea un archivo nuevo. Si detecta permisos en raíz, comodines, validación global o colisiones de nombres, aborta; revisar manualmente. No cambia Firebase.
4. Probar las reglas candidatas en emulador con cuentas desechables: accesos propios y cruzados, canjes, amigos, sala antigua y nuevos equipos 1v1–5v5. Comparar reglas existentes sin reemplazar funcionalidades. La prueba de composición no sustituye esa prueba de integración.
5. Solo después de aprobar el resultado, publicar la configuración mínima de reglas, activar un transporte explícito para el proyecto de producción (no reutilizar la configuración exclusiva de staging) y comprobar el sitio HTTPS. Mantener rollback de reglas y versión. No introducir credenciales de administración en el cliente.
6. Mantener separados inventario/monedas heredados, economía protegida y progreso local hasta completar una migración idempotente. No activar Cloud Functions ni facturación sin autorización específica.

Los requisitos actuales de Casual Lite incluyen correo verificado. La autenticación en el mismo proyecto permitiría usar cuentas existentes, pero el transporte todavía no permite el proyecto de producción. No se ha realizado un cambio de permisos ni de datos en producción.


## Integración del cliente Casual Online
El acceso desde Versus y Perfil abre Casual en el mismo sitio usando la configuración web pública existente de rpmodsbeat. Producción solo se resuelve en https://rpmods.github.io/RPmodsBeat/dev/alpha035/spark-lab.html?rpb-online=1. El login exige acceso a la cola de Casual y falla de forma segura si el correo no está verificado o las reglas nuevas no están publicadas. Los tokens se mantienen en memoria. Gameplay por iframe del mismo origen, resultados casuales sin premios o MMR. El registro de nuevas cuentas, recuperación de contraseña y migración de perfil/economía no se implementan en este acceso.

El archivo firebase rules.txt facilitado el 28/11/2026 coincide estructuralmente con database.rules.json; database.casual-candidate.json conserva todos sus nodos anteriores y añade las dos rutas aprobadas. Antes de publicar, verificar que las reglas actuales de Firebase Console no cambiaron desde la exportación. No se ha publicado ninguna regla desde GitHub. Validar CI, publicar únicamente el candidato compatible, probar dos cuentas verificadas y después diez clientes reales. El acceso de invitado sigue funcionando sin Firebase.


## Arena Sync — correo opcional y preparación coordinada
La revisión requiere publicar el candidato actualizado: se elimina la condición email_verified exclusivamente de rpbSparkV1 y rpbSparkQueueV1, manteniendo auth != null, propiedad de plazas, límites de trazas y protección de la economía. prepareAt es una marca de tiempo escrita una sola vez por el anfitrión cuando la sala está llena. El cliente carga audio/vídeo y confirma ready automáticamente. El servidor conserva el requisito de todos los participantes listos antes de escribir start. Si el navegador bloquea la reproducción, el usuario puede pulsar Jugar. Las salas privadas esperan el cupo completo; el fallback CPU de búsqueda pública solo se ofrece si no entró otro jugador. Verificar reglas vigentes antes de sustituir el candidato; no se publicaron desde GitHub.


## Hybrid public Expert queue and recovered legacy profiles
Public matchmaking uses one bucket per team size (N_public_hard); the host picks a song from the validated online catalog and all clients consume the room metadata. Empty seats receive deterministic virtual participants every 3500 ms; authenticated players take priority until prepareAt. The host locks preparation, actual authenticated seats must all acknowledge ready before start, and bot traces are computed from room ID and note times without writing fake users or scores. Casual results have no rank or server reward. Private rooms retain manual configuration and full human readiness.
Existing accounts read users/UID/profile by authenticated UID before displaying their identity. Login never creates or replaces a missing profile. New profile creation is explicit; ordinary saves use an ETag and preserve non-profile fields, stop on conflict, and do not import guest progress. The existing legacy rules still trust client-side profile economy; do not treat this as a secure ranked economy. Cloud rename and code redemption are intentionally disabled until their transactional integration is complete.
Deploy only after the emulator and browser regressions pass. Compare actual production rules to the candidate; the existing legacy namespaces are unchanged, and only rpbSparkV1/rpbSparkQueueV1 are updated. No production Firebase write/deployment is performed by this pull request.

## Duelos 1v1 dentro de un grupo

Usa una exportación vigente de **Realtime Database → Reglas**. Genera el
candidato con el script de esta actualización y compara los cambios antes de
publicarlo en el proyecto de Firebase del juego.

```sh
node dev/alpha035/backend/prepare-encore-rules.cjs reglas-actuales.json reglas-encore.json
```

El candidato añade la reserva del rival a las salas de 1v1, valida que pertenezca
al grupo y limita los puestos del duelo al líder y a ese rival. Si la exportación
incluye el directorio público, permite sincronizar las cuatro piezas cosméticas
equipadas en el personaje activo. Conserva la validación de las rutas de Experto
y los demás nodos de la exportación.

Para comprobar el flujo, crea un grupo con tres cuentas, elige a una como rival
y comienza el duelo. La otra cuenta debe poder seguir viendo el grupo sin
ocupar una plaza. Al finalizar, las tres deben poder preparar otra partida.

## Actividad de amigos y solicitudes de ingreso

Para habilitar estos avisos y el ingreso por aprobación, usa la exportación
vigente de **Realtime Database → Reglas** y genera el candidato desde la raíz
del repositorio.

```sh
node dev/alpha035/backend/prepare-party-social-rules.cjs reglas-actuales.json reglas-versus.json
```

El script incorpora las reglas del duelo 1v1 y añade dos rutas. La presencia
en Versus se comparte entre amigos aceptados y caduca si el cliente deja de
enviar actividad. Las solicitudes de ingreso están reservadas a amigos del
líder en una party disponible. Aceptarlas envía una invitación existente y
el solicitante confirma el ingreso antes de ocupar una de las cinco plazas.
Publica el candidato revisado en Realtime Database para habilitar las dos rutas.

### Formatos privados del grupo

Con la exportación actual de Realtime Database, genera un candidato para Firebase.

```sh
node dev/alpha035/backend/prepare-party-formats.cjs reglas-actuales.json reglas-versus.json
```

El archivo añade las rutas sociales y la reserva de plazas del 2v2 y todos contra todos. Compáralo con la exportación actual y publícalo en **Realtime Database → Reglas**. El script genera un archivo local.

En una party de hasta cinco, el líder puede elegir un rival para 1v1, asignar un aliado y dos rivales para 2v2 o seleccionar entre tres y cinco participantes en total para jugar todos contra todos. Quienes quedan en espera conservan su plaza en la party. En Partida personalizada, el líder elige el mapa y la dificultad para 1v1, 2v2 y todos contra todos. Todos contra todos comparte la misma ruta entre los participantes. La actualización permite Fácil y Difícil en los formatos con plazas reservadas y conserva la validación del catálogo. Partida rápida online sigue usando Experto.

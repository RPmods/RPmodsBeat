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

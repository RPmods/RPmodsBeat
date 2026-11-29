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

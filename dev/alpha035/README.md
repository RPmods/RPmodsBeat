# RPmods Beat — Alpha 0.35 Dev 8
**Estado:** desarrollo experimental; no es una versión candidata a publicar en Pages.
**Base estable:** f784ee3f36b896abea3bdf72ea6631e76f98f98c.
**Temporada 0 — Los Inicios:** indefinida, acceso gratuito, 50 niveles iniciales propuestos.

## Cómo probar
Clonar este repositorio y seleccionar alpha-035-dev1. Servir la raíz por HTTP (por ejemplo, `python -m http.server 8000`), abrir `http://localhost:8000/dev/alpha035/`. El laboratorio usa su propia clave de localStorage y no toca Firebase. Los botones de simulación no representan partidas reales. La prueba PixiJS requiere internet (jsDelivr, versión fijada 8.19.0) y un navegador compatible.
Para ejecutar pruebas del dominio: `node dev/alpha035/core.test.mjs`.
La raíz de esta rama experimental no carga firebase-config.js y desactiva Firebase y usa un espacio local distinto (`rpb-alpha035-dev.*`). Para pruebas con emuladores locales, configurar Auth (9099) y RTDB (9000) en el proyecto demo-rpb-alpha035, y usar `?rpb-emulator=1` exclusivamente desde localhost/127.0.0.1. No hay despliegue de reglas. Retirar el guard exclusivamente en revisión de publicación. Para medir rendimiento del juego real, añadir `?rpb-perf=1` a la URL de la raíz.

## Incluido en Dev 1
- Identidad RPmods Beat, Temporada 0, RPmods ID y etiqueta Beat Crystals; se conserva el campo interno tickets y los saldos, identificadores y código de canje existentes.
- Intro de tres marcas con composiciones adaptadas por orientación, posibilidad de omitir y aviso Alpha posterior. Recursos SVG y CSS preliminares.
- Pantallas de inicio de sesión, registro con confirmación, recuperación, envío y comprobación de verificación de correo. No hay bloqueo de cuentas existentes ni migración automática del progreso de invitado todavía.
- Ocultar Cancelar durante preparación online; recuperar salida si falla la descarga.
- Laboratorio: perfiles de interfaz PC/Mobile, gacha por banners con pity, misiones diarias/semanales/temporada/principiante, recompensas, MMR para equipos de solos, alineaciones 1v1–5v5 simuladas, demo gráfica PixiJS con 96 notas.
- Pruebas de lógica: 27 aserciones, incluyendo 120 tiradas, 10 tiradas, persistencia de garantía por grupo, reclamo único, periodos UTC y alineaciones.
 
## Dev 2: mejoras y verificación
- Motor actual: pesos estáticos de malla precalculados, buffer reutilizado en render, notas horizontales con transform y columna vertical sin reescritura redundante. Comparación de 990 poses/1.902.780 coordenadas idénticas; medición aislada JS 3531 ms frente a 1117 ms (no equivale a FPS del juego). Chromium aislado: 30 combinaciones de coordenadas y viewport, diferencia 0 px.
- Temporada 0: los 50 niveles tienen recompensa propuesta; prueba de reclamo único, grupos premade íntegros, límites pity. 33 comprobaciones del dominio aprobadas.
- Tres iconos PNG transparentes originales y lobby/banner del laboratorio con arte de personajes existente; nuevo CSS aislado por perfil PC/Mobile.
- Pruebas estáticas: 14 scripts analizados, sin IDs duplicados ni referencias faltantes en el laboratorio. Guard de datos probado con host/query simulados.
- Pruebas reproducibles: `node dev/alpha035/regression.test.mjs` (requiere historial de Git), `node dev/alpha035/core.test.mjs`. Para prueba en navegador, servir el repositorio y ejecutar `python dev/alpha035/browser-smoke.py`. No se ha ejecutado la suite completa de navegador porque el entorno no puede clonar el repositorio por red; únicamente la prueba aislada de geometría.
 
## Dev 3: local playable integration
- Real guest matches now feed daily, weekly, season and beginner missions. Full route, at least 20% accuracy, non-forfeit, unique match ID. Perfect count excludes assisted Perfect. The reward uses existing local BC and internal tickets field. Season cosmetics are reserved unlocks, not equippable until their original assets exist. No cloud write.
- Guest gacha now uses the real catalog (limited Astral and Zombyexx, permanent), 2% exotic base, soft pity +4 percentage points per pull from 45, hard pity 60, featured 50/50 and guarantee by 120 across limited banners, separate permanent pity without featured guarantee, epic-or-better every 10, duplicate shards 1/3/8/20. Skippable short animation instead of roulette in guest mode. Existing emulator-account gacha stays legacy pending backend validation.
- Access missions from lobby and profile; RPmods ID from settings; season track only rendered on season tab. No new production Firebase config is loaded, fail-closed; dev storage namespace unchanged. 
- Checks in current environment: 33 existing domain checks + 22 local integration domain checks + 2 actual spin-function mocked checks. Syntax and HTML IDs verified. Full repository browser suite, real GPU/audio and emulator tests still not run (GitHub connector provides files but local container cannot resolve github.com). Do not claim full game is verified.
- Reproducible: node dev/alpha035/local-integration.test.mjs; node dev/alpha035/spin-integration.test.mjs; prior core and regression tests. Browser smoke test is intended for a full checkout and local HTTP server.
- A production deployment must replace the development guard only after implementing and testing authoritative backend and data migration. No merge to main now.

## Dev 4: real game layout, local queue and event foundation
- Dev 3 CI run 46171681787 completed successfully: logic, mesh regression and lab browser checks on seven viewports.
- Real game mobile portrait has independent five-item bottom navigation, compact lobby, and More dialog. Desktop navigation unchanged; gameplay HUD not yet migrated. Existing characters retained. Wallet uses the PNG coin.
- New full-game browser check: 360x640, 393x873, 1366x768, 1920x1080; boot, actual navigation, local claims and gacha, account forms, queue cancel, audio-only practice smoke on two viewports. First run 46171909887 exposed real mobile gacha overlap: probability panel intercepted buyTicket. Fix applied via natural-height single-column layout; rerun required. Do not mark current Dev 4 browser suite passed until final CI conclusion.
- Local 1v1–5v5 queue now shows two teams with progressively filled slots, cancellation token, visible simulation identification. Existing online implementation unchanged; two real teams still pending.
- Cosmetic event engine version 1 integrated against audio clock, with dialogue/caption/light cues, difficulty filters, overlap/invalid format validation, seek-safe sampling and cleanup. 16 assertions passed. Existing songs unchanged. Camera choreography, interactive conditions, timeline editor and CO-OP gameplay remain pending.
- Reproducible new tests: node dev/alpha035/event-engine.test.mjs; python dev/alpha035/game-smoke.py. Full test coverage is not performance measurement or actual Android device testing.

## Dev 5: verification and rendering/backend foundation
- Dev 4 corrected CI run 46172361867 completed successfully. Seven lab viewports plus four real-game viewports (360x640, 393x873, 1366x768, 1920x1080); gacha, local claims, navigation, account screen and queue cancel; audio start/pause/quit tested at 393x873 and 1366x768. First post-fix run passed 360x640 but the test incorrectly waited for manual start while audio was already playing. The test now accepts actual automatic start or manual start. No physical Android or complete-song performance measurement.
- Optional real-game PixiJS note rendering on both orientations: add `?rpb-pixi=1&rpb-perf=1` to the root URL. Loads pinned PixiJS 8.19.0, uses pooled sprites and cached textures, one shared canvas for notes, and original audio timing/input/scoring. Default remains DOM. On load/render failure or context loss it returns to DOM. Character meshes still use the existing optimized CherryMotion engine. New note art is provisional; DOM nodes remain as a fallback, not a full rewrite.
- Geometry regression covers 48 combinations / 144 assertions for both orientations, four directions, active hold and time. New Chromium test uses pinned bundle and software WebGL and simulates context loss. Full Dev 5 browser result pending at initial documentation; check exact head CI before release. No measured FPS gain.
- Isolated backend draft: callable account bonuses (server identity/verified email, atomic claim, separate protected ledger); 7 rank tiers and team Elo settlement domain, no bots/duplicate match IDs, 32 assertions. No deployment, no legacy profile balance migration, no ranked adjudicator, no client connection. Firebase emulators and dependency runtime still require testing. See backend/README.md.
- Run `node dev/alpha035/pixi-notes.test.mjs` and `node dev/alpha035/backend/domain.test.mjs` for new pure tests. CI also installs the pinned PixiJS bundle for browser checks. Test-only software WebGL is not a phone GPU benchmark.

## Dev 6
Dev 5 CI 46172714323 passed, including real PixiJS and simulated context-loss recovery in Chromium PC 1366x768 and mobile 393x873. Software WebGL only.
New backend/matchmaking.cjs plans two full real teams, 1v1–5v5, keeps premades intact, widens MMR window with waiting time, checks difficulty and excludes duplicate identities and simulated players. 29 pure assertions passed. Candidate search bounded to 14 by default. No live queue integration, atomic reservations, server identity validation or deployment yet. Planner inputs must originate from trusted server data. Existing online behavior unchanged.

## Dev 7: experimental character renderer
- Optional root query `?rpb-pixi-characters=1`; combine with `?rpb-pixi=1&rpb-pixi-characters=1&rpb-perf=1`. Default renderer remains unchanged.
- PixiJS MeshSimple consumes the same canonical vertex, UV, index and composited PNG texture arrays. One shared offscreen character renderer copies into the existing character canvases; icons, faces, cosmetic layers and effects stay in the original composition. This is not yet a unified notes/characters canvas or a demonstrated performance gain.
- Existing WebGL/Canvas2D fallback during loading, errors and context loss. Notes and character paths share one pinned library download.
- Extended Chromium smoke for actual character mesh pixels and fallback in PC/mobile. CI on Dev 7 must be checked; no full-song, real GPU, visual parity or FPS claim.
- Dev 6 emulator and general CI passed (46178332795 and 46178332776). The secure backend is still isolated; no deployment or migration.

## Dev 8: QA and independent device preferences
- Dev 7 head fdf3c47 passed Firebase emulator run 46179451298 and general run 46179451321. Logs confirm seven lab sizes, real menus at 360x640, 393x873, 1366x768, 1920x1080, actual character and note PixiJS rendering and simulated WebGL context loss in PC/mobile Chromium. Mesh geometry 990 poses / 1,902,780 coordinates and route lookup 7,253 queries unchanged. Software WebGL, not a physical-device FPS or pixel parity measurement.
- PC and mobile now remember their own Lite/HD preferences, migrating the existing single saved preference for the current device. Switching the selector in settings preserves the draft for each device. Existing device-specific gameplay options remain unchanged.
- Portrait mobile pause/fullscreen controls have 44px touch targets; result buttons use minimum 46px height. PC keyboard focus is visible. Updated experimental version labels.
- Extended real-game smoke covers phone rotation, independent quality preferences, real Lite/HD playback, audio/video sync sample, touch targets, pause/resume and results (seek to end, not a full song). Dev 8 checks must pass before claiming these new checks succeeded. No change to scores, charts, assets, Firebase deployment or main.

## Arena online experimental: validación de navegador
- El commit 8cc742a pasó los checks generales 46192916944 y Firebase 46192916939. Incluyen menús PC/móvil, rotación, PixiJS y fallback, reproducción Lite/HD, y dos sesiones Chromium independientes conectadas al emulador real de Auth, Functions y RTDB para búsqueda 1v1, aceptación, ruta común, inicio y salida.
- Abrir desde Versus del laboratorio o desde http://127.0.0.1:8000/dev/alpha035/matchmaking-lab.html?rpb-emulator=1 con servidor HTTP y emuladores locales activos. Usar únicamente cuentas de prueba verificadas; no introducir credenciales de producción. La arena se bloquea fuera de localhost/127.0.0.1.
- La vista previa musical usa el MP3 original y el tiempo de inicio común. Requiere pulsar el botón de audio por las restricciones de autoplay. La prueba de navegador se amplía para medir la diferencia de posiciones entre dos clientes y comprobar la liberación del audio al salir. Pendiente confirmar el nuevo CI; no es todavía gameplay sincronizado ni puntuación autoritativa.
- No se han cambiado las canciones, rutas, personajes, rama principal ni Firebase de producción.

## Pendiente, obligatorio antes de producción
1. Capturar referencia visual y métricas reales de Alpha 0.34.3 (mismo mapa, misma máquina, 1v1–5v5); ejecutar pruebas en navegadores móviles y PC.
2. Migrar notas y mallas de personajes al renderizador compartido PixiJS/WebGL, preservar reloj musical, precisión, movimientos, cosméticos y reglas. Implementar fallback y calidad adaptativa; no prometer FPS.
3. Separar interfaces completas desktop/mobile, no solo laboratorio; probar todas las pantallas, orientación, safe areas, dimensiones de 360x640 a 4K, accesibilidad y teclado.
4. Crear paquete gráfico final PNG/SVG/WebP original (logos, moneda, banners, emblemas, notas, atlas, fondos), animaciones/sonidos de estudio, lobby y gacha. No sustituir personajes existentes sin comparación.
5. Backend autoritativo: Firebase Authentication + RTDB; evaluar Cloud Functions y facturación. Validación de resultados, monedas, inventario, pity, tiradas, recompensas, registro (500 BC+5 BCR), verificación (1000 BC+10 BCR), transferencia invitado idempotente, historial y reglas. No confiar en los cálculos del cliente. Configurar plantillas de correo en Firebase; no publicar credenciales.
6. Integrar en cuentas online misiones y niveles, bonus diarios/semanales, recompensas gratuitas de Temporada 0 sin caducidad, misiones de eventos, logros y notificaciones. Definir XP y economía tras simulación; validar y equilibrar los 50 niveles (todos configurados en laboratorio). Usar tiempo de servidor y reclamación transaccional.
7. Gacha por banners autoritativo online: 2% base, soft pity a 45 (+4 puntos porcentuales propuestos), hard pity 60 y 50/50 con destacado como máximo 120; épico o superior cada 10; pity compartido solo entre banners compatibles, permanente independiente. Echo Shards por duplicados. Balancear y hacer públicas las probabilidades; implementar cinemática y saltar.
8. Matchmaking autoritativo entre dos equipos reales, grupos premade intactos, rangos y MMR, salas de hasta diez, reconexiones y sincronización. Participantes simulados solo en casual identificado como mixto. Ranked real sin bots. Cancelar solo búsqueda, recuperación por error.
9. Motor de eventos y formato de niveles versionado: notas, relevos, animaciones, diálogos, cámaras, mecánicas y condiciones; preservar editor y CO-OP 01. RPB Studio y 2.5D en versiones siguientes.
10. Pruebas de regresión de audio, vídeo Lite/HD, gacha, canjes, cuentas, datos, sincronización PC/Android, cargas y resultados. Comparar con la versión estable. Mantener rollback y no fusionar hasta superar criterios.

## Limitaciones
Pruebas estáticas y de lógica no prueban el navegador, GPU, red ni entregas de correo. El laboratorio no es un juego completo; sus datos, recompensas, resultados y participantes son simulados. No se ha cambiado Firebase, ni las reglas ni sus plantillas. No se han medido FPS reales. El plan es incremental; no se activa economía ni MMR experimental en producción.

## Resonance Studio · diciembre de 2026

La presentación del gacha usa `resonance-studio.css`, cargado después de los estilos heredados. PC dispone de un selector lateral, personaje central y consola de invocación; móvil adapta esos bloques a una pantalla, incluida la orientación horizontal. El dock móvil ya reserva su espacio en el flujo: no debe añadirse un segundo margen de su altura a `.main`.

`resonance-summon.js` presenta resultados que el juego ya ha registrado. Conserva el orden real de las tiradas, muestra nuevos/duplicados y la cantidad de ES, y bloquea Continuar durante la entrada de cada premio. Legendario usa un barrido dorado; exótico, un portal prismático más largo. Las partículas se calculan por tiempo transcurrido en un solo canvas con resolución limitada a 1.5 DPR y 1920×1080 píxeles, con 16/32/64 partículas según el nivel de efectos. Cerrar cancela la animación, temporizadores y audio; movimiento reducido omite partículas y esperas entre premios.

Recursos propios: `assets/ui/resonance/resonance-gate-v2.png` (herramienta integrada image_gen; prompt en `PROVENANCE.json`) y `resonance-ticket.svg` (billete vectorial original para ×10). El portal se reutiliza en el banner, el ritual del cofre y la revelación. Referencias de organización: [Convene de Wuthering Waves, información oficial de banners y garantías](https://wutheringwaves.kurogames.com/en/main/news/detail/1447). Se conserva la economía existente del proyecto; no se importan sus tasas ni sus artes.

Validación: `python dev/alpha035/resonance-studio-smoke.py` sirve el checkout en el puerto 8105 y revisa siete tamaños de ventana, rotación, encuadre, ×10 secuencial, cobro único, cierre anticipado, resumen paginado y movimiento reducido. Las capturas se guardan en la carpeta temporal `rpb-resonance-studio`, fuera del repositorio. No sustituye las pruebas en un teléfono o GPU físicos.

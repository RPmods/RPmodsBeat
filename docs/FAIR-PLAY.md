# Juego limpio en RPmods Beat

El cliente ignora pulsaciones y liberaciones que el navegador identifica como eventos sintéticos. Si recibe una ráfaga o acumula entradas sintéticas repetidas durante una partida, la interrumpe una sola vez y muestra una advertencia. Solo y Práctica devuelven al lobby sin completar la partida. Versus regresa a la sala y usa el abandono existente, de modo que los demás participantes siguen jugando. El aviso es privado y puedes volver a jugar al desactivar la automatización.

La precisión, las rachas, los acordes y los tiempos que muestra el HUD quedan fuera de la decisión. La cifra en milisegundos está redondeada y los intervalos variables pueden aparecer tanto en pulsaciones humanas como en automatización. El juego tampoco añade notas señuelo ni interrumpe una partida por pulsar durante un descanso.

El navegador puede identificar eventos creados por código de página. Los dispositivos de entrada, ciertas macros externas y un cliente modificado pueden quedar fuera de esta comprobación. La integridad competitiva frente a un cliente modificado requiere validación fuera del cliente. La comprobación actual solo procesa eventos locales de entrada y reutiliza las reglas de abandono de Realtime Database. No hay sanciones persistentes ni telemetría de pulsaciones.

Las acciones de teclado y puntero de la partida pasan por `acceptLive`. La capa comprueba el tipo de evento y la fase de despacho, y consume una sola vez cada evento de confianza mediante referencias débiles. Las entradas sintéticas siguen contando para la política de interrupción. La comprobación no acredita el resultado en el servidor y no cambia el cálculo de puntos.

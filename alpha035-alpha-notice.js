/* Startup presentation keeps the device and loading controls available after the notice. */
(() => {
  'use strict';
  const notice = document.getElementById('alphaNotice');
  const button = document.getElementById('alphaNoticeContinue');
  const fullscreen = document.getElementById('rpbStartupFullscreen');
  const status = document.getElementById('rpbFullscreenStatus');
  const keys = document.getElementById('rpbFullscreenKeys');
  const content = document.querySelector('#boot .boot-content');
  if (!notice || !button || !content) return;
  if (window.RPB_RESUME_LOBBY || new URLSearchParams(location.search).has('rpb-gameplay-frame')) {
    notice.hidden = true;
    content.inert = false;
    return;
  }

  const root = document.documentElement;
  const touch = matchMedia('(pointer: coarse)').matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const previous = content.inert;
  let closed = false;
  function dismiss() {
    if (closed) return;
    closed = true;
    const restoreFocus = notice.contains(document.activeElement);
    root.dataset.rpbStartup = 'title';
    notice.classList.add('is-leaving');
    notice.inert = true;
    setTimeout(() => {
      notice.hidden = true;
      content.inert = previous;
      if (!restoreFocus) return;
      const chooser = document.getElementById('deviceChooser');
      const target = chooser && !chooser.hidden ? chooser.querySelector('button') : document.getElementById('bootStart');
      if (target && !target.hidden && !target.disabled) target.focus({preventScroll:true});
    }, reduced ? 0 : 470);
  }

  const updateFullscreen = () => {
    if (!fullscreen) return;
    const active = !!document.fullscreenElement;
    fullscreen.textContent = active ? 'Salir de pantalla completa' : 'Pantalla completa';
    fullscreen.setAttribute('aria-pressed', String(active));
  };
  if (fullscreen && status && keys) {
    fullscreen.hidden = !document.fullscreenEnabled || typeof root.requestFullscreen !== 'function';
    if (touch) keys.textContent = 'Puedes salir con los controles del navegador o el botón Atrás.';
    else if (fullscreen.hidden) keys.textContent = 'Pulsa F11 para activar o salir de la pantalla completa del navegador.';
    fullscreen.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await root.requestFullscreen();
        status.hidden = true;
      } catch {
        status.textContent = touch ? 'El navegador no permitió el cambio. Puedes seguir jugando.' : 'El navegador no permitió el cambio. También puedes usar F11.';
        status.hidden = false;
      }
      updateFullscreen();
    });
    document.addEventListener('fullscreenchange', updateFullscreen);
    updateFullscreen();
  }

  button.addEventListener('click', dismiss);
  notice.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.fullscreenElement) {
      event.preventDefault();
      dismiss();
    }
  });
  content.inert = true;
  notice.classList.add('is-managed');
  const start = () => {
    root.dataset.rpbStartup = 'notice';
    button.focus({preventScroll:true});
  };
  if (notice.dataset.introPending) document.addEventListener('rpb-intro-finished',start,{once:true});
  else start();
})();

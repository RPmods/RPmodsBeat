(() => {
  const root = document.documentElement;
  const intro = document.getElementById('rpbStudioIntro');
  const notice = document.getElementById('alphaNotice');
  if (!intro || !notice) return;
  if (window.RPB_RESUME_LOBBY || new URLSearchParams(location.search).has('rpb-gameplay-frame')) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = reduced ? 2200 : 12300;
  const fade = reduced ? 0 : 900;
  const previous = notice.inert;
  notice.dataset.introPending = '1';
  notice.inert = true;
  root.dataset.rpbStartup = 'studios';
  intro.style.setProperty('--intro-duration', duration + 'ms');
  const show = (name) => {
    intro.dataset.scene = name;
    for (const scene of intro.querySelectorAll('.rpb-intro-scene')) {
      scene.setAttribute('aria-hidden', String(!scene.classList.contains('rpb-intro-' + name)));
    }
  };
  show(reduced ? 'games' : 'opening');
  intro.hidden = false;

  if (!reduced) {
    setTimeout(() => show('projects'), 1350);
    setTimeout(() => show('portal'), 4450);
    setTimeout(() => show('games'), 6600);
  }
  setTimeout(() => {
    intro.dataset.leaving = 'yes';
    setTimeout(() => {
      intro.hidden = true;
      root.dataset.rpbStartup = 'notice';
      notice.inert = previous;
      delete notice.dataset.introPending;
      document.dispatchEvent(new Event('rpb-intro-finished'));
    }, fade);
  }, duration);
})();

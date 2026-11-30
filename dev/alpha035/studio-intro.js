(() => {
  const root = document.documentElement;
  const intro = document.getElementById('rpbStudioIntro');
  const notice = document.getElementById('alphaNotice');
  if (!intro || !notice) return;
  if (window.RPB_RESUME_LOBBY || new URLSearchParams(location.search).has('rpb-gameplay-frame')) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const compact = matchMedia('(pointer: coarse), (max-width: 640px)').matches;
  const duration = reduced ? 2200 : compact ? 7800 : 11500;
  const fade = reduced ? 140 : 700;
  const continueButton = document.getElementById('alphaNoticeContinue');
  const previous = notice.inert;
  const wasDisabled = continueButton?.disabled;
  if (continueButton) continueButton.disabled = true;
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
    setTimeout(() => show('projects'), compact ? 300 : 850);
    setTimeout(() => show('studio'), compact ? 2200 : 3400);
    setTimeout(() => show('portal'), compact ? 3750 : 5900);
    setTimeout(() => show('games'), compact ? 4450 : 7000);
  }
  setTimeout(() => {
    delete notice.dataset.introPending;
    intro.dataset.leaving = 'yes';
    setTimeout(() => {
      intro.hidden = true;
      root.dataset.rpbStartup = 'notice';
      notice.inert = previous;
      if (continueButton) continueButton.disabled = wasDisabled;
      document.dispatchEvent(new Event('rpb-intro-finished'));
    }, fade);
  }, duration);
})();

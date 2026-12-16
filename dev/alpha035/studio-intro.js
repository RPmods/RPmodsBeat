(() => {
  const root = document.documentElement;
  const intro = document.getElementById('rpbStudioIntro');
  const notice = document.getElementById('alphaNotice');
  if (!intro || !notice || window.RPB_RESUME_LOBBY || new URLSearchParams(location.search).has('rpb-gameplay-frame')) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const compact = matchMedia('(pointer: coarse), (max-width: 640px)').matches;
  const sequence = reduced ? [['games',2800]] : compact ?
    [['opening',650],['projects',2450],['interlude',560],['studio',2300],['portal',1100],['games',3650]] :
    [['opening',1100],['projects',3000],['interlude',640],['studio',2750],['portal',1350],['games',5300]];
  const duration = sequence.reduce((total,[,hold]) => total+hold,0);
  const fade = reduced ? 180 : 980;
  const controls = [...notice.querySelectorAll('button')].map(button=>[button,button.disabled]);
  const previous = notice.inert;
  for (const [button] of controls) button.disabled = true;
  notice.dataset.introPending = '1';
  notice.inert = true;
  root.dataset.rpbStartup = 'studios';
  intro.style.setProperty('--intro-duration', duration+'ms');
  intro.style.setProperty('--intro-handoff', fade+'ms');

  const show = (name) => {
    intro.dataset.scene = name;
    for (const scene of intro.querySelectorAll('.rpb-intro-scene')) {
      scene.setAttribute('aria-hidden', String(!scene.classList.contains('rpb-intro-'+name)));
    }
  };
  const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));
  (async()=> {
    intro.hidden = false;
    for (const [name,hold] of sequence) {
      show(name);
      await delay(hold);
    }
    intro.dataset.leaving = 'yes';
    await delay(fade);
    intro.hidden = true;
    delete notice.dataset.introPending;
    root.dataset.rpbStartup = 'notice';
    notice.inert = previous;
    for (const [button, wasDisabled] of controls) button.disabled = wasDisabled;
    document.dispatchEvent(new Event('rpb-intro-finished'));
  })();
})();

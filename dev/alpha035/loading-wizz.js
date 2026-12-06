/* Decorative Wizz status for existing loading screens; never controls downloads or timing. */
(() => {
  'use strict';
  if (new URLSearchParams(location.search).has('rpb-gameplay-frame')) return;
  const screens = [
    ['rpbInitialLoad','rpbInitialProgress'],
    ['songLoad','songProgressLoad'],
    ['boot','bootProgress']
  ];
  const dialogs = [
    {face:'think', text:'¡Un poquito de paciencia! Estoy reuniendo los archivos para que podamos jugar. Algunas descargas y verificaciones tardan más de lo esperado.'},
    {face:'worried', text:'Si sigue cargando, no siempre es tu conexión. La distribución y comprobación de archivos desde nuestro alojamiento también puede causar esperas.'},
    {face:'happy', text:'¡Gracias por acompañarme! Puedes ver el progreso de los recursos. Si aparece una opción para continuar después, los archivos restantes se pedirán al necesitarlos.'}
  ];
  function mount(screenId, progressId) {
    const screen = document.getElementById(screenId), bar = document.getElementById(progressId);
    if (!screen || !bar || screen.querySelector('.rpb-wizz-loading')) return;
    const container = document.createElement('aside');
    container.className = 'rpb-wizz-loading';container.setAttribute('aria-label','Mensaje de Wizz sobre la carga');
    const pic = document.createElement('img');pic.src = 'assets/tutorial/wizz/think.png';pic.alt = '';pic.loading = 'eager';pic.decoding = 'async';
    const line = document.createElement('p');line.setAttribute('role','status');line.textContent = dialogs[0].text;
    container.append(pic,line);
    bar.insertAdjacentElement('beforebegin',container);
    let began=0, last=-1;
    function refresh() {
      const visible = !screen.hidden && !screen.classList.contains('hidden') && getComputedStyle(screen).display !== 'none';
      if (!visible) {began=0;last=-1;container.hidden=true;return;}
      container.hidden=false;
      if (!began) began=performance.now();
      const elapsed=(performance.now()-began)/1000, next=elapsed>=34?2:elapsed>=17?1:0;
      if (next!==last){last=next;pic.src = 'assets/tutorial/wizz/'+dialogs[next].face+'.png';line.textContent=dialogs[next].text;container.dataset.message=String(next);}
    }
    const observer=new MutationObserver(refresh);
    observer.observe(screen,{attributes:true,attributeFilter:['class','hidden','aria-hidden']});
    const ticker=setInterval(refresh,1000);
    window.addEventListener('pagehide',()=>{clearInterval(ticker);observer.disconnect()},{once:true});
    refresh();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>screens.forEach(p=>mount(...p)),{once:true});
  else screens.forEach(p=>mount(...p));
})();

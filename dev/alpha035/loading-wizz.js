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
    const dock = screen.querySelector('.rpb-initial-dock');
    const container = document.createElement('aside');
    container.className = 'rpb-wizz-loading';container.setAttribute('aria-label','Mensaje de Wizz sobre la carga');
    const pic = document.createElement('img');pic.alt = '';pic.loading = 'eager';pic.decoding = 'async';pic.hidden=true;
    const line = document.createElement('p');line.setAttribute('role','status');line.textContent = dialogs[0].text;
    if(dock){
      const speech=document.createElement('div'),name=document.createElement('strong');
      speech.className='rpb-wizz-speech';name.className='rpb-wizz-name';name.textContent='Wizz';
      speech.append(name,line);container.append(pic,speech);
    }else container.append(pic,line);
    (dock||bar).insertAdjacentElement('beforebegin',container);
    let began=null, last=-1, imageFace='', imageUrl='', imageBusy=false, useIllustration=!!dock;
    if(dock)pic.addEventListener('error',()=>{useIllustration=false;pic.hidden=true;refresh();},{once:true});
    async function showFace(face) {
      if(useIllustration){
        if(!pic.getAttribute('src')){pic.src='assets/ui/loading/wizz-lean.webp?v=1';pic.hidden=false;}
        return;
      }
      // The fallback portraits come from the already-verified tutorial cache.
      if(!face || imageFace===face || imageBusy)return;
      imageBusy=true;
      try{
        const response=await window.RPBMediaCache?.playbackSource?.('assets/tutorial/wizz/'+face+'.png');
        if(!response?.blob)return;
        const next=URL.createObjectURL(response.blob);
        if(imageUrl)URL.revokeObjectURL(imageUrl);
        imageUrl=next;pic.src=next;pic.hidden=false;imageFace=face;
      }catch{}finally{imageBusy=false;}
    }
    function refresh() {
      const visible = !screen.hidden && !screen.classList.contains('hidden') && bar.getClientRects().length > 0;
      if (!visible) {began=null;last=-1;container.hidden=true;return;}
      container.hidden=false;
      began??=performance.now();
      const elapsed=(performance.now()-began)/1000, next=elapsed>=34?2:elapsed>=17?1:0;
      if(next!==last){
        last=next;container.dataset.message=String(next);
        line.textContent=screen.classList.contains('return-loading')
          ?'Un momento, estoy preparando todo para que sigas jugando.'
          :dialogs[next].text;
      }
      void showFace(dialogs[next].face);
    }
    const observer=new MutationObserver(refresh);
    const visibility={attributes:true,attributeFilter:['class','hidden','aria-hidden']};
    observer.observe(screen,visibility);
    const bootLoad=bar.closest('#bootLoad');
    if(bootLoad)observer.observe(bootLoad,visibility);
    const ticker=setInterval(refresh,1000);
    window.addEventListener('pagehide',()=>{clearInterval(ticker);observer.disconnect();if(imageUrl)URL.revokeObjectURL(imageUrl)},{once:true});
    refresh();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>screens.forEach(p=>mount(...p)),{once:true});
  else screens.forEach(p=>mount(...p));
})();

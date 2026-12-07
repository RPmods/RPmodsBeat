/* Decorative Wizz status for existing loading screens; never controls downloads or timing. */
(() => {
  'use strict';
  if (new URLSearchParams(location.search).has('rpb-gameplay-frame')) return;
  const screens = [
    ['songLoad','songProgressLoad'],
    ['boot','bootProgress']
  ];
  const dialogs = [
    {face:'think', text:'¡Un poquito de paciencia! Estoy reuniendo los archivos para que podamos jugar. Algunas descargas y verificaciones tardan más de lo esperado.'},
    {face:'worried', text:'Si sigue cargando, no siempre es tu conexión. La distribución y comprobación de archivos desde nuestro alojamiento también puede causar esperas.'},
    {face:'happy', text:'¡Gracias por acompañarme! Puedes ver el progreso de los recursos. Si aparece una opción para continuar después, los archivos restantes se pedirán al necesitarlos.'}
  ];
  const downloadLines = {
    neutral:'¡Hola! Voy a reunir los archivos para que podamos jugar.',
    think:'Estoy revisando qué recursos ya tienes guardados y cuáles faltan.',
    explain:'Puedes seguir el avance en la barra de abajo. Parte de los archivos se recupera de la caché.',
    worried:dialogs[1].text,
    proud:dialogs[2].text,
    cheer:'¡Terminamos esta parte! Ya puedes seguir.'
  };
  function downloadPose(progress, elapsed) {
    if (progress >= 1) return 'cheer';
    if (elapsed >= 34) return 'proud';
    if (elapsed >= 17) return 'worried';
    if (elapsed < 3) return 'neutral';
    return progress >= 0.4 || elapsed >= 9 ? 'explain' : 'think';
  }
  function mountDownload() {
    const screen = document.getElementById('rpbInitialLoad');
    const bar = document.getElementById('rpbInitialProgress');
    const dock = screen?.querySelector('.rpb-initial-dock');
    if (!dock || !bar) return;

    const container = document.createElement('aside');
    container.className = 'rpb-wizz-loading';
    container.setAttribute('aria-label','Mensaje de Wizz sobre la descarga');
    const pic = document.createElement('img');
    pic.alt = '';
    const speech = document.createElement('div');
    speech.className = 'rpb-wizz-speech';
    const name = document.createElement('strong');
    name.className = 'rpb-wizz-name';
    name.textContent = 'Wizz';
    const line = document.createElement('p');
    line.setAttribute('role','status');
    speech.append(name,line);
    container.append(pic,speech);
    dock.before(container);

    let began = null, pose = '';
    const portraits = new Map();
    function portrait(face) {
      if (!portraits.has(face)) {
        const image = new Image();
        image.fetchPriority = 'low';
        image.src = `assets/ui/loading/wizz/${face}.webp?v=resting1`;
        portraits.set(face,image.decode().then(() => image.src, () => null));
      }
      return portraits.get(face);
    }
    function refresh() {
      container.hidden = screen.hidden;
      if (screen.hidden) return;
      began ??= performance.now();
      const elapsed = (performance.now()-began)/1000;
      const progress = bar.value/bar.max;
      const next = downloadPose(progress,elapsed);
      if (progress>=0.8) void portrait('cheer');
      if (next===pose) return;
      pose = next;
      container.dataset.message = next==='worried' ? '1' : next==='proud' ? '2' : '0';
      line.textContent = downloadLines[next];
      void portrait(next).then(async src => {
        if (!src && !pic.hasAttribute('src')) src = await portrait('neutral');
        if (src && !screen.hidden && next===pose) pic.src = src;
      });
    }
    const observer = new MutationObserver(refresh);
    observer.observe(screen,{attributeFilter:['hidden']});
    observer.observe(bar,{attributeFilter:['value']});
    const ticker = setInterval(refresh,500);
    function dispose() {observer.disconnect();clearInterval(ticker);}
    document.addEventListener('rpb-preflight-finished',dispose,{once:true});
    window.addEventListener('pagehide',dispose,{once:true});
    refresh();
  }
  function mount(screenId, progressId) {
    const screen = document.getElementById(screenId), bar = document.getElementById(progressId);
    if (!screen || !bar || screen.querySelector('.rpb-wizz-loading')) return;
    const container = document.createElement('aside');
    container.className = 'rpb-wizz-loading';container.setAttribute('aria-label','Mensaje de Wizz sobre la carga');
    const pic = document.createElement('img');pic.alt = '';pic.loading = 'eager';pic.decoding = 'async';pic.hidden=true;
    const line = document.createElement('p');line.setAttribute('role','status');line.textContent = dialogs[0].text;
    container.append(pic,line);
    bar.before(container);
    let began=null, last=-1, imageFace='', imageUrl='', imageBusy=false;
    async function showFace(face) {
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
  function init() {
    mountDownload();
    screens.forEach(p=>mount(...p));
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();

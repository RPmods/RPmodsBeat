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

  // Keep the original words, spacing and <em> in the DOM. One accessible
  // name for each signature, one CSS delay per glyph, no per-letter timers.
  const effects = !reduced && root.dataset.pulseDecor !== 'off' && root.dataset.rpbMenuFx !== 'off';
  if (effects) {
    for (const title of intro.querySelectorAll('.rpb-intro-projects strong, .rpb-intro-studio strong')) {
      title.setAttribute('role', 'img');
      title.setAttribute('aria-label', title.textContent);
      let index = 0;
      for (const part of [title, ...title.querySelectorAll('em')]) {
        for (const node of [...part.childNodes]) {
          if (node.nodeType !== Node.TEXT_NODE) continue;
          node.replaceWith(...Array.from(node.data, char => {
            if (!char.trim()) return char;
            const glyph = document.createElement('span');
            glyph.className = 'rpb-glyph';
            glyph.setAttribute('aria-hidden', 'true');
            glyph.style.setProperty('--beat', index++);
            glyph.textContent = char;
            return glyph;
          }));
        }
      }
    }
  }

  const show = (name) => {
    intro.dataset.scene = name;
    for (const scene of intro.querySelectorAll('.rpb-intro-scene')) {
      scene.setAttribute('aria-hidden', String(!scene.classList.contains('rpb-intro-'+name)));
    }
  };
  // A single transparent score behind the signatures. The timeline never
  // depends on the frame rate or on canvas availability.
  function startScore(){
    if(!effects)return ()=>{};
    const canvas=document.createElement('canvas');
    canvas.className='rpb-intro-score';
    canvas.setAttribute('aria-hidden','true');
    const ctx=canvas.getContext('2d');
    if(!ctx)return ()=>{};
    intro.querySelector('.rpb-intro-art').after(canvas);
    let frame,last=-Infinity,w,h,warm=0;
    function resize(){
      const scale=Math.min(devicePixelRatio||1,1.25,1600/innerWidth,1000/innerHeight);
      w=canvas.width=Math.max(1,Math.round(innerWidth*scale));
      h=canvas.height=Math.max(1,Math.round(innerHeight*scale));
    }
    function draw(now){
      frame=requestAnimationFrame(draw);
      if(now-last<32||document.hidden)return;
      last=now;
      const t=now/1000,unit=Math.min(w,h)/600;
      const scene=intro.dataset.scene;
      const goal=scene==='studio'||scene==='portal'?1:0;
      warm+=(goal-warm)*.072;
      ctx.clearRect(0,0,w,h);
      for(const side of [-1,1]){
        const hue=side>0?192+115*warm:263+115*warm;
        const ink=ctx.createLinearGradient(0,0,w,0);
        ink.addColorStop(0,'transparent');
        ink.addColorStop(.22,'hsl('+hue+',95%,76%)');
        ink.addColorStop(.6,'#fff2d1');
        ink.addColorStop(.86,'hsl('+(hue+30)+',94%,77%)');
        ink.addColorStop(1,'transparent');
        const wave=x=>h*(.5+side*(.305+.067*Math.sin(x*6+t*1.1*side)+.045*Math.sin(x*9-t*.75)));
        ctx.strokeStyle=ctx.fillStyle=ink;
        for(let k=-2;k<=2;k++){
          ctx.beginPath();
          for(let i=0;i<=60;i++)ctx.lineTo(w*i/60,wave(i/60)+k*9*unit);
          if(!k){
            ctx.lineWidth=36*unit;ctx.globalAlpha=.045;ctx.stroke();
            ctx.lineWidth=9*unit;ctx.globalAlpha=.095;ctx.stroke();
          }
          ctx.lineWidth=Math.max(.6,unit);ctx.globalAlpha=k ? .32 : .82;ctx.stroke();
        }
        const count=compact?16:30;
        for(let i=0;i<count;i++){
          const x=((i*.618034+t*(.028+i%5*.003)*side)%1+1)%1;
          const y=wave(x)+(i%5-2)*9*unit;
          const a=w*x,b=i%4?y+side*Math.sin(i*13+t)*h*.13:y;
          const r=(2+1.8*Math.sin(t*3+i))*unit;
          ctx.globalAlpha=.75;
          ctx.beginPath();
          if(i%4){
            ctx.moveTo(a-r,b);ctx.lineTo(a+r,b);ctx.moveTo(a,b-r*1.8);ctx.lineTo(a,b+r*1.8);
            ctx.stroke();
          }else{
            ctx.ellipse(a,b,5*unit,3.2*unit,-.46,0,Math.PI*2);
            ctx.fill();
            ctx.beginPath();ctx.moveTo(a+4*unit,b);ctx.lineTo(a+4*unit,b-19*unit);ctx.stroke();
          }
        }
      }
    }
    resize();
    window.addEventListener('resize',resize);
    frame=requestAnimationFrame(draw);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener('resize',resize);
      canvas.remove();
    };
  }
  const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));
  (async()=> {
    intro.hidden = false;
    const stopScore=startScore();
    for (const [name,hold] of sequence) {
      show(name);
      await delay(hold);
    }
    intro.dataset.leaving = 'yes';
    await delay(fade);
    stopScore();
    intro.hidden = true;
    delete notice.dataset.introPending;
    root.dataset.rpbStartup = 'notice';
    notice.inert = previous;
    for (const [button, wasDisabled] of controls) button.disabled = wasDisabled;
    document.dispatchEvent(new Event('rpb-intro-finished'));
  })();
})();

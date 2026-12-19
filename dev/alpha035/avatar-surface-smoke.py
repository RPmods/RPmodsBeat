"""Check actual rendered alpha coverage in every artist, costume and backend."""
from pathlib import Path
from threading import Thread
from http.server import ThreadingHTTPServer
import runpy,os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
Handler=runpy.run_path(str(root/'dev/alpha035/serve-alpha.py'))['Handler']
class Quiet(Handler):
 def log_message(self,*_):pass
out=Path(os.environ.get('TEMP','/tmp'))/'rpb-surface-audit';out.mkdir(exist_ok=True)
with ThreadingHTTPServer(('127.0.0.1',8104),Quiet) as server:
 thread=Thread(target=server.serve_forever,daemon=True);thread.start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(args=['--enable-unsafe-swiftshader'])
   page=browser.new_page(viewport={'width':640,'height':640})
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   html='''<base href="http://127.0.0.1:8104/"><style>body{margin:0;background:#302b49;color:white;font:16px system-ui}#actor{position:relative;width:600px;height:600px}.motion-canvas,.motion-fx{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}.motion-fx{background-size:contain}#label{position:absolute;top:8px;left:12px}</style><div id="actor"></div><b id="label"></b><script src="rig-data.js"></script><script src="character-regions.js"></script><script src="dev/alpha035/render-preferences.js"></script><script src="dev/alpha035/choreography.js"></script><script src="alpha035-motion.js"></script>'''
   page.route('**/surface-audit',lambda route:route.fulfill(status=200,content_type='text/html',body=html))
   page.goto('http://127.0.0.1:8104/surface-audit')
   page.evaluate("""() => {
    document.documentElement.dataset.device='pc';window.auditClock=20;window.auditSerial=0;
    const {uv,indices}=CherryMotion.surfaceTopology(),xs=[...new Set(Array.from(uv).filter((_,i)=>i%2===0).map(x=>x*480))],ys=[...new Set(Array.from(uv).filter((_,i)=>i%2===1).map(x=>x*480))];
    window.sourceSamples=new Map();
    window.alphaAudit=async(c,look,clip,age)=>{
     const el=document.getElementById('actor');
     await CherryMotion.warm(c,look);
     const instance=CherryMotion.mount(el,c,look);
     // A mounted actor may retain its previous canvas while the new costume
     // or diagnostic renderer decodes. Wait for this exact instance.
     const deadline=performance.now()+15000;
     while((instance.pending||!el.contains(instance.cv))&&performance.now()<deadline)await new Promise(requestAnimationFrame);
     if(instance.pending||!el.contains(instance.cv))throw Error('Avatar mount did not complete: '+c+' '+JSON.stringify(look));
     if(!sourceSamples.has(c)){
      const im=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src='assets/rig/'+c+'/base-hd.webp';});
      const cv=document.createElement('canvas');cv.width=cv.height=480;const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,480,480);const a=ctx.getImageData(0,0,480,480).data,points=[];
      for(let y=55;y<440;y+=7)for(let x=120;x<360;x+=7){let solid=true;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(a[((y+dy)*480+x+dx)*4+3]<245)solid=false;if(solid)points.push([x,y]);}
      sourceSamples.set(c,points);
     }
     const start=auditClock+.3-age,stamp=++auditSerial;
     CherryMotion.update(el,c,look,clip,auditClock,stamp,1,{start,quiet:true});auditClock+=.3;
     const pose=CherryMotion.update(el,c,look,clip,auditClock,stamp,1,{start,quiet:true});
     await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);auditClock+=.2;
     const live=el.querySelector('.motion-canvas'),probe=document.createElement('canvas');probe.width=probe.height=480;
     const ctx=probe.getContext('2d',{willReadFrequently:true});ctx.drawImage(live,0,0,480,480);const rgba=ctx.getImageData(0,0,480,480).data,v=CherryMotion.surfaceVertices(c,pose),missing=[];
     for(const [x,y] of sourceSamples.get(c)){
      const col=xs.findIndex(n=>n>x)-1,row=ys.findIndex(n=>n>y)-1,fx=(x-xs[col])/(xs[col+1]-xs[col]),fy=(y-ys[row])/(ys[row+1]-ys[row]),i=row*xs.length+col;
      const ids=fx+fy<=1?[i,i+1,i+xs.length]:[i+1,i+xs.length+1,i+xs.length],weights=fx+fy<=1?[1-fx-fy,fx,fy]:[1-fy,fx+fy-1,1-fx];
      const point=live.dataset.motionRenderer.endsWith('-sprites')?CherryMotion.spritePoint(c,pose,x,y):[ids.reduce((s,id,j)=>s+v[id*2]*weights[j],0),ids.reduce((s,id,j)=>s+v[id*2+1]*weights[j],0)];
      const px=Math.round(point[0]),py=Math.round(point[1]);
      let alpha=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)alpha=Math.max(alpha,rgba[((py+dy)*480+px+dx)*4+3]||0);
      if(alpha<210*pose.alpha)missing.push([x,y,px,py,alpha]);
      if(pose.alpha<.95&&alpha>Math.ceil(255*pose.alpha)+3)missing.push(['fade overdraw',x,y,alpha,pose.alpha]);
     }
     document.getElementById('label').textContent=c+' · '+clip+' · '+live.dataset.motionRenderer;
     return {missing,samples:sourceSamples.get(c).length,renderer:live.dataset.motionRenderer};
    };
   }""")
   # Verify the actual composited head switches through both winks and blink frames.
   for c in ['ruby','neko','guizz','zomby']:
    states=page.evaluate("""async c=>{
     const el=document.getElementById('actor'),look={hair:'ocean',cloth:'mint',eyes:'aqua'};
     await CherryMotion.warm(c,look);
     const instance=CherryMotion.mount(el,c,look),deadline=performance.now()+15000;
     while((instance.pending||!el.contains(instance.cv))&&performance.now()<deadline)await new Promise(requestAnimationFrame);
     if(instance.pending||!el.contains(instance.cv))throw Error('Eye audit mount did not complete: '+c);
     const results=[];let t=20;
     for(const state of ['open','half','closed','wink-left','wink-right']){
      const greeting=state.startsWith('wink'),action=greeting?'greet':'idle-lobby';
      while(CherryMotion.eyeState(c,t,action,greeting?.6:0)!==state&&t<100)t+=.01;
      CherryMotion.update(el,c,look,action,t,state,1,{start:greeting?t-.6:t,final:true});
      const cv=el.querySelector('.motion-canvas');const audit=CherryMotion.auditEyeFrame(el,state);
      if(!audit||audit.outside!==0||(state==='open'?audit.pixels!==0:audit.pixels===0))throw Error(c+' '+state+' invalid eye mask '+JSON.stringify(audit));
      results.push(cv?.dataset.eyeFrame);t+=.3;
     }
     return results;
    }""",c)
    assert states==['open','half','closed','wink-left','wink-right'],(c,states)
   # Modular winter clothing must preserve the original head, aligned garment and rigid motion.
   for device in ['pc','mobile']:
    for c in ['ruby','neko','guizz','zomby']:
     result=page.evaluate("""async ([c,device])=>{
      document.documentElement.dataset.device=device;
      const el=document.getElementById('actor'),look={cloth:'winter-'+c};
      const [base]=await CherryMotion.warm(c,{});
      await CherryMotion.warm(c,look);
      const i=CherryMotion.mount(el,c,look),deadline=performance.now()+15000;
      while((i.pending||!el.contains(i.cv))&&performance.now()<deadline)await new Promise(requestAnimationFrame);
      if(i.pending||!i.tex||!i.fixedSkin||i.parts||i.cv.dataset.skinRenderer!=='tailored')throw Error('Winter clothing must use the modular rigid renderer: '+c);
      const n=i.tex.width,probe=document.createElement('canvas');probe.width=probe.height=n;
      const ctx=probe.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(base,0,0,n,n);
      const before=ctx.getImageData(0,0,n,n).data;
      ctx.clearRect(0,0,n,n);ctx.drawImage(i.tex,0,0,n,n);
      const after=ctx.getImageData(0,0,n,n).data;
      const floor=rgba=>{for(let y=n-1;y>=0;y--)for(let x=0;x<n;x++)if(rgba[(y*n+x)*4+3]>180)return y;return -1};
      const referenceFloor=floor(before),skinFloor=floor(after);
      // Independent landmarks from the original portraits and winter drawings.
      const [neck,floorY300,collar,sole]={
       ruby:[146,280,146,290],neko:[143,280,113,292],
       guizz:[152,280,116,287],zomby:[133,280,118,288]
      }[c];
      const src=new Image();src.src=CherryMotion.assets(c,look,device==='pc')[0];await src.decode();
      const k=(floorY300-neck)/(sole-collar);
      ctx.clearRect(0,0,n,n);ctx.imageSmoothingQuality='high';
      ctx.save();ctx.scale(n/300,n/300);
      ctx.translate(150,neck);ctx.scale(k,k);ctx.translate(-150,-collar);
      ctx.drawImage(src,0,0,300,300);ctx.restore();
      const expectedCloth=ctx.getImageData(0,0,n,n).data;
      // Compare solid interior pixels away from the neckline where layers meet.
      function compare(a,b,from,to){
       let samples=0,mismatch=0,opaque=0;
       for(let y=Math.ceil(n*from);y<Math.floor(n*to);y++)for(let x=0;x<n;x++){
        const j=(y*n+x)*4;
        if(a[j+3]<245&&b[j+3]<245)continue;
        samples++;
        if(a[j+3]>245&&b[j+3]>245)opaque++;
        if([0,1,2,3].some(ch=>Math.abs(a[j+ch]-b[j+ch])>5))mismatch++;
       }
       return {samples,mismatch,opaque};
      }
      const head=compare(before,after,0,.31);
      const body=compare(expectedCloth,after,.57,1);
      // Recolor both slots. The face/hair must match the normal customized
      // portrait, while the garment below the seam must stay identical.
      const lookCustom={...look,hair:'silver',eyes:'aqua'};
      const [customPortrait]=await CherryMotion.warm(c,{hair:'silver',eyes:'aqua'});
      const [customWinter]=await CherryMotion.warm(c,lookCustom);
      if(!customPortrait||!customWinter)throw Error('Winter customization failed: '+c);
      const pixels=img=>{
       ctx.clearRect(0,0,n,n);ctx.drawImage(img,0,0,n,n);
       return ctx.getImageData(0,0,n,n).data;
      };
      const coloredPortrait=pixels(customPortrait),coloredWinter=pixels(customWinter);
      const customHead=compare(coloredPortrait,coloredWinter,0,.31);
      const sameClothing=compare(after,coloredWinter,.57,1);
      const changedHead=compare(before,coloredWinter,0,.31);
      const frames=[];
      const reference=document.createElement('canvas');reference.width=reference.height=i.cv.width;
      const frameCtx=reference.getContext('2d',{willReadFrequently:true});
      const scale=reference.width/480,floorY=CBRigData[c].floor;
      for(const clip of ['strike-left','strike-right','strike-up','strike-down','victory','defeat']){
       CherryMotion.update(el,c,look,clip,40,clip,1,{start:40,quiet:true,final:true});
       const a=i.ctx.getImageData(0,0,i.cv.width,i.cv.height).data;
       const pose=CherryMotion.update(el,c,look,clip,40.15,clip,1,{start:40,quiet:true,final:true});
       const b=i.ctx.getImageData(0,0,i.cv.width,i.cv.height).data;
       if(i.cv.dataset.eyeFrame!=='original')throw Error('Winter face was painted over: '+c+' '+clip);
       frameCtx.setTransform(scale,0,0,scale,0,0);
       frameCtx.clearRect(0,0,480,480);
       frameCtx.save();
       frameCtx.imageSmoothingQuality='high';
       frameCtx.globalAlpha=pose.alpha;
       frameCtx.translate(240+pose.x,floorY+pose.y);
       frameCtx.rotate(pose.body*.72*Math.PI/180);
       frameCtx.translate(-240,-floorY);
       frameCtx.drawImage(i.tex,0,0,480,480);
       frameCtx.restore();
       const intact=frameCtx.getImageData(0,0,reference.width,reference.height).data;
       frames.push({clip,moved:a.some((v,k)=>v!==b[k]),intact:!b.some((v,k)=>Math.abs(v-intact[k])>2),renderer:i.cv.dataset.motionRenderer,pose});
      }
      const staticEl=document.createElement('div');staticEl.style.cssText='width:480px;height:480px';document.body.append(staticEl);
      CherryMotion.applyStatic(staticEl,c,look);
      const staticDeadline=performance.now()+15000;
      while(!staticEl.querySelector('.costume-canvas:not([hidden])')&&performance.now()<staticDeadline)await new Promise(requestAnimationFrame);
      const staticReady=!!staticEl.querySelector('.costume-canvas:not([hidden])');staticEl.remove();
      return {n,referenceFloor,skinFloor,head,body,customHead,sameClothing,changedHead,frames,staticReady};
     }""",[c,device])
     assert result['n']==(1536 if device=='pc' else 768),(c,device,result)
     assert abs(result['referenceFloor']-result['skinFloor'])<=result['n']*.025,(c,device,result)
     for area in ['head','body','customHead','sameClothing']:
      sample=result[area]
      assert sample['opaque']>result['n']**2*.025,(c,device,area,sample)
      assert sample['mismatch']<=max(1,sample['samples']*.005),(c,device,area,sample)
     assert result['changedHead']['mismatch']>result['n']**2*.001,(c,device,result['changedHead'])
     assert result['staticReady'],(c,device,result)
     assert all(f['moved'] and f['intact'] and f['renderer']=='winter-rigid' for f in result['frames']),(c,device,result)
     assert all(abs(f['pose']['x'])<=10.5 and abs(f['pose']['y'])<=10.5 and abs(f['pose']['body'])<=2.52 for f in result['frames']),(c,device,result)
     page.screenshot(path=str(out/f'winter-{device}-{c}.png'))
     print('PASS modular winter garment scale, customized head, rigid motion and static preview',device,c,flush=True)
   page.evaluate("document.documentElement.dataset.device='pc'")
   cases=0
   for backend in ['canvas','webgl']:
    page.evaluate("backend=>RPBRenderPreferences.apply({pcPixiCharacters:backend==='webgl'},'pc')",backend)
    if backend=='webgl':
     page.evaluate('CherryMotion.setLegacyDiagnostics(true)')
     assert page.evaluate('CherryMotion.warmRenderer()'),'WebGL initialization failed'
    for c in ['ruby','neko','guizz','zomby']:
     for look_index,look in enumerate([{},dict(hair='ocean',cloth='mint',eyes='aqua'),dict(hair='silver',cloth='gold',eyes='violet'),dict(hair='plum',cloth='stage-regalia',accessory='fx-legend-solar-arc'),dict(hair='ocean',cloth='lunar-brocade',accessory='fx-exotic-aurora-pulse')]):
      for clip,age in [('entry',.12),('exit',.75),('idle-lobby',1),('greet',.65),('strike-left',.13),('strike-right',.13),('strike-up',.15),('strike-down',.14),('victory',.58),('defeat',.35),('wardrobe-wave',.65),('wardrobe-bow',.86),('wardrobe-spin',.74),('wardrobe-dance',.85),('wardrobe-think',.8),('wardrobe-pose',.85),('wardrobe-cheer',.8),('victory-idle',.6),('defeat-idle',.8),('reward-elite',.51),('sustain-left',.8),('sustain-right',.8),('sustain-up',.8),('sustain-down',.8)]:
       result=page.evaluate('([c,look,clip,age])=>alphaAudit(c,look,clip,age)',[c,look,clip,age])
       if result['missing']:
        page.screenshot(path=str(out/f'FAIL-{backend}-{c}-{clip}.png'))
       assert result['samples']>200,result
       assert not result['missing'],(backend,c,look,clip,result)
       assert result['renderer']==('wizz-sprites' if c=='ruby' else 'cast-sprites') if backend=='canvas' else result['renderer']=='pixi',result
       if look_index==1 and clip in ['idle-lobby','greet','strike-left','victory']:
        page.screenshot(path=str(out/f'{backend}-{c}-{clip}.png'))
       cases+=1
     print('PASS opaque sleeve, neck, hem and limb coverage',backend,c,flush=True)
   assert not errors,errors
   print('PASS',cases,'actual Canvas/WebGL frames, four artists and five costume variants',flush=True)
   for c in ['ruby','neko','guizz','zomby']:
    page.evaluate("""async c=>{
     const el=document.querySelector('#actor'),look={cloth:'winter-'+c};
     await CherryMotion.warm(c,look);
     const i=CherryMotion.mount(el,c,look),deadline=performance.now()+15000;
     while((i.pending||!el.contains(i.cv))&&performance.now()<deadline)await new Promise(requestAnimationFrame);
     if(i.parts||i.cv.dataset.skinRenderer!=='tailored')throw Error('Winter sprite was cut or deformed: '+c);
     CherryMotion.update(el,c,look,'strike-up',41,'winter-gpu',1,{start:41,quiet:true,final:true});
     CherryMotion.update(el,c,look,'strike-up',41.15,'winter-gpu',1,{start:41,quiet:true,final:true});
    }""",c)
    page.wait_for_function("document.querySelector('#actor canvas')?.dataset.motionRenderer==='winter-rigid'",timeout=15000)
   assert not errors,errors
   print('PASS all four modular winter outfits remain rigid with WebGL enabled',flush=True)
   # Local file previews may disallow alpha readback; culling must remain optional.
   local=out/'file-surface-audit.html'
   local.write_text(html.replace('http://127.0.0.1:8104/',root.as_uri()+'/'),encoding='utf-8')
   file_page=browser.new_page(viewport={'width':640,'height':640})
   file_errors=[];file_page.on('pageerror',lambda e:file_errors.append(str(e)))
   file_page.goto(local.as_uri())
   for c in ['ruby','neko','guizz','zomby']:
    file_page.evaluate("""async c=>{document.documentElement.dataset.device='pc';RPBRenderPreferences.apply({pcPixiCharacters:false},'pc');const look={hair:'ocean',cloth:'mint'};await CherryMotion.warm(c,look);const el=document.getElementById('actor');CherryMotion.update(el,c,look,'greet',1,c,1,{start:0});}""",c)
    file_page.wait_for_function("c=>document.querySelector('#actor.motion-ready canvas')?.dataset.character===c",arg=c,timeout=15000)
   assert not file_errors,file_errors
   print('PASS file protocol Canvas compatibility for all four artists',flush=True)
   browser.close()
 finally:
  server.shutdown();thread.join()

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
   for c in ['ruby','neko','guizz','meli','zomby']:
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
   cases=0
   for backend in ['canvas','webgl']:
    page.evaluate("backend=>RPBRenderPreferences.apply({pcPixiCharacters:backend==='webgl'},'pc')",backend)
    if backend=='webgl':
     page.evaluate('CherryMotion.setLegacyDiagnostics(true)')
     assert page.evaluate('CherryMotion.warmRenderer()'),'WebGL initialization failed'
    for c in ['ruby','neko','guizz','meli','zomby']:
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
   print('PASS',cases,'actual Canvas/WebGL frames, five artists and five costume variants',flush=True)
   # Local file previews may disallow alpha readback; culling must remain optional.
   local=out/'file-surface-audit.html'
   local.write_text(html.replace('http://127.0.0.1:8104/',root.as_uri()+'/'),encoding='utf-8')
   file_page=browser.new_page(viewport={'width':640,'height':640})
   file_errors=[];file_page.on('pageerror',lambda e:file_errors.append(str(e)))
   file_page.goto(local.as_uri())
   for c in ['ruby','neko','guizz','meli','zomby']:
    file_page.evaluate("""async c=>{document.documentElement.dataset.device='pc';RPBRenderPreferences.apply({pcPixiCharacters:false},'pc');const look={hair:'ocean',cloth:'mint'};await CherryMotion.warm(c,look);const el=document.getElementById('actor');CherryMotion.update(el,c,look,'greet',1,c,1,{start:0});}""",c)
    file_page.wait_for_function("c=>document.querySelector('#actor.motion-ready canvas')?.dataset.character===c",arg=c,timeout=15000)
   assert not file_errors,file_errors
   print('PASS file protocol Canvas compatibility for all five artists',flush=True)
   browser.close()
 finally:
  server.shutdown();thread.join()

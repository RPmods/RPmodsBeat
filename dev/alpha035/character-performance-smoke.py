"""Exercise full motion on both devices, shared GPU parts and Canvas recovery."""
from http.server import ThreadingHTTPServer
from threading import Thread
from pathlib import Path
import os, runpy
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[2]
handler=runpy.run_path(str(root/'dev/alpha035/serve-alpha.py'))['Handler']
class Quiet(handler):
    def log_message(self,*_): pass
base='http://127.0.0.1:8102/'
with ThreadingHTTPServer(('127.0.0.1',8102),Quiet) as server:
    thread=Thread(target=server.serve_forever,daemon=True);thread.start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader'])
            for device,w,h in [('pc',1600,950),('mobile',393,873)]:
                page=browser.new_page(viewport={'width':w,'height':h},is_mobile=device=='mobile',has_touch=device=='mobile',reduced_motion='reduce')
                errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
                page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
                page.goto(base)
                page.locator('#alphaNoticeContinue').click(timeout=65000)
                page.locator('[data-device-choice='+device+']').click();page.locator('#bootStart').click()
                if page.evaluate('RPBTutorial.needsOffer()'):
                    expect(page.locator('#rpbTutorialOffer')).to_be_visible(timeout=60000)
                    page.locator('#tutOfferNo').click()
                expect(page.locator('#boot')).to_be_hidden(timeout=65000)
                expect(page.locator('#songLoad')).to_be_hidden(timeout=12000)
                page.emulate_media(reduced_motion='no-preference')
                # Main idle must keep running even with decorative menu effects disabled.
                page.evaluate("document.documentElement.dataset.rpbMenuFx='off'")
                page.wait_for_function("document.querySelector('#lobbyDancer .motion-canvas')?.dataset.motionRenderer",timeout=20000)
                assert page.locator('#lobbyDancer').get_attribute('data-motion-action')=='idle-lobby'
                first=page.locator('#lobbyDancer canvas').screenshot()
                page.wait_for_timeout(650)
                assert first!=page.locator('#lobbyDancer canvas').screenshot(),'idle stopped'
                page.screenshot(path=str(Path(os.environ.get('TEMP','/tmp'))/f'rpb-performance-lobby-{device}.png'))
                if device=='pc':
                    lobby=page.locator('#lobbyDancer .motion-canvas')
                    expect(lobby).to_have_attribute('data-pose-pixels','1024',timeout=15000)
                    page.locator('#lobbyGreeting').click()
                    expect(lobby).to_have_attribute('data-pose-image','greeting',timeout=2500)
                    expect(lobby).to_have_attribute('data-pose-pixels','1024')
                page.evaluate("""() => {
                    const stage=document.createElement('div');stage.id='motionAudit';
                    stage.style.cssText='position:fixed;inset:0;z-index:99999;background:#1d2037;display:grid;grid-template-columns:repeat(4,1fr);align-items:center';
                    window.auditActors=['ruby','neko','guizz','zomby'].map(c=>{
                        const el=document.createElement('div');el.style.cssText='position:relative;aspect-ratio:1;width:100%;max-height:90vh';
                        const label=document.createElement('b');label.textContent=c;label.style.cssText='position:absolute;bottom:0;color:white';
                        el.append(label);stage.append(el);return {el,c,look:{}};
                    });document.body.append(stage);
                    window.auditFrame=(action,time)=>auditActors.forEach(({el,c,look})=>CherryMotion.update(el,c,look,action,time,action,1,{start:0,quiet:true}));
                    window.auditShape=()=>auditActors.map(({el,c})=>{
                        const cv=el.querySelector('canvas'),w=cv.width;
                        const rgba=cv.getContext('2d').getImageData(0,0,w,w).data;
                        let top=w,floor=-1;
                        const rows=[];
                        for(let y=0;y<w;y++){
                            let min=w,max=-1;
                            for(let x=0;x<w;x++)if(rgba[(y*w+x)*4+3]>160){min=Math.min(min,x);max=x;}
                            if(max<0)continue;
                            top=Math.min(top,y);floor=y+1;rows[y]=max-min+1;
                        }
                        const height=floor-top;
                        const head=rows.slice(Math.round(top+height*.20),Math.round(top+height*.32)).filter(Boolean).sort((a,b)=>a-b);
                        return {c,w,height,head:head[Math.floor(head.length/2)],pixels:Number(cv.dataset.posePixels)};
                    });
                    auditFrame('idle-lobby',1);
                }""")
                page.wait_for_function("auditActors.every(({el})=>el.classList.contains('motion-ready'))",timeout=20000)
                for clip,time,pose in [('greet',.6,'greeting'),('strike-up',.17,'hit'),('victory',.58,'celebration'),('defeat',.35,'miss')]:
                    page.wait_for_function("""([clip,time,pose])=>{
                        auditFrame(clip,time);
                        return auditActors.every(({el})=>el.querySelector('.motion-canvas')?.dataset.poseImage===pose);
                    }""",arg=[clip,time,pose],timeout=12000)
                    page.screenshot(path=str(Path(os.environ.get('TEMP','/tmp'))/f'rpb-authored-{pose}-{device}.png'))
                page.evaluate("auditActors.forEach(a=>a.look={hair:'ocean',cloth:'violet',eyes:'aqua'});auditFrame('idle-lobby',1)")
                page.wait_for_function("auditActors.every(({el})=>JSON.parse(el.querySelector('canvas')?.dataset.motionLook||'{}').cloth==='violet')")
                page.evaluate("auditFrame('idle-lobby',1.5)")
                page.wait_for_timeout(200)
                page.screenshot(path=str(Path(os.environ.get('TEMP','/tmp'))/f'rpb-performance-cast-{device}.png'))
                frames=[]
                for clip,time in [('strike-left',.13),('strike-right',.13),('strike-up',.15),('strike-down',.14),('victory',.58),('defeat',.35),('victory-idle',.6),('defeat-idle',.8)]:
                    page.evaluate('([clip,time])=>auditFrame(clip,time)',[clip,time]);page.wait_for_timeout(100)
                    # Allow the transition to finish, then sample the exact hold pose again.
                    page.evaluate('([clip,time])=>auditFrame(clip,time+.1)',[clip,time]);page.wait_for_timeout(100)
                    frames.append(page.locator('#motionAudit canvas').first.screenshot())
                assert len(set(frames))>=6,'direction and result poses must be distinct'
                assert page.locator('#motionAudit canvas').first.get_attribute('data-motion-renderer')=='stage-poses'
                # Every equipped costume shares the same cel timeline and canvas dimensions.
                for full in (False,True):
                    page.evaluate("""full=>{
                        auditActors.forEach(a=>a.look=full?{cloth:'winter-'+a.c}:{cloth:'violet',hair:'ocean',eyes:'aqua'});
                        auditFrame('idle-lobby',3);
                    }""",full)
                    page.wait_for_function("""full=>auditActors.every(({el,c})=>{
                        const cv=el.querySelector('canvas'),look=JSON.parse(cv?.dataset.motionLook||'{}');
                        return cv?.dataset.poseImage==='idle'&&look.cloth===(full?'winter-'+c:'violet');
                    })""",arg=full)
                    page.wait_for_function("""() => {
                        auditFrame('victory',.05);
                        return auditActors.every(({el})=>el.querySelector('canvas')?.dataset.poseImage==='celebration');
                    }""",timeout=15000)
                    sizes=page.locator('#motionAudit .motion-canvas').evaluate_all('nodes=>nodes.map(c=>[c.width,c.height])')
                    page.evaluate("auditFrame('idle-lobby',1.4)")
                    assert page.locator('#motionAudit [data-pose-blending]').count()==4
                    page.evaluate("auditFrame('idle-lobby',1.465)")
                    assert page.locator('#motionAudit [data-pose-blending]').count()==4
                    page.evaluate("auditFrame('idle-lobby',1.58)")
                    assert page.locator('#motionAudit [data-pose-blending]').count()==0
                    assert sizes==page.locator('#motionAudit .motion-canvas').evaluate_all('nodes=>nodes.map(c=>[c.width,c.height])')
                # Audit RGBA silhouette dimensions in the desktop preview and compact mobile stage.
                for outfit in ('original','winter','layered'):
                    page.evaluate("""outfit=>{
                        auditActors.forEach(a=>a.look=outfit==='original'?{}:outfit==='winter'?{cloth:'winter-'+a.c}:{cloth:'violet',hair:'ocean',eyes:'aqua'});
                        auditFrame('idle-lobby',4);
                    }""",outfit)
                    pixels=1024 if device=='pc' else 440
                    page.wait_for_function("""pixels=>auditActors.every(({el})=>{
                        const cv=el.querySelector('.motion-canvas');
                        return Number(cv?.dataset.posePixels)===pixels&&cv.dataset.poseImage==='idle';
                    })""",arg=pixels,timeout=15000)
                    page.evaluate("auditFrame('idle-lobby',4.18)")
                    idle=page.evaluate('auditShape()')
                    for action,time,pose in [('greet',.59,'greeting'),('strike-up',.19,'hit'),('victory',.62,'celebration'),('defeat',.39,'miss')]:
                        # Rewind to sample the settled pose. Interrupted fades are covered above.
                        page.evaluate('([action,time])=>{auditFrame("idle-lobby",4.6);auditFrame(action,time)}',[action,time])
                        assert page.locator(f'#motionAudit [data-pose-image={pose}]').count()==4
                        for before,after in zip(idle,page.evaluate('auditShape()')):
                            assert before['w']==after['w'] and after['pixels']==pixels,(outfit,before,after)
                            assert abs(before['height']-after['height'])<=max(3,before['w']*.014),(outfit,action,before,after)
                            assert abs(before['head']-after['head'])<=max(3,before['head']*.10),(outfit,action,before,after)
                # The same illustrated jacket must decode and fit every artist.
                page.evaluate("auditActors.forEach(a=>a.look={cloth:'stage-regalia',hair:'ocean',eyes:'aqua'});auditFrame('idle-lobby',3)")
                page.wait_for_timeout(900);page.evaluate("auditFrame('idle-lobby',3.2)");page.wait_for_timeout(100)
                page.screenshot(path=str(Path(os.environ.get('TEMP','/tmp'))/f'rpb-performance-regalia-{device}.png'))
                assert page.evaluate("auditActors.every(({el,c})=>el.querySelector('canvas').dataset.motionRenderer==='stage-poses')")
                if device=='pc':
                    # Switching renderers replaces each instance asynchronously.
                    # Warm WebGL, wait for the new canvases and submit one synchronized batch.
                    assert page.evaluate("""async () => {
                        CherryMotion.setLegacyDiagnostics(true);
                        RPBRenderPreferences.apply({pcPixiCharacters:true},'pc');
                        return await CherryMotion.warmRenderer();
                    }"""),page.evaluate("CherryMotion.pixiStatus()")
                    page.evaluate("""() => {
                        auditActors.forEach(a=>a.previousCanvas=a.el.querySelector('.motion-canvas'));
                        auditFrame('idle-lobby',3.4);
                    }""")
                    page.wait_for_function("""() => auditActors.every(a=>{
                        const cv=a.el.querySelector('.motion-canvas');
                        return cv && cv!==a.previousCanvas && cv.dataset.character===a.c && a.el.classList.contains('motion-ready');
                    })""",timeout=20000)
                    page.evaluate("auditFrame('idle-lobby',3.7)")
                    try:
                        page.wait_for_function("CherryMotion.pixiStatus().state==='ready'&&CherryMotion.pixiStatus().peakBatch>=4",timeout=20000)
                    except Exception:
                        print('BATCH DIAGNOSTIC',page.evaluate("({status:CherryMotion.pixiStatus(),actors:auditActors.map(a=>({c:a.c,renderer:a.el.querySelector('canvas')?.dataset.motionRenderer}))})"),flush=True)
                        raise
                    assert page.evaluate("auditActors.every(({el})=>el.querySelector('.motion-canvas').dataset.motionRenderer==='pixi')")
                    page.evaluate("CherryMotion.pixiCanvas().dispatchEvent(new Event('webglcontextlost',{cancelable:true}));auditFrame('idle-lobby',4.0)")
                    page.wait_for_function("auditActors.every(({el})=>el.querySelector('canvas').dataset.motionRenderer==='rigid-fallback')")
                    page.screenshot(path=str(Path(os.environ.get('TEMP','/tmp'))/'rpb-performance-fallback.png'))
                assert not errors,errors
                print('PASS',device,'lobby idle, four authored poses, equipped outfits and renderer recovery',flush=True)
                page.close()
            browser.close()
    finally:
        server.shutdown();thread.join()
